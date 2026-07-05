import { createHash } from "crypto"

// ─── Credentials (из переменных окружения) ────────────────────────────────────
// Логин и секретный ключ магазина берутся со страницы https://secure.cdekfin.ru/stores
// Значения "test" / "secret_key_123" — это ПРИМЕР из документации и НЕ работают
// с реальным API (вернётся 403). Обязательно задайте реальные значения в env.
const CDEK_PAY_LOGIN = process.env.CDEK_PAY_LOGIN ?? ""
const CDEK_PAY_SECRET = process.env.CDEK_PAY_SECRET ?? ""
// Единственный боевой хост API CDEK Pay (подтверждён живым ответом Rails-бэкенда).
// Тест и прод отличаются НЕ хостом и НЕ путём, а валютой (TST/RUR) и кредами магазина.
// ВНИМАНИЕ: не переопределяйте CDEK_PAY_BASE_URL на адрес фронтенда/личного кабинета —
// оттуда прилетит XML "MethodNotAllowed" со статик-хостинга.
const CDEK_PAY_BASE = process.env.CDEK_PAY_BASE_URL ?? "https://secure.cdekfin.ru"

const CDEK_IS_PRODUCTION = process.env.CDEK_IS_PRODUCTION === "true"

// TST = тестовая валюта (реальных списаний нет), RUR = production.
// Управляется тем же флагом, что и остальной СДЭК-функционал.
const CDEK_PAY_CURRENCY = CDEK_IS_PRODUCTION ? "RUR" : "TST"

// Путь один и тот же для теста и прода.
const CDEK_API_PREFIX = "merchant_api"

// ─── Signature ─────────────────────────────────────────────────────────────────

/**
 * Flatten a nested object to dot-notation keys.
 * Arrays of objects → "key.0.field", "key.1.field", etc.
 */
function flattenObject(obj: Record<string, unknown>, prefix = ""): Record<string, unknown> {
  return Object.entries(obj).reduce<Record<string, unknown>>((acc, [key, val]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        if (item !== null && typeof item === "object") {
          Object.assign(acc, flattenObject(item as Record<string, unknown>, `${fullKey}.${idx}`))
        } else {
          acc[`${fullKey}.${idx}`] = item
        }
      })
    } else if (val !== null && typeof val === "object") {
      Object.assign(acc, flattenObject(val as Record<string, unknown>, fullKey))
    } else {
      acc[fullKey] = val
    }
    return acc
  }, {})
}

/**
 * Build the CDEK Pay SHA256 signature from the payment_order object.
 *
 * Algorithm (from docs):
 *   1. Flatten payment_order to dot-notation keys
 *   2. Sort keys alphabetically
 *   3. Concatenate values with "|"
 *   4. Append secret key with "|"
 *   5. SHA256 hex UPPERCASE
 */
function buildSignature(paymentOrder: Record<string, unknown>): string {
  const flat = flattenObject(paymentOrder)
  const sortedKeys = Object.keys(flat).sort()
  const values = sortedKeys.map((k) => String(flat[k]))
  const str = [...values, CDEK_PAY_SECRET].join("|")
  return createHash("sha256").update(str, "utf8").digest("hex").toUpperCase()
}

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface CdekPayOrderParams {
  payFor: string
  /** Сумма в рублях — будет переведена в копейки (*100) */
  amountRub: number
  /** 11 цифр, начинается с 7 или 8, например 79001234567 */
  userPhone?: string
  userEmail?: string
  returnUrlSuccess?: string
  returnUrlFail?: string
}

export interface CdekPayLinkResponse {
  link: string
  order_id: number
  access_key: string
}

// ─── Main ──────────────────────────────────────────────────────────────────────

