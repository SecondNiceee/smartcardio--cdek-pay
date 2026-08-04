"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn, logerr2 } from "@/lib/utils"
import type { PvzLocation } from "./types"
import {
  ADDRESS_ZOOM,
  DEFAULT_ZOOM,
  PVZ_ZOOM,
  findNearestPvz,
  getCityCenter,
  pvzAddress,
  reverseGeocode,
} from "./map/geo"
import { MapSearch } from "./map/map-search"
import {
  ExpandToggle,
  MapHint,
  NearestPvzList,
  PickedAddressCard,
  PvzSelectedToast,
} from "./map/map-overlays"
import type {
  AddressSuggestion,
  MapMode,
  MapPvz,
  NearestPvz,
  YandexMap,
  YandexMapsApi,
  YandexPlacemark,
} from "./map/types"
import { useFadeToast } from "./map/use-fade-toast"
import { useMapExpand } from "./map/use-map-expand"
import { YANDEX_API_KEY, loadYandexMaps } from "./map/yandex-loader"

export type { MapPvz } from "./map/types"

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
  mode: MapMode
  city: string
  pvzList?: MapPvz[]
  selectedPvzCode?: string | null
  onSelectPvz?: (pvz: PvzLocation) => void
  onSelectAddress?: (address: string, latitude: number, longitude: number) => void
  /** Карта/геокодер недоступны — родитель может показать текстовый режим выбора */
  onUnavailable?: (reason: string) => void
  className?: string
}) {
  const mapRef = useRef<YandexMap | null>(null)
  const ymapsRef = useRef<YandexMapsApi | null>(null)
  const addressMarkerRef = useRef<YandexPlacemark | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onUnavailableRef = useRef(onUnavailable)
  onUnavailableRef.current = onUnavailable

  /**
   * DOM-узел карты создаём вручную и переносим между инлайн-контейнером и
   * фуллскрин-диалогом. Если бы узел рендерил React в двух разных местах, он бы
   * пересоздавался — ymaps потерял бы своё содержимое и карту пришлось бы
   * инициализировать заново.
   */
  const mapNodeRef = useRef<HTMLDivElement | null>(null)
  const getMapNode = useCallback(() => {
    if (typeof document === "undefined") return null
    if (!mapNodeRef.current) {
      const node = document.createElement("div")
      node.style.width = "100%"
      node.style.height = "100%"
      mapNodeRef.current = node
    }
    return mapNodeRef.current
  }, [])

  const attachMapNode = useCallback(
    (host: HTMLDivElement | null) => {
      const node = getMapNode()
      if (!host || !node) return

      // До переноса сбрасываем полноэкранную пиксельную ширину. Иначе широкий
      // DOM-узел карты становится min-content шириной формы и растягивает весь её
      // контент за пределы попапа ещё до вызова fitToViewport().
      node.style.width = "100%"
      node.style.maxWidth = "100%"
      node.style.minWidth = "0"
      if (node.parentElement !== host) host.appendChild(node)

      const fit = () => {
        try {
          mapRef.current?.container.fitToViewport()
        } catch (caughtError: unknown) {
          logerr2("[cdek-map] fit after reparent failed", caughtError)
        }
      }
      requestAnimationFrame(() => requestAnimationFrame(fit))
      setTimeout(fit, 300)
    },
    [getMapNode],
  )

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
  const [nearest, setNearest] = useState<NearestPvz[]>([])
  const [pickedAddress, setPickedAddress] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  // Список ближайших ПВЗ, посчитанный от центра карты при развороте (а не от найденного
  // адреса). Такой список нужен только на весь экран и убирается при сворачивании.
  const autoNearestRef = useRef(false)

  const toast = useFadeToast()
  const { isExpanded, expand, collapse } = useMapExpand({
    mapRef,
    ready,
    disabled: Boolean(error),
  })

  // Метки создаются один раз при инициализации карты, поэтому обработчик клика
  // читает актуальный selectPvz через ref, а не через устаревшее замыкание.
  const selectPvzRef = useRef(selectPvz)
  selectPvzRef.current = selectPvz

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
        const container = getMapNode()
        if (cancelled || !container) return

        ymapsRef.current = ymaps

        const map = new ymaps.Map(container, {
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
                { hintContent: pvzAddress(pvz) },
                { preset: "islands#redDeliveryIcon" },
              )
              // Клик по метке сразу выбирает пункт — без промежуточного ����одтверждения.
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

    autoNearestRef.current = false
    setNearest(findNearestPvz(point, pvzList))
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
    autoNearestRef.current = false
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
      Math.max(DEFAULT_ZOOM, PVZ_ZOOM),
    )
    onSelectPvz?.({
      code: pvz.code,
      name: pvz.name,
      address: pvzAddress(pvz),
      workTime: pvz.work_time,
    })

    // Список ближайших пунктов — одноразовая подсказка: после выбора он больше не нужен,
    // карта уже отцентрирована на выбранном ПВЗ.
    setNearest([])
    autoNearestRef.current = false
    toast.show()
  }

  /** Разворот: в режиме ПВЗ сразу подсказываем ближайшие пункты от центра карты. */
  function handleExpand() {
    if (mode === "pvz" && nearest.length === 0) {
      try {
        const center = mapRef.current?.getCenter()
        if (center) {
          const items = findNearestPvz(center, pvzListRef.current)
          if (items.length > 0) {
            setNearest(items)
            autoNearestRef.current = true
          }
        }
      } catch (caughtError: unknown) {
        logerr2("[cdek-map] getCenter failed", caughtError)
      }
    }
    expand()
  }

  function handleCollapse() {
    // Автоподсказка живёт только в развёрнутом режиме.
    if (autoNearestRef.current) {
      setNearest([])
      autoNearestRef.current = false
    }
    collapse()
  }

  const nearestTitle = autoNearestRef.current
    ? "Ближайшие пункты выдачи"
    : "Ближайшие пункты к адресу"

  /** Панель карты: строка поиска + сама карта с оверлеями. */
  function renderPanel(variant: "inline" | "fullscreen") {
    const isFullscreen = variant === "fullscreen"

    return (
      <>
        {!error && (
          <MapSearch
            inputId={`cdek-map-search-${mode}-${variant}`}
            value={search}
            busy={searching || picking}
            suggestions={suggestions}
            suggestOpen={suggestOpen}
            error={searchError}
            onChange={handleSearchChange}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => suggestions.length > 0 && setSuggestOpen(true)}
            onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            onPick={focusAddress}
            onReset={resetSearch}
          />
        )}

        <div
          className={cn(
            // Высота задаётся самим контейнером, ширина — всегда 100% родителя.
            // Внутренние размеры карты не участвуют в расчёте, потому что DOM-узел
            // ymaps позиционирован абсолютно (см. ниже).
            "relative w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border",
            isFullscreen ? "min-h-0 flex-1" : !error && "h-[320px] sm:h-[380px]",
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

              {/* absolute: узел карты полностью выведен из потока, поэтому пиксельные
                  размеры, которые ymaps выставляет своим внутренним слоям, не могут
                  растянуть форму после возврата из полноэкранного режима. */}
              <div ref={attachMapNode} className="absolute inset-0 overflow-hidden" />

              {ready && (
                <ExpandToggle
                  expanded={isFullscreen}
                  onToggle={isFullscreen ? handleCollapse : handleExpand}
                />
              )}

              {toast.mounted && <PvzSelectedToast shown={toast.shown} />}

              {ready && mode === "courier" && !pickedAddress && (
                <MapHint>
                  Нажмите на карту, чтобы указать адрес доставки — или найдите его в поиске выше
                </MapHint>
              )}

              {ready && mode === "courier" && pickedAddress && (
                <PickedAddressCard address={pickedAddress} />
              )}

              {ready && mode === "pvz" && pvzList.length === 0 && (
                <MapHint>В выбранном городе пункты выдачи не найдены.</MapHint>
              )}

              {ready && mode === "pvz" && nearest.length > 0 && (
                <NearestPvzList
                  items={nearest}
                  selectedPvzCode={selectedPvzCode}
                  title={nearestTitle}
                  onSelect={selectPvz}
                  onClose={() => {
                    setNearest([])
                    autoNearestRef.current = false
                  }}
                />
              )}
            </>
          )}
        </div>
      </>
    )
  }

  return (
    {/* Ширину держим ограничителями (min-w-0 / max-w-full), без overflow-x-hidden:
        сам DOM-узел карты позиционирован абсолютно и растянуть обёртку не может,
        а клип срезал бы рамки полей поиска и подсказок внутри панели. */}
    <div className={cn("w-full min-w-0 max-w-full", className)}>
      {/* Инлайн-панель всегда остаётся в потоке: пока карта развёрнута, её место
          занимает заглушка той же высоты — форма под ней не «прыгает». */}
      <div className="flex flex-col gap-2">
        {isExpanded ? (
          <>
            <div className="h-11 rounded-md border border-dashed border-border" aria-hidden="true" />
            <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-border px-4 text-center text-sm text-muted-foreground sm:h-[380px]">
              Карта открыта на весь экран
            </div>
          </>
        ) : (
          renderPanel("inline")
        )}
      </div>

      {/* Отдельный вложенный Dialog даёт полноэкранной карте собственный modal-layer.
          Так Radix направляет события и фокус в карту, а не в родительский попап заказа. */}
      <Dialog
        open={isExpanded}
        onOpenChange={(open) => {
          if (!open) collapse()
        }}
      >
        <DialogContent
          showCloseButton={false}
          data-cdek-map-fullscreen="true"
          aria-label={mode === "pvz" ? "Карта пунктов выдачи" : "Карта адреса доставки"}
          className="!inset-0 !top-0 !left-0 z-[100] flex !h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !scale-100 flex-col gap-2 overflow-hidden rounded-none border-0 bg-background p-3 sm:!max-w-none sm:p-4"
        >
          <DialogTitle className="sr-only">
            {mode === "pvz" ? "Карта пунктов выдачи" : "Карта адреса доставки"}
          </DialogTitle>
          {isExpanded && renderPanel("fullscreen")}
        </DialogContent>
      </Dialog>
    </div>
  )
}
