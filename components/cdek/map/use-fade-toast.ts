"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/** Сколько тост висит в полной непрозрачности */
const VISIBLE_MS = 1500
/** Длительность появления/исчезновения (должна совпадать с duration-200 в разметке) */
const FADE_MS = 200

/**
 * Тост с плавным появлением И исчезновением.
 *
 * Два состояния вместо одного: `mounted` держит узел в DOM (иначе на выходе нечего
 * анимировать — элемент просто пропадает), `shown` управляет opacity.
 */
export function useFadeToast() {
  const [mounted, setMounted] = useState(false)
  const [shown, setShown] = useState(false)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frameRef = useRef<number | null>(null)

  const clearAll = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    if (unmountTimerRef.current) clearTimeout(unmountTimerRef.current)
    if (frameRef.current) cancelAnimationFrame(frameRef.current)
  }, [])

  const show = useCallback(() => {
    // Перезапуск таймеров, если тост дёргают несколько раз подряд.
    clearAll()
    setMounted(true)

    // Первый кадр отдаём прозрачному состоянию, иначе transition не сработает.
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = requestAnimationFrame(() => setShown(true))
    })

    hideTimerRef.current = setTimeout(() => {
      setShown(false)
      unmountTimerRef.current = setTimeout(() => setMounted(false), FADE_MS)
    }, VISIBLE_MS)
  }, [clearAll])

  // Таймеры живут вне React — гасим их при размонтировании.
  useEffect(() => clearAll, [clearAll])

  return { mounted, shown, show }
}