export async function createCdekPayLink(params: CdekPayOrderParams): Promise<CdekPayLinkResponse> {
  if (!CDEK_PAY_LOGIN || !CDEK_PAY_SECRET) {
    throw new Error(
      "[cdek-pay] CDEK_PAY_LOGIN / CDEK_PAY_SECRET не заданы. Добавьте их в переменные окружения.",
    )
  }

  // Build payment_order — only include fields that are actually provided
  const paymentOrder: Record<string, unknown> = {
    currency: CDEK_PAY_CURRENCY,
    pay_amount: Math.round(params.amountRub * 100), // rub → kopecks (min 100 kopecks)
    pay_for: params.payFor.slice(0, 100),
  }

  if (params.userPhone) {
    // Strip non-digits, must be 11 chars starting with 7 or 8
    const digits = params.userPhone.replace(/\D/g, "")
    if (/^[78]\d{10}$/.test(digits)) {
      paymentOrder.user_phone = digits
    }
  }

  if (params.userEmail) paymentOrder.user_email = params.userEmail
  if (params.returnUrlSuccess) paymentOrder.return_url_success = params.returnUrlSuccess
  if (params.returnUrlFail) paymentOrder.return_url_fail = params.returnUrlFail

  const signature = buildSignature(paymentOrder)

  const body = {
    login: CDEK_PAY_LOGIN,
    signature,
    payment_order: paymentOrder,
  }

  console.log("[v0] CDEK Pay request body:", JSON.stringify(body, null, 2))

  const res = await fetch(`${CDEK_PAY_BASE}/${CDEK_API_PREFIX}/payment_orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })

  const responseText = await res.text()
  console.log("[v0] CDEK Pay response status:", res.status)
  console.log("[v0] CDEK Pay response body:", responseText)

  if (!res.ok) {
    throw new Error(`CDEK Pay API error ${res.status}: ${responseText}`)
  }

  const data = JSON.parse(responseText) as CdekPayLinkResponse
  return data
}

// ─── Payment status check ────────────────────────────────────────────────────

/**
 * Build the SHA256 signature for a GET request (payments list).
 *
 * Algorithm (from docs):
 *   строка формируется путём конкатенации значений параметров объектов p, o и q,
 *   отсортированных по названию ключа, и секретного ключа через "|".
 */
function buildQuerySignature(params: Record<string, string | number>): string {
  const sortedKeys = Object.keys(params).sort()
  const values = sortedKeys.map((k) => String(params[k]))
  const str = [...values, CDEK_PAY_SECRET].join("|")
  return createHash("sha256").update(str, "utf8").digest("hex").toUpperCase()
}

// ─── Webhook (callback) signature ────────────────────────────────────────────

export interface CdekPayCallbackPayment {
  pay_amount: number
  order_id: number
  access_key: string
  id: number
  currency: string
}

/**
 * Проверяет подпись входящего вебхука CDEK Pay.
 *
 * Алгоритм (из доки, CallbackPaymentRequest):
 *   строка формируется путём конкатенации значений параметров объекта payment,
 *   отсортированных по названию ключа, и секретного ключа через "|",
 *   затем SHA256 в hex ВЕРХНЕМ регистре.
 */
export function verifyCallbackSignature(
  payment: Record<string, unknown>,
  signature: string,
): boolean {
  if (!CDEK_PAY_SECRET) {
    throw new Error("[cdek-pay] CDEK_PAY_SECRET не задан.")
  }
  const sortedKeys = Object.keys(payment).sort()
  const values = sortedKeys.map((k) => String(payment[k]))
  const str = [...values, CDEK_PAY_SECRET].join("|")
  const expected = createHash("sha256").update(str, "utf8").digest("hex").toUpperCase()
  return expected === String(signature).toUpperCase()
}

interface CdekPayment {
  id: number
  order_id: number
  access_key: string
  currency: string
  pay_amount: number
  status: "success" | "cancellation_requested" | "success_cancellation" | "cancelled"
  payment_time: number
  paysystem_type: string
}

/**
 * Проверяет, оплачен ли заказ по его order_id.
 * Возвращает true, если по заказу есть успешный платёж (status === "success").
 */
export async function isCdekPayOrderPaid(orderId: number): Promise<boolean> {
  if (!CDEK_PAY_LOGIN || !CDEK_PAY_SECRET) {
    throw new Error(
      "[cdek-pay] CDEK_PAY_LOGIN / CDEK_PAY_SECRET не заданы. Добавьте их в переменные окружения.",
    )
  }

  // Параметры объектов p, o, q — участвуют в подписи (по названию ключа)
  const signedParams: Record<string, string | number> = {
    "o[column]": "payment_time",
    "o[direction]": "DESC",
    "p[page]": 1,
    "p[per_page]": 100,
    "q[order_id]": orderId,
  }

  const signature = buildQuerySignature(signedParams)

  const qs = new URLSearchParams()
  qs.set("login", CDEK_PAY_LOGIN)
  for (const [key, val] of Object.entries(signedParams)) qs.set(key, String(val))
  qs.set("signature", signature)

  const res = await fetch(`${CDEK_PAY_BASE}/${CDEK_API_PREFIX}/payments?${qs.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  })

  const responseText = await res.text()
  console.log("[v0] CDEK Pay status check:", res.status, responseText)

  if (!res.ok) {
    throw new Error(`CDEK Pay payments API error ${res.status}: ${responseText}`)
  }

  const data = JSON.parse(responseText) as { payments?: CdekPayment[] }
  const payments = data.payments ?? []
  return payments.some((p) => p.order_id === orderId && p.status === "success")
}
