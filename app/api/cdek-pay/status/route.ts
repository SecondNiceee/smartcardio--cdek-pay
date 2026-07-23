import { logger } from "@/lib/logger"
import { NextRequest, NextResponse } from "next/server"
import { isCdekPayOrderPaid } from "@/lib/cdek-pay"
import { fulfillPaidOrder } from "@/lib/order-fulfillment"
import { getDraftOrder } from "@/lib/db"
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Статус заказа для страницы «Спасибо».
 * Основной механизм подтверждения — вебхук, но пользователь может вернуться
 * с оплаты раньше, чем придёт вебхук. Тогда проверяем оплату напрямую через API
 * CDEK Pay и при необходимости дозапускаем создание заказа доставки.
 */
export async function GET(req: NextRequest) {
  const orderIdRaw = req.nextUrl.searchParams.get("order_id")
  const orderId = orderIdRaw ? Number(orderIdRaw) : NaN
  if (!orderId || Number.isNaN(orderId)) {
    return NextResponse.json({ error: "order_id не указан" }, { status: 400 })
  }

  try {
    let draft = await getDraftOrder(orderId)
    if (!draft) {
      return NextResponse.json({ status: "not_found" })
    }

    // Уже выполнен — сразу отвечаем
    if (draft.status === "fulfilled") {
      return NextResponse.json({ status: "fulfilled", uuid: draft.cdek_order_uuid })
    }

    // Fallback: если вебхук ещё не пришёл, спросим API CDEK Pay напрямую.
    // Для processing повторяем идемпотентный fulfillment: активный обработчик
    // сохранит lock, а зависший заказ сможет восстановиться после stale-окна в БД.
    let shouldFulfill = draft.status === "processing"
    if (draft.status === "pending") {
      shouldFulfill = await isCdekPayOrderPaid(orderId)
    }

    if (shouldFulfill) {
      await fulfillPaidOrder(orderId)

      // `already` может означать не завершение, а проигранную гонку вебхуку.
      // Поэтому клиенту возвращаем только фактический статус из БД.
      draft = await getDraftOrder(orderId)
      if (!draft) {
        return NextResponse.json({ status: "not_found" })
      }
    }

    return NextResponse.json({
      status: draft.status,
      uuid: draft.status === "fulfilled" ? (draft.cdek_order_uuid ?? undefined) : undefined,
      error: draft.error ?? undefined,
    })
  } catch (err) {
    logger.error("[cdek-pay/status]", err)
    return NextResponse.json({ error: "Ошибка проверки статуса" }, { status: 500 })
  }
}
