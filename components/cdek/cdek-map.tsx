"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CheckCircle2, Loader2, Maximize2, MapPin, Minimize2, Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { PvzLocation } from "./types"
import { cn, logerr2 } from "@/lib/utils"

const YANDEX_API_KEY = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY
const YANDEX_SCRIPT_ID = "yandex-maps-api"
const DEFAULT_ZOOM = 11
const ADDRESS_ZOOM = 16
const NEAREST_COUNT = 3
/** Сколько тост "ПВЗ установлен" висит в полной непрозрачности */
const TOAST_VISIBLE_MS = 1500
/** Длительность плавного появления/исчезновения тоста (совпадает с duration-200) */
const TOAST_FADE_MS = 200

export interface MapPvz {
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

interface YandexEvent {
  get(name: string): unknown
}

interface YandexMap {
  geoObjects: { add(object: unknown): void; remove(object: unknown): void }
  events: { add(event: string, handler: (event: YandexEvent) => void): void }
  setCenter(center: [number, number], zoom?: number): void
  /**
   * `fitToViewport` пересчитывает размеры и смещение контейнера. Без вызова после
   * изменения размера карта продолжает считать, что она прежнего размера и в прежней
   * точке экрана — из-за этого ломается перетаскивание мышью.
   */
  container: { fitToViewport(): void }
  destroy(): void
}

interface YandexPlacemark {
  events: { add(event: string, handler: (event: YandexEvent) => void): void }
  geometry: { getCoordinates(): [number, number] }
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
    options: Record<string, unknown>,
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
    script.addEventListener("error", () => reject(new Error("Failed to load Yandex Maps API")), {
      once: true,
    })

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

// Кэш координат города на время жизни страницы: переключение режимов
// "ПВЗ" / "Курьером" не должно дергать геокодер повторно.
const cityCenterCache = new Map<string, Promise<[number, number]>>()

function getCityCenter(city: string): Promise<[number, number]> {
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

async function reverseGeocode(point: [number, number]): Promise<string | null> {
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

function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} м` : `${km.toFixed(1)} км`
}

export function CdekMap({
  mode,
  city,
  pvzList = [],
  selectedPvzCode,
  onSelectPvz,
  onSelectAddress,
  onUnavailable,
  className,
}: {
  mode: "pvz" | "courier"
  city: string
  pvzList?: MapPvz[]
  selectedPvzCode?: string | null
  onSelectPvz?: (pvz: PvzLocation) => void
  onSelectAddress?: (address: string, latitude: number, longitude: number) => void
  /** Карта/геокодер недоступны — родитель может показать текстовый режим выбора */
  onUnavailable?: (reason: string) => void
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<YandexMap | null>(null)
  const ymapsRef = useRef<YandexMapsApi | null>(null)
  const addressMarkerRef = useRef<YandexPlacemark | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onUnavailableRef = useRef(onUnavailable)
  onUnavailableRef.current = onUnavailable

  // Список ПВЗ читаем через ref, а в зависимостях эффекта держим стабильный строковый ключ:
  // иначе дефолтный `[]` (режим "курьер") — новая ссылка на каждый рендер и эффект зацикливается.
  const pvzListRef = useRef(pvzList)
  pvzListRef.current = pvzList
  const pvzKey = useMemo(
    () => (mode === "pvz" ? pvzList.map((pvz) => pvz.code).join(",") : ""),
    [mode, pvzList],
  )

  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [nearest, setNearest] = useState<Array<{ pvz: MapPvz; km: number }>>([])
  const [pickedAddress, setPickedAddress] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  // Тост живёт в двух состояниях: `mounted` держит узел в DOM, `shown` управляет
  // opacity — иначе элемент исчезал бы мгновенно, без обратной анимации.
  const [expanded, setExpanded] = useState(false)
  const [toastMounted, setToastMounted] = useState(false)
  const [toastShown, setToastShown] = useState(false)
  const toastHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const toastUnmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const toastFrameRef = useRef<number | null>(null)

  // Метки создаются один раз при инициализации карты, поэтому обработчик клика
  // читает актуальный selectPvz через ref, а не через устаревшее замыкание.
  const selectPvzRef = useRef(selectPvz)
  selectPvzRef.current = selectPvz

  // Таймеры тоста живут вне React — гасим их при размонтировании карты.
  useEffect(() => {
    return () => {
      if (toastHideTimerRef.current) clearTimeout(toastHideTimerRef.current)
      if (toastUnmountTimerRef.current) clearTimeout(toastUnmountTimerRef.current)
      if (toastFrameRef.current) cancelAnimationFrame(toastFrameRef.current)
    }
  }, [])

  // Разворот меняет размер контейнера, поэтому карте нужно пересчитать геометрию:
  // ждём кадр (чтобы браузер применил новые классы) и вызываем fitToViewport.
  useEffect(() => {
    if (!ready) return
    const frame = requestAnimationFrame(() => {
      try {
        mapRef.current?.container.fitToViewport()
      } catch (caughtError) {
        logerr2("[cdek-map] fitToViewport failed", caughtError)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [expanded, ready])

  // В развёрнутом режиме карта занимает весь экран: блокируем прокрутку страницы
  // и разрешаем выход по Escape.
  useEffect(() => {
    if (!expanded) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false)
    }
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [expanded])

  useEffect(() => {
    if (!YANDEX_API_KEY) {
      const reason = "Не задан ключ JavaScript API Яндекс.Карт."
      setError(reason)
      onUnavailableRef.current?.(reason)
      return
    }

    if (!city.trim()) {
      setError("Сначала выберите город.")
      return
    }

    let cancelled = false
    setReady(false)
    setError(null)
    setSearch("")
    setSuggestions([])
    setSuggestOpen(false)
    setSearchError(null)
    setNearest([])
    setPickedAddress(null)
    addressMarkerRef.current = null

    Promise.all([loadYandexMaps(), getCityCenter(city)])
      .then(([ymaps, center]) => {
        if (cancelled || !containerRef.current) return

        ymapsRef.current = ymaps

        const map = new ymaps.Map(containerRef.current, {
          center,
          zoom: DEFAULT_ZOOM,
          // Штатный "fullscreenControl" не используем: в iframe нативный Fullscreen API
          // недоступен, ymaps переключается на CSS-фолбэк и карта теряет корректные
          // размеры/смещение — перетаскивание перестаёт работать. Разворот делаем сами.
          controls: ["zoomControl", "geolocationControl"],
        })
        mapRef.current = map

        if (mode === "courier") {
          map.events.add("click", (event) => {
            const coords = event.get("coords") as [number, number] | undefined
            if (coords) void pickPoint(coords)
          })
        }

        if (mode === "pvz") {
          const placemarks = pvzListRef.current
            .filter(
              (pvz) =>
                Number.isFinite(pvz.location.latitude) && Number.isFinite(pvz.location.longitude),
            )
            .map((pvz) => {
              const placemark = new ymaps.Placemark(
                [pvz.location.latitude, pvz.location.longitude],
                { hintContent: pvz.location.address_full ?? pvz.location.address },
                { preset: "islands#redDeliveryIcon" },
              )
              // Клик по метке сразу выбирает пункт — без промежуточного подтверждения.
              placemark.events.add("click", () => {
                selectPvzRef.current(pvz)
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
        }

        setReady(true)
      })
      .catch((caughtError: unknown) => {
        logerr2("[cdek-map] init failed", caughtError)
        if (!cancelled) {
          const reason =
            caughtError instanceof Error
              ? caughtError.message
              : "Не удалось загрузить карту. Попробуйте ещё раз."
          setError(reason)
          onUnavailableRef.current?.(reason)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, city, pvzKey])

  function placeHomeMarker(point: [number, number], hint: string) {
    const map = mapRef.current
    const ymaps = ymapsRef.current
    if (!map || !ymaps) return

    if (addressMarkerRef.current) {
      map.geoObjects.remove(addressMarkerRef.current)
      addressMarkerRef.current = null
    }

    const marker = new ymaps.Placemark(
      point,
      { hintContent: hint, balloonContent: hint },
      { preset: "islands#blueHomeCircleIcon", draggable: mode === "courier" },
    )

    if (mode === "courier") {
      marker.events.add("dragend", () => {
        void pickPoint(marker.geometry.getCoordinates(), { keepMarker: true })
      })
    }

    map.geoObjects.add(marker)
    addressMarkerRef.current = marker
  }

  async function pickPoint(point: [number, number], options?: { keepMarker?: boolean }) {
    setPicking(true)
    setSearchError(null)
    try {
      const address = await reverseGeocode(point)
      const label = address ?? `${point[0].toFixed(5)}, ${point[1].toFixed(5)}`
      if (!options?.keepMarker) placeHomeMarker(point, label)
      setPickedAddress(label)
      setSearch(address ?? "")
      onSelectAddress?.(label, point[0], point[1])
    } catch (caughtError: unknown) {
      logerr2("[cdek-map] reverse geocode failed", caughtError)
      setSearchError("Не удалось определить адрес точки")
    } finally {
      setPicking(false)
    }
  }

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
      setSearchError(caughtError instanceof Error ? caughtError.message : "Поиск адреса недоступен")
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
    if (!map) return

    const point: [number, number] = [suggestion.latitude, suggestion.longitude]
    const label = [suggestion.title, suggestion.subtitle].filter(Boolean).join(", ")

    setSearch(suggestion.title)
    setSuggestOpen(false)
    setSuggestions([])

    placeHomeMarker(point, suggestion.title)
    map.setCenter(point, ADDRESS_ZOOM)

    if (mode === "courier") {
      setPickedAddress(label)
      onSelectAddress?.(label, point[0], point[1])
      return
    }

    const sorted = pvzList
      .filter(
        (pvz) => Number.isFinite(pvz.location.latitude) && Number.isFinite(pvz.location.longitude),
      )
      .map((pvz) => ({
        pvz,
        km: distanceKm(point, [pvz.location.latitude, pvz.location.longitude]),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, NEAREST_COUNT)

    setNearest(sorted)
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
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

  /** Выбор пункта в один шаг: центрируем карту и сразу отдаём ПВЗ наверх. */
  function selectPvz(pvz: MapPvz) {
    mapRef.current?.setCenter(
      [pvz.location.latitude, pvz.location.longitude],
      Math.max(DEFAULT_ZOOM, 15),
    )
    onSelectPvz?.({
      code: pvz.code,
      name: pvz.name,
      address: pvz.location.address_full ?? pvz.location.address,
      workTime: pvz.work_time,
    })

    // Список ближайших пунктов — одноразовая подсказка: после выбора он больше не нужен,
    // карта уже отцентрирована на выбранном ПВЗ.
    setNearest([])

    // Короткое зелёное подтверждение: перезапускаем таймеры, если жмут пункты подряд.
    if (toastHideTimerRef.current) clearTimeout(toastHideTimerRef.current)
    if (toastUnmountTimerRef.current) clearTimeout(toastUnmountTimerRef.current)
    if (toastFrameRef.current) cancelAnimationFrame(toastFrameRef.current)

    setToastMounted(true)
    // Первый кадр отдаём прозрачному состоянию, чтобы transition реально сработал.
    toastFrameRef.current = requestAnimationFrame(() => {
      toastFrameRef.current = requestAnimationFrame(() => setToastShown(true))
    })

    toastHideTimerRef.current = setTimeout(() => {
      setToastShown(false)
      toastUnmountTimerRef.current = setTimeout(() => setToastMounted(false), TOAST_FADE_MS)
    }, TOAST_VISIBLE_MS)
  }

  // Если карта упала в ошибку, разворачивать нечего.
  const isExpanded = expanded && !error

  return (
    <div
      className={cn(
        className,
        isExpanded && "fixed inset-0 z-50 flex flex-col gap-2 bg-background p-3 sm:p-4",
      )}
    >
      {!error && (
        <div className={cn("relative", !isExpanded && "mb-2")}>
          <label htmlFor={`cdek-map-search-${mode}`} className="sr-only">
            Поиск адреса на карте
          </label>
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id={`cdek-map-search-${mode}`}
            autoComplete="off"
            placeholder="Ваш адрес, например: Балтийская, 21"
            value={search}
            onChange={(event) => handleSearchChange(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => suggestions.length > 0 && setSuggestOpen(true)}
            onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            className="h-11 pl-9 pr-16"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {(searching || picking) && (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
            )}
            {search.length > 0 && !searching && !picking && (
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
          {searchError && <p className="mt-1 text-xs text-muted-foreground">{searchError}</p>}
        </div>
      )}

      <div
        className={cn(
          "relative overflow-hidden rounded-xl border border-border",
          isExpanded && "min-h-0 flex-1",
        )}
      >
        {error ? (
          <div className="flex h-64 items-center justify-center p-6 text-center text-sm text-destructive">
            {error}
          </div>
        ) : (
          <>
            {!ready && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
                <Loader2 className="animate-spin text-primary" aria-hidden="true" />
                <span className="sr-only">Загрузка карты</span>
              </div>
            )}
            <div
              ref={containerRef}
              className={cn("w-full", isExpanded ? "h-full" : "h-[320px] sm:h-[380px]")}
            />

            {ready && (
              <button
                type="button"
                onClick={() => setExpanded((previous) => !previous)}
                className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background/95 text-foreground shadow-md transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="sr-only">
                  {isExpanded ? "Свернуть карту" : "Развернуть карту на весь экран"}
                </span>
              </button>
            )}

            {toastMounted && (
              <div
                role="status"
                aria-live="polite"
                className={cn(
                  "pointer-events-none absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-lg transition-[opacity,scale] duration-200 ease-out",
                  toastShown ? "scale-100 opacity-100" : "scale-95 opacity-0",
                )}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ПВЗ установлен
              </div>
            )}

            {ready && mode === "courier" && !pickedAddress && (
              <div className="pointer-events-none absolute left-3 right-14 top-3 rounded-lg border border-border bg-background/95 px-3 py-2 text-center text-xs text-muted-foreground shadow-sm">
                Нажмите на карту, чтобы указать адрес доставки — или найдите его в поиске выше
              </div>
            )}

            {ready && mode === "courier" && pickedAddress && (
              <div className="absolute inset-x-3 bottom-3 flex items-start gap-2 rounded-xl border border-primary/30 bg-background p-3 shadow-lg sm:inset-x-auto sm:left-3 sm:max-w-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Адрес доставки
                  </p>
                  <p className="mt-0.5 text-sm text-foreground">{pickedAddress}</p>
                </div>
              </div>
            )}

            {ready && mode === "pvz" && pvzList.length === 0 && (
              <div className="absolute left-4 right-14 top-4 rounded-lg border border-border bg-background p-3 text-center text-sm text-muted-foreground shadow-sm">
                В выбранном городе пункты выдачи не найдены.
              </div>
            )}

            {ready && mode === "pvz" && nearest.length > 0 && (
              <div className="absolute inset-x-3 bottom-3 flex flex-col gap-2 rounded-xl border border-border bg-background p-3 shadow-lg sm:inset-x-auto sm:left-3 sm:max-w-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ближайшие пункты к адресу
                  </p>
                  <button
                    type="button"
                    onClick={() => setNearest([])}
                    className="-mr-1 -mt-1 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">Скрыть список ближайших пунктов</span>
                  </button>
                </div>
                <ul className="flex flex-col gap-1">
                  {nearest.map(({ pvz, km }) => {
                    const isSelected = selectedPvzCode === pvz.code
                    return (
                      <li key={pvz.code}>
                        <button
                          type="button"
                          onClick={() => selectPvz(pvz)}
                          className={cn(
                            "flex w-full items-start justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm",
                            isSelected
                              ? "bg-primary/10 text-foreground"
                              : "hover:bg-accent hover:text-accent-foreground",
                          )}
                        >
                          <span className="flex min-w-0 items-start gap-2">
                            {isSelected && (
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-foreground">
                              {pvz.location.address_full ?? pvz.location.address}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {formatDistance(km)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
