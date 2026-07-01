import { createHash } from "crypto"

// ─── Test credentials (hardcoded for now) ────────────────────────────────────
const CDEK_PAY_LOGIN = "test"
const CDEK_PAY_SECRET = "secret_key_123"
const CDEK_PAY_BASE = "https://secure.cdekfin.ru"

// Currency: TST = test (no real charges), RUR = production
const CDEK_PAY_CURRENCY = "TST"

// ─── Signature helpers ────────────────────────────────────────────────────────

/**
 * Flatten a nested object to dot-notation keys (handles arrays of objects).
 * e.g. { receipt_details: [{ id: 1, name: "x" }] }
 *   => { "receipt_details.0.id": 1, "receipt_details.0.name": "x" }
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
 * Build the CDEK Pay signature from a payment_order object.
 * Algorithm:
 *   1. Flatten the payment_order object
 *   2. Sort keys alphabetically
 *   3. Concatenate values with "|"
 *   4. Append secret key with "|"
 *   5. SHA256 hex uppercase
 */
export function buildSignature(paymentOrder: Record<string, unknown>): string {
  const flat = flattenObject(paymentOrder)
  const sortedKeys = Object.keys(flat).sort()
  const values = sortedKeys.map((k) => String(flat[k]))
  const str = [...values, CDEK_PAY_SECRET].join("|")
  return createHash("sha256").update(str).digest("hex").toUpperCase()
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CdekPayOrderParams {
  /** Назначение платежа */
  payFor: string
  /** Сумма в рублях (будет переведена в копейки) */
  amountRub: number
  /** Телефон в формате 7XXXXXXXXXX (11 цифр) */
  userPhone?: string
  /** Email плательщика */
  userEmail?: string
  /** URL редиректа при успехе */
  returnUrlSuccess?: string
  /** URL редиректа при ошибке */
  returnUrlFail?: string
}

export interface CdekPayLinkResponse {
  link: string
  order_id: number
  access_key: string
}

// ─── Main function ─────────────────────────────────────────────────────────────

/**
 * Create a CDEK Pay payment order and return the payment link.
 */
export async function createCdekPayLink(params: CdekPayOrderParams): Promise<CdekPayLinkResponse> {
  const paymentOrder: Record<string, unknown> = {
    pay_for: params.payFor,
    pay_amount: Math.round(params.amountRub * 100), // rub → kopecks
    currency: CDEK_PAY_CURRENCY,
    ...(params.userPhone ? { user_phone: params.userPhone.replace(/\D/g, "") } : {}),
    ...(params.userEmail ? { user_email: params.userEmail } : {}),
    ...(params.returnUrlSuccess ? { return_url_success: params.returnUrlSuccess } : {}),
    ...(params.returnUrlFail ? { return_url_fail: params.returnUrlFail } : {}),
  }

  const signature = buildSignature(paymentOrder)

  const body = {
    login: CDEK_PAY_LOGIN,
    signature,
    payment_order: paymentOrder,
  }

  const res = await fetch(`${CDEK_PAY_BASE}/merchant_api/payment_orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`CDEK Pay API error ${res.status}: ${text}`)
  }

  const data = (await res.json()) as CdekPayLinkResponse
  return data
}
