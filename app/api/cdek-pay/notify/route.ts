import { logger } from "@/lib/logger"
import { NextRequest, NextResponse } from "next/server"
import { verifyCallbackSignature } from "@/lib/cdek-pay"
import { fulfillPaidOrder } from "@/lib/order-fulfillment"
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

interface CallbackBody {
  payment?: {
    pay_amount: number
    order_id: number
    access_key: string
    id: number
    currency: string
  }
  signature?: string
}

/**
 * Вебхук CDEK Pay: вызывается СДЭК при успешной оплате.
 * URL нужно указать в личном кабинете магазина (https://secure.cdekfin.ru/stores).
 *
 * Здесь мы:
 *   1. Проверяем подпись (иначе кто угодно мог бы «подтвердить» оплату).
 *   2. По order_id достаём черновик заказа.
 *   3. Создаём заказ доставки в СДЭК и отмечаем промокод (идемпотентно).
 */
export async function POST(req: NextRequest) {
  let body: CallbackBody
  try {
    body = (await req.json()) as CallbackBody
  } catch {
    logger.error("[cdek-pay/notify] некорректный JSON")
    return NextResponse.json({ error: "bad json" }, { status: 400 })
  }

  const { payment, signature } = body
  if (!payment || !signature) {
    logger.error("[cdek-pay/notify] отсутствует payment или signature")
    return NextResponse.json({ error: "bad request" }, { status: 400 })
  }

  // 1. Проверка подписи — единственное доказательство, что запрос действительно от CDEK Pay
  let valid = false
  try {
    valid = verifyCallbackSignature(payment as unknown as Record<string, unknown>, signature)
  } catch (err) {
    logger.error("[cdek-pay/notify] ошибка проверки подписи:", err)
    return NextResponse.json({ error: "server error" }, { status: 500 })
  }

  if (!valid) {
    logger.error("[cdek-pay/notify] неверная подпись для order_id " + payment.order_id)
    return NextResponse.json({ error: "invalid signature" }, { status: 403 })
  }

  logger.log("[cdek-pay/notify] подпись верна, order_id " + payment.order_id + ", payment id " + payment.id)

  // 2 + 3. Создаём заказ доставки (идемпотентно)
  const result = await fulfillPaidOrder(payment.order_id, payment.id)

  if (result.status === "error") {
    // Возвращаем 500, чтобы CDEK повторил вебхук позже (транзиентная ошибка СДЭК/сети)
    return NextResponse.json({ error: result.error }, { status: 500 })
  }

  // fulfilled / already / not_found — подтверждаем получение (200), повтор не нужен
  return NextResponse.json({ ok: true, status: result.status })
}
