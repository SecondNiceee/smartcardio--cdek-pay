import { NextRequest, NextResponse } from "next/server"
import { getToken } from "@/lib/cdek-token"
import { logerr2 } from "lib/utils"

/**
 * Прокси для виджета карты СДЭК (@cdek-it/widget).
 *
 * Виджет обращается к одному эндпоинту (servicePath) и различает операции по
 * параметру `action`:
 *   - GET  action=offices   → CDEK /deliverypoints (список ПВЗ/постаматов)
 *   - POST action=calculate → CDEK /calculator/tarifflist (расчёт тарифов)
 *
 * Здесь мы подменяем PHP-скрипт из коробки на серверный роут Next.js,
 * переиспользуя общий getToken() для авторизации в API СДЭК.
 */

const BASE = process.env.CDEK_BASE_URL

/** GET action=offices — форвардим query-параметры в /deliverypoints */
export async function GET(req: NextRequest) {
  const params = new URLSearchParams(req.nextUrl.searchParams)
  const action = params.get("action")

  if (action !== "offices") {
    return NextResponse.json({ message: "Unknown action" }, { status: 400 })
  }

  params.delete("action")

  try {
    const token = await getToken()
    const res = await fetch(`${BASE}/deliverypoints?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
    const data = await res.json()
    return NextResponse.json(data, { status: res.status })
  } catch (err) {
    logerr2("[cdek/widget offices]", err)
    return NextResponse.json({ message: "Не удалось загрузить пункты выдачи" }, { status: 500 })
  }
}

/** POST action=calculate — форвардим JSON-тело в /calculator/tarifflist */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const action = body.action ?? req.nextUrl.searchParams.get("action")

  if (action !== "calculate") {
    return NextResponse.json({ message: "Unknown action" }, { status: 400 })
  }

  delete body.action

  try {
    const token = await getToken()
    const res = await fetch(`${BASE}/calculator/tarifflist`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    })
    const data = await res.json()
    return NextResponse.json(data, { status: res.status })
  } catch (err) {
    logerr2("[cdek/widget calculate]", err)
    return NextResponse.json({ message: "Не удалось рассчитать доставку" }, { status: 500 })
  }
}
