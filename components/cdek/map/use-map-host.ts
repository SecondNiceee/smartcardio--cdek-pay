"use client"

import { useCallback, useRef } from "react"

/**
 * Постоянный DOM-узел под карту.
 *
 * При разворачивании содержимое панели переезжает в портал, а React при таком
 * переезде уничтожает старые узлы и создаёт новые. Если бы ymaps была
 * инициализирована прямо в React-узле, после переезда карта осталась бы
 * привязанной к удалённому элементу и превратилась бы в пустой блок.
 *
 * Поэтому узел карты создаётся вручную один раз и живёт вне React. React рендерит
 * только «слот», а мы переносим в него один и тот же узел — вместе со всем
 * внутренним DOM карты. Инстанс ymaps при этом не пересоздаётся.
 */
export function useMapHost() {
  const hostRef = useRef<HTMLDivElement | null>(null)

  /** Узел карты: создаём лениво, на клиенте */
  const getHost = useCallback(() => {
    if (typeof document === "undefined") return null
    if (!hostRef.current) {
      const host = document.createElement("div")
      host.style.width = "100%"
      host.style.height = "100%"
      hostRef.current = host
    }
    return hostRef.current
  }, [])

  /** Ref для React-слота: при каждом переезде переносим узел карты внутрь нового слота */
  const slotRef = useCallback(
    (slot: HTMLDivElement | null) => {
      if (!slot) return
      const host = getHost()
      if (host && host.parentNode !== slot) slot.appendChild(host)
    },
    [getHost],
  )

  return { getHost, slotRef, hostRef }
}
