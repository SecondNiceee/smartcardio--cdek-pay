"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Loader2, MapPin, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { PvzLocation } from "./types"
import { logerr2 } from "@/lib/utils"

const YANDEX_API_KEY = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY
const YANDEX_SCRIPT_ID = "yandex-maps-api"
const DEFAULT_ZOOM = 11
const ADDRESS_ZOOM = 16
const NEAREST_COUNT = 3

interface MapPvz {
  code: string
  name: string
  location: {
    address: string
    address_full?: string
    latitude: number
    longitude: number
  }
  work_time: string
}

interface AddressSuggestion {
  title: string
  subtitle: string
  precision: string
  latitude: number
  longitude: number
}

interface YandexMap {
  geoObjects: { add(object: unknown): void; remove(object: unknown): void }
  setCenter(center: [number, number], zoom?: number): void
  destroy(): void
}

interface YandexPlacemark {
  events: { add(event: string, handler: () => void): void }
}

interface YandexClusterer {
  add(objects: YandexPlacemark[]): void
}

interface YandexMapsApi {
  ready(callback: () => void): void
  Map: new (
    element: HTMLElement,
    state: { center: [number, number]; zoom: number; controls: string[] },
  ) => YandexMap
  Placemark: new (
    coordinates: [number, number],
    properties: Record<string, string>,
    options: Record<string, string>,
  ) => YandexPlacemark
  Clusterer: new (options: Record<string, boolean | number | string>) => YandexClusterer
}

declare global {
  interface Window {
    ymaps?: YandexMapsApi
  }
}

let yandexMapsPromise: Promise<YandexMapsApi> | null = null

