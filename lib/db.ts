import "server-only"
import { log, logerr2 } from "lib/utils"

/**
 * HTTP-клиент к изолированному сервису БД (db-service/).
 * Next.js больше НЕ ходит в Postgres напрямую — вся работа с БД идёт через
 * ручки этого сервиса. Базовый URL берётся из CDEK_PAY_API_DB_URL.
 *
 * Если сервис выставлен за пределы приватной сети (например, публичный домен
 * через reverse proxy), задайте CDEK_PAY_API_DB_KEY — он будет отправляться в
 * заголовке X-DB-API-KEY и должен совпадать с ключом в db-service.
 */
const baseUrl = (process.env.CDEK_PAY_API_DB_URL ?? "").replace(/\/+$/, "")
const apiKey = process.env.CDEK_PAY_API_DB_KEY ?? ""

function getBaseUrl(): string {
  if (!baseUrl) {
    throw new Error("[db] CDEK_PAY_API_DB_URL не задан. Добавьте URL сервиса БД в переменные окружения.")
  }
  return baseUrl
}

/**
 * Обёртка над fetch к сервису БД с единой обработкой ошибок.
 * Прокидывает JSON, кидает на неожиданных статусах.
 */
async function dbFetch<T>(
  path: string,
  init: { method: string; body?: unknown } = { method: "GET" },
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {}
  if (init.body !== undefined) headers["Content-Type"] = "application/json"
  if (apiKey) headers["X-DB-API-KEY"] = apiKey
  const res = await fetch(getBaseUrl() + path, {
    method: init.method,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    // Данные заказов не кэшируем никогда
    cache: "no-store",
  })
  let data: unknown = null
  const text = await res.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  return { status: res.status, data: data as T }
}

/**
 * Схема создаётся и поддерживается самим сервисом БД при старте.
 * Оставлено как no-op для обратной совместимости сигнатуры.
 */
export function ensureSchema(): Promise<void> {
  return Promise.resolve()
}

export type OrderStatus = "pending" | "paid" | "processing" | "fulfilled" | "failed"

export interface DraftOrder {
  order_id: number
  access_key: string
  status: OrderStatus
  amount_kopecks: number
  order_payload: Record<string, unknown>
  promocode_id: string | null
  cdek_order_uuid: string | null
  payment_id: number | null
  error: string | null
}

/** Сохраняет черновик заказа (данные доставки) до оплаты. */
export async function saveDraftOrder(params: {
  orderId: number
  accessKey: string
  amountKopecks: number
  orderPayload: Record<string, unknown>
  promocodeId: string | null
}): Promise<void> {
  // promocodeId нормализуем в строку или null: db-service принимает только строку,
  // а любой другой тип (число/undefined) молча превратился бы в NULL
  const promocodeId =
    params.promocodeId === null || params.promocodeId === undefined || params.promocodeId === ""
      ? null
      : String(params.promocodeId)

  const { status, data } = await dbFetch<{ error?: string }>("/orders/draft", {
    method: "POST",
    body: { ...params, promocodeId },
  })
  if (status < 200 || status >= 300) {
    logerr2("[db] saveDraftOrder failed:", status, data)
    throw new Error("[db] saveDraftOrder failed: " + status)
  }
  log("[db] draft saved for order_id " + params.orderId + " promocode_id=" + String(promocodeId))
}

export async function getDraftOrder(orderId: number): Promise<DraftOrder | null> {
  const { status, data } = await dbFetch<DraftOrder | { error?: string }>(`/orders/${orderId}`)
  if (status === 404) return null
  if (status < 200 || status >= 300) {
    logerr2("[db] getDraftOrder failed:", status, data)
    throw new Error("[db] getDraftOrder failed: " + status)
  }
  return data as DraftOrder
}

/**
 * Атомарно «захватывает» заказ для создания доставки (статус 'processing').
 * Захват атомарен на стороне сервиса БД (один UPDATE ... RETURNING), поэтому
 * гонка вебхука и страницы «Спасибо» решается одним запросом, а не двумя.
 *
 * @returns захваченный черновик или null, если захватить не удалось.
 */
export async function claimForFulfillment(
  orderId: number,
  paymentId?: number,
): Promise<DraftOrder | null> {
  const { status, data } = await dbFetch<{ claimed: DraftOrder | null }>(
    `/orders/${orderId}/claim`,
    { method: "POST", body: { paymentId } },
  )
  if (status < 200 || status >= 300) {
    logerr2("[db] claimForFulfillment failed:", status, data)
    throw new Error("[db] claimForFulfillment failed: " + status)
  }
  return data.claimed ?? null
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  fields: { paymentId?: number; cdekOrderUuid?: string; error?: string } = {},
): Promise<void> {
  const { status: httpStatus, data } = await dbFetch<{ error?: string }>(
    `/orders/${orderId}/status`,
    { method: "PATCH", body: { status, ...fields } },
  )
  if (httpStatus < 200 || httpStatus >= 300) {
    logerr2("[db] updateOrderStatus failed:", httpStatus, data)
    throw new Error("[db] updateOrderStatus failed: " + httpStatus)
  }
}
