"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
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

interface YandexMap {
  geoObjects: { add(object: unknown): void }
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
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activePvz, setActivePvz] = useState<MapPvz | null>(null)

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

    Promise.all([loadYandexMaps(), getCityCenter(city)])
      .then(([ymaps, center]) => {
        if (cancelled || !containerRef.current) return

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
      mapRef.current?.destroy()
      mapRef.current = null
    }
  }, [open, city, pvzList])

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
                  <Button type="button" onClick={selectActivePvz}>
                    Выбрать этот пункт
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
