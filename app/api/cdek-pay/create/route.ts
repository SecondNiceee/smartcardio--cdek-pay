import { NextRequest, NextResponse } from "next/server"
import { createCdekPayLink } from "@/lib/cdek-pay"
import { saveDraftOrder } from "@/lib/db"
import { isValidConsent } from "@/lib/legal"
import { findPromocodeByCode } from "@/lib/partner"
import { computeOrderAmounts } from "@/lib/pricing"
import { log, logerr2 } from "lib/utils"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

interface CreatePayBody {
  payFor: string
  userPhone?: string
  userEmail?: string
  returnUrlSuccess?: string
  returnUrlFail?: string
  /** Данные заказа доставки СДЭК — создаётся ПОСЛЕ оплаты (в вебхуке) */
  orderPayload?: Record<string, unknown>
  /** Заказан ли чехол (влияет на цену товара) */
  withCase?: boolean
  /** Стоимость доставки (считается СДЭК-калькулятором на клиенте) */
  deliveryCost?: number
  /** Промокод (строка) — сервер сам перепроверит его и посчитает скидку */
  promoCode?: string | null
  /** Отметка о согласии на обработку персональных данных */
  consent?: unknown
}

/**
 * Проставляет авторитетные суммы в payload заказа доставки СДЭК.
 * Мы НЕ доверяем ценам из браузера — переписываем их пересчитанными на сервере.
 */
function applyAmounts(
  payload: Record<string, unknown>,
  amounts: { itemPayment: number; sellerAmount: number; deliveryCost: number },
): void {
  payload.sum = amounts.itemPayment
  payload.delivery_recipient_cost = { value: amounts.deliveryCost }

  const packages = payload.packages as Array<Record<string, unknown>> | undefined
  const firstPackage = packages?.[0]
  const items = firstPackage?.items as Array<Record<string, unknown>> | undefined
  const firstItem = items?.[0]
  if (firstItem) {
    firstItem.payment = { value: amounts.itemPayment, vat_sum: 0, vat_rate: 0 }
    firstItem.cost = amounts.sellerAmount
  }
}

export async function POST(req: NextRequest) {
  let body: CreatePayBody
  try {
    body = (await req.json()) as CreatePayBody
  } catch {
    return NextResponse.json({ error: "Некорректный JSON" }, { status: 400 })
  }

  if (!body.orderPayload || typeof body.orderPayload !== "object") {
    return NextResponse.json({ error: "Не переданы данные заказа доставки" }, { status: 422 })
  }

  // Без согласия обработка данных покупателя не имеет правового основания
  // (ч. 1 ст. 6 152-ФЗ), поэтому проверяем его до создания платежа.
  if (!isValidConsent(body.consent)) {
    return NextResponse.json(
      { error: "Требуется согласие на обработку персональных данных" },
      { status: 400 },
    )
  }
  log("[cdek-pay/create] согласие получено: версия=" + body.consent.version + " время=" + body.consent.at)

  try {
    // 1. Перепроверяем промокод на сервере (клиенту доверять нельзя)
    let discountPercent = 0
    let promocodeId: string | null = null
    if (body.promoCode) {
      const promo = await findPromocodeByCode(body.promoCode)
      if (promo) {
        discountPercent = promo.discountPercent
        promocodeId = promo.id
      } else {
        log("[cdek-pay/create] промокод отклонён сервером — считаем без скидки")
      }
    } else {
      log("[cdek-pay/create] промокод не пришёл с клиента (promoCode=" + String(body.promoCode) + ")")
    }

    // 2. Считаем итоговую сумму сами — игнорируем любые суммы из браузера
    // Этот роут обслуживает только онлайн-оплату: сервисный сбор здесь всегда 0,
    // комиссию СДЭК в этом случае платит продавец.
    const amounts = computeOrderAmounts({
      withCase: !!body.withCase,
      discountPercent,
      deliveryCost: Number(body.deliveryCost) || 0,
      paymentMethod: "online",
    })

    if (amounts.total < 1) {
      return NextResponse.json({ error: "Некорректная сумма заказа" }, { status: 422 })
    }

    log(
      "[cdek-pay/create] сумма пересчитана сервером: base=" +
        amounts.base +
        " скидка=" +
        amounts.discountPercent +
        "% товар=" +
        amounts.itemPrice +
        " сервис_оплаты=" +
        amounts.serviceFee +
        " к_оплате_за_товар=" +
        amounts.itemPayment +
        " продавцу=" +
        amounts.sellerAmount +
        " доставка=" +
        amounts.deliveryCost +
        " ИТОГО=" +
        amounts.total,
    )

    // 3. Проставляем авторитетные суммы в payload заказа доставки
    const orderPayload = { ...body.orderPayload }
    applyAmounts(orderPayload, amounts)

    // Заказ доставки создастся позже (в вебхуке), но здесь видно, что именно
    // сохранится в черновик — с уже подставленными серверными суммами.
    log("[cdek-pay/create] payload заказа доставки (черновик): " + JSON.stringify(orderPayload))

    // 4. Создаём платёжную ссылку CDEK Pay (заказ доставки пока НЕ создаётся)
    const result = await createCdekPayLink({
      payFor: body.payFor ?? "Оплата заказа СмартКардио",
      amountRub: amounts.total,
      userPhone: body.userPhone,
      userEmail: body.userEmail,
      returnUrlSuccess: body.returnUrlSuccess,
      returnUrlFail: body.returnUrlFail,
    })

    log(
      "[cdek-pay/create] платёжная ссылка создана: order_id=" + result.order_id +
        " сумма=" + amounts.total + "₽ телефон=" + (body.userPhone ?? "—") +
        " email=" + (body.userEmail ?? "—"),
    )

    // 5. Сохраняем черновик заказа — вебхук достанет его по order_id после оплаты
    log(
      "[cdek-pay/create] сохраняем черновик order_id=" + result.order_id +
        " promocodeId=" + String(promocodeId) + " скидка=" + discountPercent + "%",
    )
    await saveDraftOrder({
      orderId: result.order_id,
      accessKey: result.access_key,
      amountKopecks: Math.round(amounts.total * 100),
      orderPayload,
      promocodeId,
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
