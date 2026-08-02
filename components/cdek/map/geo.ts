import type { MapPvz, NearestPvz } from "./types"

export const DEFAULT_ZOOM = 11
export const ADDRESS_ZOOM = 16
/** Зум, на который встаём после выбора конкретного ПВЗ */
export const PVZ_ZOOM = 15
/** Сколько ближайших пунктов показываем после поиска адреса */
export const NEAREST_COUNT = 3

// Кэш координат города на время жизни страницы: переключение режимов
// "ПВЗ" / "Курьером" не должно дергать геокодер повторно.
const cityCenterCache = new Map<string, Promise<[number, number]>>()

export function getCityCenter(city: string): Promise<[number, number]> {
  const key = city.trim().toLowerCase()
  const cached = cityCenterCache.get(key)
  if (cached) return cached

  const request = (async () => {
    const response = await fetch(`/api/cdek/geocode?city=${encodeURIComponent(city)}`)
    const data = (await response.json()) as {
      latitude?: number
      longitude?: number
      error?: string
    }

    if (!response.ok || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) {
      throw new Error(data.error ?? "Не удалось определить координаты города")
    }

    return [data.latitude!, data.longitude!] as [number, number]
  })()

  // Неудачный запрос не кэшируем, чтобы можно было повторить попытку.
  request.catch(() => cityCenterCache.delete(key))
  cityCenterCache.set(key, request)
  return request
}

export async function reverseGeocode(point: [number, number]): Promise<string | null> {
  const response = await fetch(`/api/cdek/geocode?ll=${point[0]},${point[1]}`)
  const data = (await response.json()) as { address?: string; error?: string }
  if (!response.ok) return null
  return data.address ?? null
}

function distanceKm([latA, lngA]: [number, number], [latB, lngB]: [number, number]): number {
  const earthRadius = 6371
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(latB - latA)
  const dLng = toRad(lngB - lngA)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * Math.sin(dLng / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.sqrt(a))
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} м` : `${km.toFixed(1)} км`
}

/** Отбирает ближайшие к точке пункты выдачи, отсортированные по расстоянию. */
export function findNearestPvz(point: [number, number], pvzList: MapPvz[]): NearestPvz[] {
  return pvzList
    .filter(
      (pvz) => Number.isFinite(pvz.location.latitude) && Number.isFinite(pvz.location.longitude),
    )
    .map((pvz) => ({
      pvz,
      km: distanceKm(point, [pvz.location.latitude, pvz.location.longitude]),
    }))
    .sort((a, b) => a.km - b.km)
    .slice(0, NEAREST_COUNT)
}

export function pvzAddress(pvz: MapPvz): string {
  return pvz.location.address_full ?? pvz.location.address
}
