import { NextRequest, NextResponse } from "next/server"
import { createCdekPayLink } from "@/lib/cdek-pay"
import { saveDraftOrder } from "@/lib/db"
import { logerr2 } from "lib/utils"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

interface CreatePayBody {
  amountRub: number
  payFor: string
  userPhone?: string
  userEmail?: string
  returnUrlSuccess?: string
  returnUrlFail?: string
  /** Данные заказа доставки СДЭК — создаётся ПОСЛЕ оплаты (в вебхуке) */
  orderPayload?: Record<string, unknown>
  /** ID промокода — отмечается использованным ПОСЛЕ оплаты */
  promocodeId?: string | null
}

export async function POST(req: NextRequest) {
  let body: CreatePayBody
  try {
    body = (await req.json()) as CreatePayBody
  } catch {
    return NextResponse.json({ error: "Некорректный JSON" }, { status: 400 })
  }

  if (!body.amountRub || body.amountRub < 1) {
    return NextResponse.json({ error: "Не передана сумма платежа" }, { status: 422 })
  }

  if (!body.orderPayload || typeof body.orderPayload !== "object") {
    return NextResponse.json({ error: "Не переданы данные заказа доставки" }, { status: 422 })
  }

  try {
    // 1. Создаём платёжную ссылку CDEK Pay (заказ доставки пока НЕ создаётся)
    const result = await createCdekPayLink({
      payFor: body.payFor ?? "Оплата заказа СмартКардио",
      amountRub: body.amountRub,
      userPhone: body.userPhone,
      userEmail: body.userEmail,
      returnUrlSuccess: body.returnUrlSuccess,
      returnUrlFail: body.returnUrlFail,
    })

    // 2. Сохраняем черновик заказа — вебхук достанет его по order_id после оплаты
    await saveDraftOrder({
      orderId: result.order_id,
      accessKey: result.access_key,
      amountKopecks: Math.round(body.amountRub * 100),
      orderPayload: body.orderPayload,
      promocodeId: body.promocodeId ?? null,
    })

    return NextResponse.json({ link: result.link, order_id: result.order_id })
  } catch (err) {
    logerr2("[cdek-pay/create]", err)
    return NextResponse.json(
      { error: "Не удалось создать платёжную ссылку CDEK Pay" },
      { status: 500 },
    )
  }
}
