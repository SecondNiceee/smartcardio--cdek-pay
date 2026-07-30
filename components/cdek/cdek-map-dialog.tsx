"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, MapPin } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { CDEK_CITY_CODE } from "@/lib/cdek-config"
import type { PvzLocation } from "./types"
import { logerr2 } from "lib/utils"

// id контейнера, в который виджет СДЭК монтирует Яндекс-карту
const ROOT_ID = "cdek-map-widget-root"

// Ключ JavaScript API Яндекс.Карт (обязателен для виджета)
const YANDEX_API_KEY = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY

// Минимальная форма офиса, которую отдаёт виджет в onChoose
interface WidgetOffice {
  code: string
  name: string
  address: string
  work_time?: string
}

export function CdekMapDialog({
  open,
  onOpenChange,
  city,
  onSelect,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Название города покупателя — карта центрируется на нём */
  city: string
  /** Колбэк выбора ПВЗ на карте */
  onSelect: (pvz: PvzLocation) => void
}) {
  const widgetRef = useRef<{ destroy: () => void } | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Держим свежие колбэки в ref-ах, чтобы эффект не пересоздавал виджет
  const onSelectRef = useRef(onSelect)
  const onOpenChangeRef = useRef(onOpenChange)
  onSelectRef.current = onSelect
  onOpenChangeRef.current = onOpenChange

  useEffect(() => {
    if (!open) return

    if (!YANDEX_API_KEY) {
      setError(
        "Не задан ключ Яндекс.Карт (NEXT_PUBLIC_YANDEX_MAPS_API_KEY). Добавьте его в настройках проекта.",
      )
      return
    }

    let cancelled = false
    setReady(false)
    setError(null)

    // Виджет — только на клиенте, поэтому импортируем динамически
    import("@cdek-it/widget")
      .then((mod) => {
        if (cancelled) return
        // Конструктор виджета: часть полей имеет дефолты в схеме, поэтому
        // передаём облегчённый конфиг и приводим тип конструктора.
        const Widget = mod.default as unknown as new (config: Record<string, unknown>) => {
          destroy: () => void
        }
        // Ждём, пока DialogContent смонтирует контейнер в DOM
        requestAnimationFrame(() => {
          if (cancelled || !document.getElementById(ROOT_ID)) return
          try {
            widgetRef.current = new Widget({
              root: ROOT_ID,
              apiKey: YANDEX_API_KEY,
              servicePath: "/api/cdek/widget",
              from: { code: CDEK_CITY_CODE },
              defaultLocation: city || "Москва",
              // Оставляем только доставку до пункта выдачи (ПВЗ/постамат)
              hideDeliveryOptions: { office: false, door: true },
              canChoose: true,
              popup: false,
              onReady: () => {
                if (!cancelled) setReady(true)
              },
              onChoose: (_type: unknown, _tariff: unknown, office: unknown) => {
                const o = office as WidgetOffice
                if (!o?.code) return
                onSelectRef.current({
                  code: o.code,
                  name: o.name,
                  address: o.address,
                  workTime: o.work_time ?? "",
                })
                onOpenChangeRef.current(false)
              },
            })
          } catch (err) {
            logerr2("[cdek-map] init failed", err)
            if (!cancelled) setError("Не удалось загрузить карту. Попробуйте ещё раз.")
          }
        })
      })
      .catch((err) => {
        logerr2("[cdek-map] import failed", err)
        if (!cancelled) setError("Не удалось загрузить карту. Попробуйте ещё раз.")
      })

    return () => {
      cancelled = true
      try {
        widgetRef.current?.destroy()
      } catch {
        /* noop */
      }
      widgetRef.current = null
    }
  }, [open, city])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-3 overflow-hidden p-4 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <MapPin className="h-5 w-5 text-primary" />
            Выберите пункт выдачи на карте
          </DialogTitle>
          <DialogDescription className="sr-only">
            Карта пунктов выдачи СДЭК
          </DialogDescription>
        </DialogHeader>

        <div className="relative w-full overflow-hidden rounded-xl border border-border">
          {error ? (
            <div className="flex h-[60vh] items-center justify-center p-6 text-center text-sm text-destructive">
              {error}
            </div>
          ) : (
            <>
              {!ready && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              )}
              {/* Контейнер, в который виджет СДЭК рендерит карту */}
              <div id={ROOT_ID} className="h-[60vh] w-full" />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
