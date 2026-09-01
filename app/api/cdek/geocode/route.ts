import { NextRequest, NextResponse } from "next/server"
import { logerr2 } from "@/lib/utils"

const GEOCODER_URL = "https://geocode-maps.yandex.ru/1.x/"
const MAX_CITY_LENGTH = 120
const MAX_QUERY_LENGTH = 200

interface YandexGeoObject {
  name?: string
  description?: string
  Point?: { pos?: string }
  metaDataProperty?: {
    GeocoderMetaData?: {
      text?: string
      precision?: string
    }
  }
}

interface YandexGeocoderResponse {
  response?: {
    GeoObjectCollection?: {
      featureMember?: Array<{ GeoObject?: YandexGeoObject }>
    }
  }
}

function parsePoint(geoObject?: YandexGeoObject): [number, number] | null {
  const [longitude, latitude] = geoObject?.Point?.pos?.split(" ").map(Number) ?? []
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  return [latitude, longitude]
}

async function requestGeocoder(geocode: string, results: number) {
  const apiKey = process.env.YANDEX_GEOCODER_API_KEY
  if (!apiKey) return { error: "Серверный ключ геокодера не настроен", status: 503 } as const

  const params = new URLSearchParams({
    apikey: apiKey,
    geocode,
    format: "json",
    lang: "ru_RU",
    results: String(results),
  })

  const response = await fetch(`${GEOCODER_URL}?${params}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
    headers: {
      Referer: "https://smartcardio.ru",
    },
  })

  if (!response.ok) {
    throw new Error(`Yandex Geocoder responded with ${response.status}`)
  }

  const data = (await response.json()) as YandexGeocoderResponse
  return {
    features:
      data.response?.GeoObjectCollection?.featureMember
        ?.map((member) => member.GeoObject)
        .filter((geoObject): geoObject is YandexGeoObject => Boolean(geoObject)) ?? [],
  } as const
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const city = searchParams.get("city")?.trim()
  const query = searchParams.get("query")?.trim()
  const ll = searchParams.get("ll")?.trim()

  // Обратное геокодирование: координаты точки на карте → адрес
  if (ll) {
    const [latitude, longitude] = ll.split(",").map(Number)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json({ error: "Некорректные координаты" }, { status: 400 })
    }

    try {
      const result = await requestGeocoder(`${longitude},${latitude}`, 1)
      if ("error" in result) {
        return NextResponse.json({ error: result.error }, { status: result.status })
      }

      const geoObject = result.features[0]
      const address =
        geoObject?.metaDataProperty?.GeocoderMetaData?.text ??
        [geoObject?.description, geoObject?.name].filter(Boolean).join(", ")

      if (!address) {
        return NextResponse.json({ error: "Адрес по точке не найден" }, { status: 404 })
      }

      return NextResponse.json({ address, latitude, longitude })
    } catch (error) {
      logerr2("[cdek/geocode:reverse]", error)
      return NextResponse.json(
        { error: "Сервис геокодирования временно недоступен" },
        { status: 502 },
      )
    }
  }

  if (query) {
    if (query.length > MAX_QUERY_LENGTH || (city && city.length > MAX_CITY_LENGTH)) {
      return NextResponse.json({ error: "Слишком длинный запрос" }, { status: 400 })
    }

    // Город добавляем в запрос, чтобы «Балтийская, 21» искалась именно в выбранном городе
    const geocode = city ? `${city}, ${query}` : `${query}, Россия`

    try {
      const result = await requestGeocoder(geocode, 6)
      if ("error" in result) {
        return NextResponse.json({ error: result.error }, { status: result.status })
      }

      const suggestions = result.features
        .map((geoObject) => {
          const point = parsePoint(geoObject)
          if (!point) return null
          const meta = geoObject.metaDataProperty?.GeocoderMetaData
          return {
            title: geoObject.name ?? meta?.text ?? query,
            subtitle: geoObject.description ?? "",
            precision: meta?.precision ?? "other",
            latitude: point[0],
            longitude: point[1],
          }
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)

      return NextResponse.json({ results: suggestions })
    } catch (error) {
      logerr2("[cdek/geocode:query]", error)
      return NextResponse.json(
        { error: "Сервис геокодирования временно недоступен" },
        { status: 502 },
      )
    }
  }

  if (!city || city.length > MAX_CITY_LENGTH) {
    return NextResponse.json(
      { error: "Укажите корректное название города" },
      { status: 400 },
    )
  }

  try {
    const result = await requestGeocoder(`${city}, Россия`, 1)
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    const point = parsePoint(result.features[0])
    if (!point) {
      return NextResponse.json({ error: "Не удалось найти город на карте" }, { status: 404 })
    }

    return NextResponse.json({ latitude: point[0], longitude: point[1] })
  } catch (error) {
    logerr2("[cdek/geocode]", error)
    return NextResponse.json(
      { error: "Сервис геокодирования временно недоступен" },
      { status: 502 },
    )
  }
}
