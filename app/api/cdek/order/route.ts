import { NextRequest, NextResponse } from "next/server"
import { createOrder, type CdekOrderRequest } from "@/lib/cdek"
import { getShipmentPoint } from "@/lib/cdek-config"
import { findPromocodeByCode } from "@/lib/partner"
import { applyAmountsToOrderPayload, computeOrderAmounts } from "@/lib/pricing"
import { log, logerr, logerr2 } from 'lib/utils'

/**
 * Наложенный платёж: клиент присылает данные заказа плюс параметры,
 * влияющие на цену. Суммы из браузера мы игнорируем и считаем сами.
 */
interface CodOrderBody extends CdekOrderRequest {
  withCase?: boolean
  deliveryCost?: number
  promoCode?: string | null
}

export async function POST(req: NextRequest) {
  let body: CodOrderBody
  try {
    body = (await req.json()) as CodOrderBody
  } catch {
    return NextResponse.json({ error: "Некорректный JSON" }, { status: 400 })
  }

  // Basic validation — either delivery_point (PVZ→PVZ) or to_location (PVZ→door) must be present
  if ((!body.delivery_point && !body.to_location) || !body.recipient?.phones?.length || !body.packages?.length) {
    return NextResponse.json(
      { error: "Не переданы обязательные поля: delivery_point или to_location, recipient.phones, packages" },
      { status: 422 },
    )
  }

  // Подставляем shipment_point из env — код ПВЗ СДЭК, с которого отправляется посылка.
  // Клиент не имеет доступа к env, поэтому добавляем здесь.
  let shipmentPoint: string
  try {
    shipmentPoint = getShipmentPoint()
  } catch {
    return NextResponse.json({ error: "CDEK_SHIPMENT_POINT не задан на сервере" }, { status: 500 })
  }

  // Перепроверяем промокод и пересчитываем суммы на сервере.
  // Комиссию за оплату при получении (6%) добавляем к сумме, которую
  // СДЭК берёт с покупателя, — продавцу уходит полная цена товара.
  let discountPercent = 0
  if (body.promoCode) {
    const promo = await findPromocodeByCode(body.promoCode)
    if (promo) {
      discountPercent = promo.discountPercent
    } else {
      log("[cdek/order] промокод отклонён сервером — считаем без скидки")
    }
  }

  const amounts = computeOrderAmounts({
    withCase: !!body.withCase,
    discountPercent,
    deliveryCost: Number(body.deliveryCost) || 0,
    paymentMethod: "cod",
  })

  const { withCase: _withCase, deliveryCost: _deliveryCost, promoCode: _promoCode, ...orderFields } = body

  const payload: CdekOrderRequest = {
    ...orderFields,
    shipment_point: shipmentPoint,
  }

  applyAmountsToOrderPayload(payload as unknown as Record<string, unknown>, amounts)

  log(
    "[cdek/order] суммы пересчитаны сервером: товар=" +
      amounts.itemPrice +
      " сервис оплаты при получении=" +
      amounts.codServiceFee +
      " с покупателя за товар=" +
      amounts.buyerItemPrice +
      " доставка=" +
      amounts.deliveryCost +
      " ИТОГО=" +
      amounts.total,
  )

  try {
    const result = await createOrder(payload)

    const hasErrors = result.requests?.some((r) => r.errors?.length)
    if (hasErrors) {
      const msgs = result.requests
        ?.flatMap((r) => r.errors ?? [])
        .map((e) => e.message)
        .join("; ")
      logerr("[cdek/order] СДЭК вернул ошибки: " + msgs)
      return NextResponse.json({ error: msgs }, { status: 422 })
    }

    const uuid = result.entity?.uuid

    return NextResponse.json({ uuid })
  } catch (err) {
    logerr2("[cdek/order]", err)
    return NextResponse.json(
      { error: "Не удалось создать заказ в СДЭК" },
      { status: 500 },
    )
  }
}
