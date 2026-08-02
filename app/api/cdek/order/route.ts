import { NextRequest, NextResponse } from "next/server"
import { createOrder, getOrderInfo, type CdekOrderRequest } from "@/lib/cdek"
import { getShipmentPoint } from "@/lib/cdek-config"
import { log, logerr, logerr2 } from 'lib/utils'

export async function POST(req: NextRequest) {
  let body: CdekOrderRequest
  try {
    body = (await req.json()) as CdekOrderRequest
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

  const payload: CdekOrderRequest = {
    ...body,
    shipment_point: shipmentPoint,
  }

  // [v0] ВРЕМЕННЫЙ ЛОГ: что именно уходит в СДЭК
  log("[v0][cdek/order] payload: " + JSON.stringify(payload))

  try {
    const result = await createOrder(payload)

    // [v0] ВРЕМЕННЫЙ ЛОГ: сырой ответ POST /orders
    log("[v0][cdek/order] ответ createOrder: " + JSON.stringify(result))

    const hasErrors = result.requests?.some((r) => r.errors?.length)
    if (hasErrors) {
      const msgs = result.requests
        ?.flatMap((r) => r.errors ?? [])
        .map((e) => e.message)
        .join("; ")
      logerr("[v0][cdek/order] СДЭК вернул ошибки: " + msgs)
      return NextResponse.json({ error: msgs }, { status: 422 })
    }

    const uuid = result.entity?.uuid

    // [v0] ВРЕМЕННЫЙ ЛОГ: дочитываем созданный заказ — POST /orders асинхронный,
    // реальный номер заказа и ошибки валидации видны только в GET /orders/{uuid}.
    if (uuid) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        const info = await getOrderInfo(uuid)
        const createRequest = info.requests?.find((r) => r.type === "CREATE") ?? info.requests?.[0]
        log("[v0][cdek/order] GET /orders/" + uuid + ": " + JSON.stringify(info))
        log(
          "[v0][cdek/order] сводка: state=" +
            (createRequest?.state ?? "UNKNOWN") +
            ", cdek_number=" +
            (info.entity?.cdek_number ?? "—") +
            ", statuses=" +
            (info.entity?.statuses?.map((s) => s.code + "/" + s.name).join(" → ") ?? "—"),
        )
      } catch (checkErr) {
        logerr2("[v0][cdek/order] не удалось прочитать созданный заказ " + uuid + ":", checkErr)
      }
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
