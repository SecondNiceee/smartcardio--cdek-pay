import "server-only"
import { createOrder, summarizeOrderMoney, type CdekOrderRequest } from "@/lib/cdek"
import { getShipmentPoint } from "@/lib/cdek-config"
import { claimForFulfillment, getDraftOrder, updateOrderStatus } from "@/lib/db"
import { incrementSales } from "@/lib/partner"
import { log, logerr, logerr2 } from "lib/utils"

export interface FulfillResult {
  status: "fulfilled" | "already" | "not_found" | "error"
  uuid?: string
  error?: string
}

/**
 * Обнуляет ВСЕ денежные поля накладной СДЭК (0 руб. 00 коп.).
 *
 * Применяется ТОЛЬКО к заказам, оплаченным через CDEK Pay: деньги уже
 * получены на этапе онлайн-оплаты, поэтому СДЭК не должен ничего брать
 * с получателя при выдаче, и в накладной должны стоять нули.
 *
 * ВАЖНО: наложенный платёж (COD) идёт другим путём — напрямую через
 * /api/cdek/order — и сюда НЕ попадает, там цены остаются реальными.
 *
 * Реальные суммы заказа сохраняются в БД (amount_kopecks и черновик payload),
 * поэтому обнуление здесь ничего не ломает для аудита.
 */
function zeroOutInvoiceAmounts(payload: CdekOrderRequest): CdekOrderRequest {
  const zeroed: CdekOrderRequest = {
    ...payload,
    // Объявленная ценность отправления
    sum: 0,
    // Стоимость доставки, которую оплачивает получатель
    delivery_recipient_cost: { value: 0 },
    packages: (payload.packages ?? []).map((pkg) => ({
      ...pkg,
      items: pkg.items?.map((item) => ({
        ...item,
        // Сколько СДЭК берёт с покупателя при выдаче
        payment: { value: 0, vat_sum: 0, vat_rate: 0 },
        // Объявленная стоимость товара / сумма к перечислению продавцу
        cost: 0,
      })),
    })),
  }

  // value присутствует не всегда — обнуляем только если поле реально было передано
  if (payload.value !== undefined) zeroed.value = 0

  return zeroed
}

/**
 * Создаёт заказ доставки в СДЭК для уже ОПЛАЧЕННОГО заказа.
 * Идемпотентна: повторный вызов для того же order_id не создаст дубль.
 *
 * @param orderId  Номер заказа CDEK Pay (order_id из вебхука)
 * @param paymentId  ID платежа (для аудита)
 */
export async function fulfillPaidOrder(orderId: number, paymentId?: number): Promise<FulfillResult> {
  const existing = await getDraftOrder(orderId)
  if (!existing) {
    logerr("[fulfill] черновик не найден для order_id " + orderId)
    return { status: "not_found" }
  }

  // Уже создан заказ доставки — ничего не делаем (защита от повторных вебхуков)
  if (existing.status === "fulfilled" && existing.cdek_order_uuid) {
    log("[fulfill] order_id " + orderId + " уже выполнен (uuid " + existing.cdek_order_uuid + ")")
    return { status: "already", uuid: existing.cdek_order_uuid }
  }

  // Атомарно захватываем заказ (status → 'processing'). Если захватить не удалось —
  // значит его уже обрабатывает другой вызов (вебхук/страница «Спасибо») одновременно.
  // Так исключается двойное создание заказа доставки в СДЭК.
  const draft = await claimForFulfillment(orderId, paymentId)
  if (!draft) {
    log("[fulfill] order_id " + orderId + " уже обрабатывается другим процессом — пропускаем")
    return { status: "already", uuid: existing.cdek_order_uuid ?? undefined }
  }

  // Добавляем shipment_point (код ПВЗ отправителя) — его нет в клиентском payload.
  // Плюс обнуляем все суммы: заказ уже оплачен через CDEK Pay, накладная идёт на 0 руб.
  let payload: CdekOrderRequest
  const originalPayload = draft.order_payload as unknown as CdekOrderRequest

  // Цены ДО обнуления — реально оплаченная покупателем сумма (для сверки)
  log(
    "[fulfill][ЦЕНЫ ДО обнуления] order_id " +
      orderId +
      " (оплачено через CDEK Pay, из БД): " +
      summarizeOrderMoney(originalPayload),
  )
  log("[fulfill][ЦЕНЫ] order_id " + orderId + " amount_kopecks в БД = " + (draft.amount_kopecks ?? "-"))

  try {
    payload = {
      ...zeroOutInvoiceAmounts(originalPayload),
      shipment_point: getShipmentPoint(),
    }
  } catch {
    await updateOrderStatus(orderId, "failed", { paymentId, error: "CDEK_SHIPMENT_POINT не задан" })
    return { status: "error", error: "CDEK_SHIPMENT_POINT не задан" }
  }

  // Цены ПОСЛЕ обнуления — ровно то, что уходит в накладную. Должны быть нули.
  log(
    "[fulfill][ЦЕНЫ ПОСЛЕ обнуления → уходит в накладную СДЭК] order_id " +
      orderId +
      ": " +
      summarizeOrderMoney(payload),
  )

  log("[fulfill] отправляю заказ доставки в СДЭК для order_id " + orderId + ": " + JSON.stringify(payload))

  try {
    const result = await createOrder(payload)

    // Полный JSON ответа СДЭК — видно, какой заказ создался
    log("[fulfill] ответ СДЭК createOrder для order_id " + orderId + ": " + JSON.stringify(result))

    const errMsg = result.requests
      ?.flatMap((r) => r.errors ?? [])
      .map((e) => e.message)
      .join("; ")

    if (errMsg) {
      await updateOrderStatus(orderId, "failed", { paymentId, error: errMsg })
      logerr("[fulfill] СДЭК вернул ошибки для order_id " + orderId + ": " + errMsg)
      return { status: "error", error: errMsg }
    }

    const uuid = result.entity?.uuid
    await updateOrderStatus(orderId, "fulfilled", { paymentId, cdekOrderUuid: uuid })
    log("[fulfill] заказ доставки создан для order_id " + orderId + ", uuid " + uuid)
    log(
      "[fulfill][ИТОГ ЦЕНЫ] order_id " +
        orderId +
        ", uuid " +
        uuid +
        " — накладная ушла с суммами: " +
        summarizeOrderMoney(payload),
    )

    if (!uuid) {
      logerr("[fulfill] СДЭК не вернул uuid для order_id " + orderId)
    }

    // Продажу по промокоду регистрируем только после успешной оплаты
    // и создания доставки. Повторный webhook сюда не попадёт благодаря status=fulfilled.
    if (draft.promocode_id) {
      await incrementSales(draft.promocode_id)
    }

    return { status: "fulfilled", uuid }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Неизвестная ошибка"
    await updateOrderStatus(orderId, "failed", { paymentId, error: message })
    logerr2("[fulfill] исключение при создании заказа для order_id " + orderId + ":", err)
    return { status: "error", error: message }
  }
}
