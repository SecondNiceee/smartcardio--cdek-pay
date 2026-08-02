"use client"

import { useCallback, useEffect, useState } from "react"
import { logerr2 } from "@/lib/utils"
import type { YandexMap } from "./types"

/**
 * Разворот карты на весь экран.
 *
 * Карта живёт внутри модалки оформления заказа, а у `DialogContent` есть
 * `translate(-50%, -50%)`. Трансформация создаёт новый containing block, поэтому
 * `position: fixed` внутри неё считается не от вьюпорта, а от самой модалки —
 * из-за этого «фуллскрин» раньше раскрывался внутри попапа и оставлял пустоту.
 *
 * Решение: развёрнутая карта рендерится отдельным вложенным диалогом (свой портал
 * в body), а DOM-узел карты переносится между инлайн- и фуллскрин-контейнером
 * вручную — так экземпляр ymaps не пересоздаётся.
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
  const [expanded, setExpanded] = useState(false)

  const isExpanded = expanded && !disabled

  const expand = useCallback(() => setExpanded(true), [])
  const collapse = useCallback(() => setExpanded(false), [])

  // Контейнер сменил размер и родителя — карта обязана пересчитать геометрию,
  // иначе перетаскивание и клики попадают «мимо». Второй вызов — после того,
  // как отыграет анимация появления диалога.
  useEffect(() => {
    if (!ready) return

    const fit = () => {
      try {
        mapRef.current?.container.fitToViewport()
      } catch (error) {
        logerr2("[cdek-map] fitToViewport failed", error)
      }
    }

    const frame = requestAnimationFrame(fit)
    const timer = setTimeout(fit, 260)

    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [isExpanded, ready, mapRef])

  return { isExpanded, expand, collapse }
}
