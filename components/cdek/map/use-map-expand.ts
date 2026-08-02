"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { logerr2 } from "@/lib/utils"
import type { YandexMap } from "./types"

/**
 * Разворот карты на весь экран.
 *
 * Основная сложность — не «дёрнуть» страницу. Когда панель карты становится
 * `position: fixed`, она выпадает из потока, документ становится ниже на свою высоту,
 * и браузер подтягивает скролл — визуально это выглядит как резкий прыжок вниз.
 * Поэтому перед разворотом мы измеряем высоту панели и оставляем на её месте
 * распорку той же высоты: высота документа не меняется, скролл остаётся на месте.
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
      // Запоминаем текущую высоту панели до того, как она уйдёт из потока.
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

  // На весь экран — значит фон не скроллим, а Escape закрывает.
  useEffect(() => {
    if (!isExpanded) return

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
  }, [isExpanded])

  return { panelRef, isExpanded, reservedHeight, toggle, collapse }
}
