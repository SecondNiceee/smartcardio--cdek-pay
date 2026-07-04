import { NextRequest, NextResponse } from "next/server"
import { isCdekPayOrderPaid } from "@/lib/cdek-pay"
import { fulfillPaidOrder } from "@/lib/order-fulfillment"
import { getDraftOrder } from "@/lib/db"
import { logerr2 } from "lib/utils"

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

    // Fallback: если вебхук ещё не пришёл, спросим API CDEK Pay напрямую
    if (draft.status === "pending") {
      const paid = await isCdekPayOrderPaid(orderId)
      if (paid) {
        const result = await fulfillPaidOrder(orderId)
        return NextResponse.json({ status: result.status === "already" ? "fulfilled" : result.status, uuid: result.uuid })
      }
      return NextResponse.json({ status: "pending" })
    }

    return NextResponse.json({ status: draft.status, error: draft.error ?? undefined })
  } catch (err) {
    logerr2("[cdek-pay/status]", err)
    return NextResponse.json({ error: "Ошибка проверки статуса" }, { status: 500 })
  }
}
