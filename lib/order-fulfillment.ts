import "server-only"
import { createOrder, type CdekOrderRequest } from "@/lib/cdek"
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
