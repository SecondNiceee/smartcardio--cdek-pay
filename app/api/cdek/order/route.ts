import { NextRequest, NextResponse } from "next/server"
import { createOrder, type CdekOrderRequest } from "@/lib/cdek"
import { getShipmentPoint } from "@/lib/cdek-config"
import { isValidConsent } from "@/lib/legal"
import { log, logerr, logerr2 } from 'lib/utils'

/**
 * Короткая сводка по деньгам и адресату заказа — чтобы в логах было видно
 * главное, не вычитывая весь JSON.
 */
function describeOrder(p: CdekOrderRequest): string {
  const item = p.packages?.[0]?.items?.[0]
  return [
    "тариф=" + p.tariff_code,
    "ПВЗ_получателя=" + (p.delivery_point ?? "—"),
//    "адрес=" + (p.to_location?.address ?? "—"),
    "город_код=" + (p.to_location?.code ?? "—"),
    "товар=" + (item?.name ?? "—"),
    "sum(объявленная)=" + (p.sum ?? "—"),
    "payment(с покупателя)=" + (item?.payment?.value ?? "—"),
    "cost(продавцу)=" + (item?.cost ?? "—"),
    "доставка_с_получателя=" + (p.delivery_recipient_cost?.value ?? "—"),
    "получатель=" + (p.recipient?.name ?? "—"),
//    "телефон=" + (p.recipient?.phones?.map((ph) => ph.number).join(",") ?? "—"),
//    "email=" + (p.recipient?.email ?? "—"),
  ].join(" | ")
}

export async function POST(req: NextRequest) {
  let raw: CdekOrderRequest & { consent?: unknown }
  try {
    raw = (await req.json()) as CdekOrderRequest & { consent?: unknown }
  } catch {
    return NextResponse.json({ error: "Некорректный JSON" }, { status: 400 })
  }

  // Согласие проверяем на сервере и НЕ пропускаем его в payload СДЭК:
  // галочка в браузере обходится, а лишнее поле сломает схему запроса.
  const { consent, ...body } = raw
  if (!isValidConsent(consent)) {
    return NextResponse.json(
      { error: "Требуется согласие на обработку персональных данных" },
      { status: 400 },
    )
  }
  log("[cdek/order] согласие получено: версия=" + consent.version + " время=" + consent.at)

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

  const payload: CdekOrderRequest = {
    ...body,
    shipment_point: shipmentPoint,
  }

  // Оплата при получении (наложенный платёж): суммы в накладной РЕАЛЬНЫЕ,
  // поэтому важно видеть, что именно ушло в СДЭК.
  log("[cdek/order] создаю заказ (оплата при получении): " + describeOrder(payload))
  // log("[cdek/order] полный payload: " + JSON.stringify(payload))

  try {
    const result = await createOrder(payload)

    log("[cdek/order] ответ СДЭК: " + JSON.stringify(result))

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
    if (uuid) {
      log("[cdek/order] заказ создан, uuid=" + uuid)
    } else {
      logerr("[cdek/order] СДЭК не вернул uuid, хотя ошибок нет")
    }

    return NextResponse.json({ uuid })
  } catch (err) {
    logerr2("[cdek/order]", err)
    return NextResponse.json(
      { error: "Не удалось создать заказ в СДЭК" },
      { status: 500 },
    )
  }
}
