import "server-only"
import { createOrder, getOrderInfo, type CdekOrderRequest } from "@/lib/cdek"
import { getShipmentPoint } from "@/lib/cdek-config"
import { claimForFulfillment, getDraftOrder, updateOrderStatus } from "@/lib/db"
import { incrementSales } from "@/lib/partner"
import { log, logerr, logerr2 } from "lib/utils"

/**
 * [v0] ВРЕМЕННЫЙ ОТЛАДОЧНЫЙ ЛОГ — удалить, когда проверка создания заказа больше не нужна.
 *
 * СДЭК создаёт заказ асинхронно: POST /orders возвращает только uuid и state "ACCEPTED".
 * Здесь мы опрашиваем GET /orders/{uuid}, пока запрос не перейдёт в финальное состояние,
 * и печатаем номер заказа, тариф, ПВЗ, получателя, места, статусы и ошибки/предупреждения.
 */
async function logCreatedOrderDebug(orderId: number, uuid: string): Promise<void> {
  const attempts = [1000, 2000, 3000] // мс между попытками

  for (let i = 0; i < attempts.length; i++) {
    await new Promise((resolve) => setTimeout(resolve, attempts[i]))

    try {
      const info = await getOrderInfo(uuid)
      const attemptLabel = "попытка " + (i + 1) + "/" + attempts.length

      log(
        "[v0][fulfill-check] order_id " +
          orderId +
          " (" +
          attemptLabel +
          ") полный ответ GET /orders/" +
          uuid +
          ": " +
          JSON.stringify(info),
      )

      const createRequest = info.requests?.find((r) => r.type === "CREATE") ?? info.requests?.[0]
      const state = createRequest?.state ?? "UNKNOWN"
      const entity = info.entity

      log(
        "[v0][fulfill-check] order_id " +
          orderId +
          " сводка: state=" +
          state +
          ", cdek_number=" +
          (entity?.cdek_number ?? "—") +
          ", im_number=" +
          (entity?.number ?? "—") +
          ", tariff_code=" +
          (entity?.tariff_code ?? "—") +
          ", delivery_point=" +
          (entity?.delivery_point ?? "—") +
          ", to_city=" +
          (entity?.to_location?.city ?? "—") +
          ", to_address=" +
          (entity?.to_location?.address ?? "—") +
          ", recipient=" +
          (entity?.recipient?.name ?? "—") +
          ", phone=" +
          (entity?.recipient?.phones?.map((p) => p.number).join("/") ?? "—") +
          ", packages=" +
          (entity?.packages?.length ?? 0) +
          ", items=" +
          (entity?.packages?.reduce((sum, p) => sum + (p.items?.length ?? 0), 0) ?? 0) +
          ", statuses=" +
          (entity?.statuses?.map((s) => s.code + "/" + s.name).join(" → ") ?? "—"),
      )

      const errors = info.requests?.flatMap((r) => r.errors ?? []) ?? []
      if (errors.length) {
        logerr(
          "[v0][fulfill-check] order_id " +
            orderId +
            " ОШИБКИ СДЭК: " +
            errors.map((e) => e.code + " — " + e.message).join("; "),
        )
      }

      const warnings = info.requests?.flatMap((r) => r.warnings ?? []) ?? []
      if (warnings.length) {
        log(
          "[v0][fulfill-check] order_id " +
            orderId +
            " предупреждения СДЭК: " +
            warnings.map((w) => w.code + " — " + w.message).join("; "),
        )
      }

      if (state === "SUCCESSFUL") {
        log(
          "[v0][fulfill-check] order_id " +
            orderId +
            " ✔ заказ успешно создан в СДЭК, номер " +
            (entity?.cdek_number ?? "(ещё не присвоен)"),
        )
        return
      }

      if (state === "INVALID") {
        logerr("[v0][fulfill-check] order_id " + orderId + " ✖ СДЭК отклонил заказ (state=INVALID)")
        return
      }

      log(
        "[v0][fulfill-check] order_id " +
          orderId +
          " state=" +
          state +
          " — заказ ещё обрабатывается, проверю ещё раз",
      )
    } catch (err) {
      logerr2("[v0][fulfill-check] order_id " + orderId + " не удалось прочитать заказ:", err)
    }
  }

  log(
    "[v0][fulfill-check] order_id " +
      orderId +
      " проверка завершена без финального state — посмотрите заказ " +
      uuid +
      " в личном кабинете СДЭК",
  )
}

export interface FulfillResult {
  status: "fulfilled" | "already" | "not_found" | "error"
  uuid?: string
  error?: string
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

  // Добавляем shipment_point (код ПВЗ отправителя) — его нет в клиентском payload
  let payload: CdekOrderRequest
  try {
    payload = { ...(draft.order_payload as unknown as CdekOrderRequest), shipment_point: getShipmentPoint() }
  } catch {
    await updateOrderStatus(orderId, "failed", { paymentId, error: "CDEK_SHIPMENT_POINT не задан" })
    return { status: "error", error: "CDEK_SHIPMENT_POINT не задан" }
  }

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

    // [v0] ВРЕМЕННЫЕ ЛОГИ: проверяем, что заказ реально создался в СДЭК.
    // POST /orders асинхронный — отдаёт только uuid, поэтому дочитываем GET /orders/{uuid}.
    if (uuid) {
      await logCreatedOrderDebug(orderId, uuid)
    } else {
      logerr("[v0][fulfill-check] СДЭК не вернул uuid для order_id " + orderId)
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
