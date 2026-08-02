"use client"

import { CheckCircle2, Maximize2, MapPin, Minimize2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatDistance, pvzAddress } from "./geo"
import type { NearestPvz } from "./types"

/** Кнопка «на весь экран» / «свернуть» в правом верхнем углу карты. */
export function ExpandToggle({
  expanded,
  onToggle,
}: {
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background/95 text-foreground shadow-md transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {expanded ? (
        <Minimize2 className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
      )}
      <span className="sr-only">
        {expanded ? "Свернуть карту" : "Развернуть карту на весь экран"}
      </span>
    </button>
  )
}

/** Зелёное подтверждение выбора ПВЗ. Плавно появляется и плавно исчезает. */
export function PvzSelectedToast({ shown }: { shown: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none absolute left-1/2 top-3 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-lg transition-[opacity,scale] duration-200 ease-out",
        shown ? "scale-100 opacity-100" : "scale-95 opacity-0",
      )}
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      ПВЗ установлен
    </div>
  )
}

/** Подсказка поверх карты (правый отступ оставляет место под кнопку разворота). */
export function MapHint({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute left-3 right-14 top-3 rounded-lg border border-border bg-background/95 px-3 py-2 text-center text-xs text-muted-foreground shadow-sm">
      {children}
    </div>
  )
}

/** Карточка выбранного адреса доставки курьером. */
export function PickedAddressCard({ address }: { address: string }) {
  return (
    <div className="absolute inset-x-3 bottom-3 z-20 flex items-start gap-2 rounded-xl border border-primary/30 bg-background p-3 shadow-lg sm:inset-x-auto sm:left-3 sm:max-w-sm">
      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Адрес доставки
        </p>
        <p className="mt-0.5 text-sm text-foreground">{address}</p>
      </div>
    </div>
  )
}

/** Список ближайших к найденному адресу пунктов выдачи. */
export function NearestPvzList({
  items,
  selectedPvzCode,
  title = "Ближайшие пункты к адресу",
  onSelect,
  onClose,
}: {
  items: NearestPvz[]
  selectedPvzCode?: string | null
  title?: string
  onSelect: (pvz: NearestPvz["pvz"]) => void
  onClose: () => void
}) {
  return (
    <div className="absolute inset-x-3 bottom-3 z-20 flex max-h-[45%] flex-col gap-2 overflow-y-auto rounded-xl border border-border bg-background p-3 shadow-lg sm:inset-x-auto sm:left-3 sm:w-80 sm:max-w-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 -mt-1 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Скрыть список ближайших пунктов</span>
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        {items.map(({ pvz, km }) => {
          const isSelected = selectedPvzCode === pvz.code
          return (
            <li key={pvz.code}>
              <button
                type="button"
                onClick={() => onSelect(pvz)}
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
                  <span className="text-foreground">{pvzAddress(pvz)}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDistance(km)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
