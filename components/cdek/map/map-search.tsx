"use client"

import { Loader2, Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { AddressSuggestion } from "./types"

/** Строка поиска адреса с выпадающими подсказками геокодера. */
export function MapSearch({
  inputId,
  value,
  busy,
  suggestions,
  suggestOpen,
  error,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
  onPick,
  onReset,
}: {
  inputId: string
  value: string
  /** Идёт запрос — поиск подсказок или определение адреса точки */
  busy: boolean
  suggestions: AddressSuggestion[]
  suggestOpen: boolean
  error: string | null
  onChange: (value: string) => void
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void
  onFocus: () => void
  onBlur: () => void
  onPick: (suggestion: AddressSuggestion) => void
  onReset: () => void
}) {
  return (
    <div className="relative">
      <label htmlFor={inputId} className="sr-only">
        Поиск адреса на карте
      </label>
      <Search
        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id={inputId}
        autoComplete="off"
        placeholder="Ваш адрес, например: Балтийская, 21"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        className="h-11 pl-9 pr-16"
      />
      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {busy && (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
        )}
        {value.length > 0 && !busy && (
          <button
            type="button"
            onClick={onReset}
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
                // onMouseDown, а не onClick: клик по подсказке не должен проиграть
                // блюру инпута, который закрывает список.
                onMouseDown={() => onPick(item)}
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
      {error && <p className="mt-1 text-xs text-muted-foreground">{error}</p>}
    </div>
  )
}
