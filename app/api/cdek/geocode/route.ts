import { NextRequest, NextResponse } from "next/server"
import { logerr2 } from "@/lib/utils"

const GEOCODER_URL = "https://geocode-maps.yandex.ru/1.x/"
const MAX_CITY_LENGTH = 120

interface YandexGeocoderResponse {
  response?: {
    GeoObjectCollection?: {
      featureMember?: Array<{
        GeoObject?: {
          Point?: { pos?: string }
        }
      }>
    }
  }
}

export async function GET(request: NextRequest) {
  const city = request.nextUrl.searchParams.get("city")?.trim()

  if (!city || city.length > MAX_CITY_LENGTH) {
    return NextResponse.json(
      { error: "Укажите корректное название города" },
      { status: 400 },
    )
  }

  const apiKey = process.env.YANDEX_GEOCODER_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: "Серверный ключ геокодера не настроен" },
      { status: 503 },
    )
  }

  const params = new URLSearchParams({
    apikey: apiKey,
    geocode: `${city}, Россия`,
    format: "json",
    lang: "ru_RU",
    results: "1",
  })

  try {
    const response = await fetch(`${GEOCODER_URL}?${params}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    })

    if (!response.ok) {
      throw new Error(`Yandex Geocoder responded with ${response.status}`)
    }

    const data = (await response.json()) as YandexGeocoderResponse
    const position =
      data.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject?.Point?.pos
    const [longitude, latitude] = position?.split(" ").map(Number) ?? []

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json(
        { error: "Не удалось найти город на карте" },
        { status: 404 },
      )
    }

    return NextResponse.json({ latitude, longitude })
  } catch (error) {
    logerr2("[cdek/geocode]", error)
    return NextResponse.json(
      { error: "Сервис геокодирования временно недоступен" },
      { status: 502 },
    )
  }
}
