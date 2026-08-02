"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { logerr2 } from "@/lib/utils"
import type { YandexMap } from "./types"

/**
 * Разворот карты на весь экран.
 *
 * Почему через портал, а не просто `position: fixed`: карта открывается внутри
 * диалога заказа, а у `DialogContent` есть `translate-x/y-[-50%]`. Любой transform
 * создаёт containing block, поэтому `fixed inset-0` внутри диалога отсчитывается
 * от самого диалога, а не от окна — карта «уезжала» вверх и не занимала экран.
 * Портал в `document.body` выносит оверлей из-под transform, и `inset-0` снова
 * означает именно вьюпорт.
 *
 * Второй момент — стабильность layout. Пока содержимое панели живёт в портале,
 * её место в потоке остаётся занятым распоркой той же высоты, поэтому диалог
 * не «схлопывается» и скролл не прыгает.
 */
export function useMapExpand({
  mapRef,
  ready,
  disabled,
}: {
  mapRef: React.RefObject<YandexMap | null>
  /** Карта инициализирована — до этого пересчитывать вьюпорт нечему */
  ready: boolean
  /** Разворот запрещён (например, карта упала в ошибку) */
  disabled?: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [reservedHeight, setReservedHeight] = useState<number | null>(null)

  const isExpanded = expanded && !disabled

  const toggle = useCallback(() => {
    setExpanded((previous) => {
      if (previous) return false
      // Запоминаем текущую высоту панели до того, как её содержимое уйдёт в портал.
      const height = panelRef.current?.getBoundingClientRect().height ?? null
      setReservedHeight(height)
      return true
    })
  }, [])

  const collapse = useCallback(() => setExpanded(false), [])

  // Размер контейнера изменился — карта обязана пересчитать геометрию,
  // иначе перетаскивание и клики попадают «мимо».
  useEffect(() => {
    if (!ready) return
    const frame = requestAnimationFrame(() => {
      try {
        mapRef.current?.container.fitToViewport()
      } catch (error) {
        logerr2("[cdek-map] fitToViewport failed", error)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [isExpanded, ready, mapRef])

  // Escape должен свернуть карту, а не закрыть весь диалог заказа. Слушаем в фазе
  // захвата и гасим событие до того, как его увидит Radix.
  useEffect(() => {
    if (!isExpanded) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      setExpanded(false)
    }

    document.addEventListener("keydown", handleKeyDown, true)
    return () => document.removeEventListener("keydown", handleKeyDown, true)
  }, [isExpanded])

  return { panelRef, isExpanded, reservedHeight, toggle, collapse }
}
