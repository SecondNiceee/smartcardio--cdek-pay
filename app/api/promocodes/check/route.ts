import { logger } from "@/lib/logger"
import { NextRequest, NextResponse } from "next/server"
export interface PromoCode {
  id: string
  code: string
  sales: number
  ownerId: string
  discountPercent: number
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim().toUpperCase()
  if (!code) {
    return NextResponse.json({ error: "Промокод не указан" }, { status: 400 })
  }

  const partnerApi = process.env.PARTNER_API
  const apiKey = process.env.X_API_KEY

  logger.log("[promocodes/check] PARTNER_API set: " + !!partnerApi + "| X_API_KEY set:" + !!apiKey)

  if (!partnerApi || !apiKey) {
    logger.error("[promocodes/check] PARTNER_API or X_API_KEY is not set")
    return NextResponse.json({ error: "Сервис промокодов не настроен" }, { status: 503 })
  }

  try {
    const url = `${partnerApi}/promocodes/findByCode?code=${encodeURIComponent(code)}`
    logger.log("[promocodes/check] Fetching: " + url)

    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": apiKey,
      },
      cache: "no-store",
    })

    logger.log("[promocodes/check] Partner API response status: " + res.status)

    if (!res.ok) {
      logger.warn("[promocodes/check] Partner API returned non-OK status: " +  res.status)
      return NextResponse.json({ valid: false })
    }

    const data = (await res.json()) as Partial<PromoCode>
    logger.log("[promocodes/check] Partner API response body: " + JSON.stringify(data))

    // Пустой объект {} — промокод не найден
    if (!data || !data.id) {
      logger.log("[promocodes/check] Promo not found (empty response)")
      return NextResponse.json({ valid: false })
    }

    logger.log("[promocodes/check] Valid promo: " + data.code + ", discount: " + data.discountPercent + "%, id: " + data.id)
    return NextResponse.json({
      valid: true,
      id: data.id,
      discountPercent: data.discountPercent,
      code: data.code,
    })
  } catch (err) {
    logger.error("[promocodes/check] Exception:", err)
    return NextResponse.json({ error: "Ошибка при проверке промокода" }, { status: 500 })
  }
}