function loadYandexMaps(): Promise<YandexMapsApi> {
  if (window.ymaps) {
    return new Promise((resolve) => window.ymaps?.ready(() => resolve(window.ymaps!)))
  }

  if (yandexMapsPromise) return yandexMapsPromise

  yandexMapsPromise = new Promise<YandexMapsApi>((resolve, reject) => {
    const existingScript = document.getElementById(YANDEX_SCRIPT_ID) as HTMLScriptElement | null
    const script = existingScript ?? document.createElement("script")

    const handleLoad = () => {
      if (!window.ymaps) {
        reject(new Error("Yandex Maps API is unavailable"))
        return
      }
      window.ymaps.ready(() => resolve(window.ymaps!))
    }

    script.addEventListener("load", handleLoad, { once: true })
    script.addEventListener(
      "error",
      () => reject(new Error("Failed to load Yandex Maps API")),
      { once: true },
    )

    if (!existingScript) {
      script.id = YANDEX_SCRIPT_ID
      script.async = true
      script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(YANDEX_API_KEY ?? "")}&lang=ru_RU`
      document.head.appendChild(script)
    }
  }).catch((error) => {
    yandexMapsPromise = null
    throw error
  })

  return yandexMapsPromise!
}

async function getCityCenter(city: string): Promise<[number, number]> {
  const response = await fetch(`/api/cdek/geocode?city=${encodeURIComponent(city)}`)
  const data = (await response.json()) as {
    latitude?: number
    longitude?: number
    error?: string
  }

  if (!response.ok || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) {
    throw new Error(data.error ?? "Не удалось определить координаты города")
  }

  return [data.latitude!, data.longitude!]
}

function distanceKm(
  [latA, lngA]: [number, number],
  [latB, lngB]: [number, number],
): number {
  const earthRadius = 6371
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(latB - latA)
  const dLng = toRad(lngB - lngA)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * Math.sin(dLng / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.sqrt(a))
}

function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} м` : `${km.toFixed(1)} км`
}

export function CdekMapDialog({
  open,
  onOpenChange,
  city,
  pvzList,
  onSelect,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  city: string
  pvzList: MapPvz[]
  onSelect: (pvz: PvzLocation) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<YandexMap | null>(null)
  const ymapsRef = useRef<YandexMapsApi | null>(null)
  const addressMarkerRef = useRef<YandexPlacemark | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activePvz, setActivePvz] = useState<MapPvz | null>(null)
  const [search, setSearch] = useState("")
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [nearest, setNearest] = useState<Array<{ pvz: MapPvz; km: number }>>([])

  useEffect(() => {
    if (!open) return

    if (!YANDEX_API_KEY) {
      setError("Не задан ключ JavaScript API Яндекс.Карт.")
      return
    }

    if (!city.trim()) {
      setError("Сначала выберите город.")
      return
    }

    let cancelled = false
    setReady(false)
    setError(null)
    setActivePvz(null)
    setSearch("")
    setSuggestions([])
    setSuggestOpen(false)
    setSearchError(null)
    setNearest([])
    addressMarkerRef.current = null

    Promise.all([loadYandexMaps(), getCityCenter(city)])
      .then(([ymaps, center]) => {
        if (cancelled || !containerRef.current) return

        ymapsRef.current = ymaps

        const map = new ymaps.Map(containerRef.current, {
          center,
          zoom: DEFAULT_ZOOM,
          controls: ["zoomControl", "fullscreenControl"],
        })
        mapRef.current = map

        const placemarks = pvzList
          .filter(
            (pvz) =>
              Number.isFinite(pvz.location.latitude) &&
              Number.isFinite(pvz.location.longitude),
          )
          .map((pvz) => {
            const placemark = new ymaps.Placemark(
              [pvz.location.latitude, pvz.location.longitude],
              { hintContent: pvz.location.address_full ?? pvz.location.address },
              { preset: "islands#redDeliveryIcon" },
            )
            placemark.events.add("click", () => {
              setActivePvz(pvz)
              map.setCenter(
                [pvz.location.latitude, pvz.location.longitude],
                Math.max(DEFAULT_ZOOM, 14),
              )
            })
            return placemark
          })

        if (placemarks.length > 0) {
          const clusterer = new ymaps.Clusterer({
            preset: "islands#redClusterIcons",
            groupByCoordinates: false,
            clusterDisableClickZoom: false,
          })
          clusterer.add(placemarks)
          map.geoObjects.add(clusterer)
        }

        setReady(true)
      })
      .catch((caughtError: unknown) => {
        logerr2("[cdek-map] init failed", caughtError)
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Не удалось загрузить карту. Попробуйте ещё раз.",
          )
        }
      })

    return () => {
      cancelled = true
      if (debounceRef.current) clearTimeout(debounceRef.current)
      mapRef.current?.destroy()
      mapRef.current = null
      ymapsRef.current = null
      addressMarkerRef.current = null
    }
  }, [open, city, pvzList])

  async function fetchSuggestions(value: string) {
    setSearching(true)
    setSearchError(null)
    try {
      const params = new URLSearchParams({ query: value })
      if (city.trim()) params.set("city", city.trim())
      const response = await fetch(`/api/cdek/geocode?${params}`)
      const data = (await response.json()) as { results?: AddressSuggestion[]; error?: string }

      if (!response.ok) throw new Error(data.error ?? "Не удалось найти адрес")

      const results = (data.results ?? []).filter(
        (item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude),
      )
      setSuggestions(results)
      setSuggestOpen(true)
      if (results.length === 0) setSearchError("Адрес не найден, попробуйте уточнить запрос")
    } catch (caughtError: unknown) {
      logerr2("[cdek-map] address search failed", caughtError)
      setSuggestions([])
      setSuggestOpen(false)
      setSearchError(
        caughtError instanceof Error ? caughtError.message : "Поиск адреса недоступен",
      )
    } finally {
      setSearching(false)
    }
  }

  function handleSearchChange(value: string) {
    setSearch(value)
    setSearchError(null)
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (value.trim().length < 3) {
      setSuggestions([])
      setSuggestOpen(false)
      return
    }

    debounceRef.current = setTimeout(() => {
      void fetchSuggestions(value.trim())
    }, 400)
  }

  function focusAddress(suggestion: AddressSuggestion) {
    const map = mapRef.current
    const ymaps = ymapsRef.current
    if (!map || !ymaps) return

    const point: [number, number] = [suggestion.latitude, suggestion.longitude]

    setSearch(suggestion.title)
    setSuggestOpen(false)
    setSuggestions([])

    if (addressMarkerRef.current) {
      map.geoObjects.remove(addressMarkerRef.current)
      addressMarkerRef.current = null
    }

    const marker = new ymaps.Placemark(
      point,
      { hintContent: suggestion.title, balloonContent: suggestion.title },
      { preset: "islands#blueHomeCircleIcon" },
    )
    map.geoObjects.add(marker)
    addressMarkerRef.current = marker
    map.setCenter(point, ADDRESS_ZOOM)

    const sorted = pvzList
      .filter(
        (pvz) =>
          Number.isFinite(pvz.location.latitude) && Number.isFinite(pvz.location.longitude),
      )
      .map((pvz) => ({
        pvz,
        km: distanceKm(point, [pvz.location.latitude, pvz.location.longitude]),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, NEAREST_COUNT)

    setNearest(sorted)
    setActivePvz(null)
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault()
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (suggestions.length > 0) {
      focusAddress(suggestions[0])
      return
    }
    if (search.trim().length >= 3) void fetchSuggestions(search.trim())
  }

  function resetSearch() {
    setSearch("")
    setSuggestions([])
    setSuggestOpen(false)
    setSearchError(null)
    setNearest([])
    const map = mapRef.current
    if (map && addressMarkerRef.current) {
      map.geoObjects.remove(addressMarkerRef.current)
      addressMarkerRef.current = null
    }
  }

  function focusPvz(pvz: MapPvz) {
    setActivePvz(pvz)
    mapRef.current?.setCenter(
      [pvz.location.latitude, pvz.location.longitude],
      Math.max(DEFAULT_ZOOM, 15),
    )
  }

  const selectActivePvz = () => {
    if (!activePvz) return
    onSelect({
      code: activePvz.code,
      name: activePvz.name,
      address: activePvz.location.address_full ?? activePvz.location.address,
      workTime: activePvz.work_time,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-3 overflow-hidden p-4 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <MapPin aria-hidden="true" />
            Выберите пункт выдачи на карте
          </DialogTitle>
          <DialogDescription>
            {city}: доступно пунктов — {pvzList.length}
          </DialogDescription>
        </DialogHeader>

        {!error && (
          <form onSubmit={handleSearchSubmit} className="relative">
            <label htmlFor="cdek-map-search" className="sr-only">
              Поиск адреса на карте
            </label>
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="cdek-map-search"
              autoComplete="off"
              placeholder="Ваш адрес, например: Балтийская, 21"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              onFocus={() => suggestions.length > 0 && setSuggestOpen(true)}
              onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
              className="h-11 pl-9 pr-16"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {searching && (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
              )}
              {search.length > 0 && !searching && (
                <button
                  type="button"
                  onClick={resetSearch}
                  className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">Очистить поиск</span>
                </button>
              )}
            </div>

            {suggestOpen && suggestions.length > 0 && (
              <ul className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md">
                {suggestions.map((item, index) => (
                  <li key={`${item.latitude}-${item.longitude}-${index}`}>
                    <button
                      type="button"
                      onMouseDown={() => focusAddress(item)}
                      className="flex w-full flex-col gap-0.5 px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                    >
                      <span className="font-medium">{item.title}</span>
                      {item.subtitle && (
                        <span className="text-xs text-muted-foreground">{item.subtitle}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {searchError && (
              <p className="mt-1 text-xs text-muted-foreground">{searchError}</p>
            )}
          </form>
        )}

        <div className="relative overflow-hidden rounded-xl border border-border">
          {error ? (
            <div className="flex h-[60vh] items-center justify-center p-6 text-center text-sm text-destructive">
              {error}
            </div>
          ) : (
            <>
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                  <Loader2 className="animate-spin text-primary" aria-hidden="true" />
                  <span className="sr-only">Загрузка карты</span>
                </div>
              )}
              <div ref={containerRef} className="h-[60vh] w-full" />
              {ready && pvzList.length === 0 && (
                <div className="absolute inset-x-4 top-4 rounded-lg border border-border bg-background p-3 text-center text-sm text-muted-foreground shadow-sm">
                  В выбранном городе пункты выдачи не найдены.
                </div>
              )}
              {ready && !activePvz && nearest.length > 0 && (
                <div className="absolute inset-x-3 bottom-3 flex flex-col gap-2 rounded-xl border border-border bg-background p-3 shadow-lg sm:inset-x-auto sm:left-3 sm:max-w-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ближайшие пункты к адресу
                  </p>
                  <ul className="flex flex-col gap-1">
                    {nearest.map(({ pvz, km }) => (
                      <li key={pvz.code}>
                        <button
                          type="button"
                          onClick={() => focusPvz(pvz)}
                          className="flex w-full items-start justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                        >
                          <span className="text-foreground">
                            {pvz.location.address_full ?? pvz.location.address}
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {formatDistance(km)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {activePvz && (
                <div className="absolute inset-x-3 bottom-3 flex flex-col gap-3 rounded-xl border border-border bg-background p-4 shadow-lg sm:inset-x-auto sm:left-3 sm:max-w-sm">
                  <div className="flex flex-col gap-1">
                    <p className="font-semibold text-foreground">{activePvz.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {activePvz.location.address_full ?? activePvz.location.address}
                    </p>
                    {activePvz.work_time && (
                      <p className="text-sm text-muted-foreground">{activePvz.work_time}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" onClick={selectActivePvz} className="flex-1">
                      Выбрать этот пункт
                    </Button>
                    {nearest.length > 0 && (
                      <Button type="button" variant="outline" onClick={() => setActivePvz(null)}>
                        Назад
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
