import { NextRequest, NextResponse } from "next/server"
import { createCdekPayLink } from "@/lib/cdek-pay"
import { logerr2 } from "lib/utils"

interface CreatePayBody {
  amountRub: number
  payFor: string
  userPhone?: string
  userEmail?: string
  returnUrlSuccess?: string
  returnUrlFail?: string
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

  try {
    const result = await createCdekPayLink({
      payFor: body.payFor ?? "Оплата заказа СмартКардио",
      amountRub: body.amountRub,
      userPhone: body.userPhone,
      userEmail: body.userEmail,
      returnUrlSuccess: body.returnUrlSuccess,
      returnUrlFail: body.returnUrlFail,
    })
    return NextResponse.json(result)
  } catch (err) {
    logerr2("[cdek-pay/create]", err)
    return NextResponse.json(
      { error: "Не удалось создать платёжную ссылку CDEK Pay" },
      { status: 500 },
    )
  }
}
