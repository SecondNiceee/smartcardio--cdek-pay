"use client"

import { useEffect } from "react"

/**
 * Надёжный переход по якорю (#how, #contact и т.д.) при заходе на страницу
 * с другой страницы (например с /about → /#how).
 *
 * Проблема: секции на главной анимируются при появлении (translateY/X + opacity)
 * и содержат lazy-изображения. Браузер прокручивает к якорю сразу после парсинга
 * HTML, а затем высота контента выше якоря меняется — и пользователь оказывается
 * не на нужной секции. Здесь мы повторно позиционируемся на якорь, пока страница
 * не «устоялась», и прекращаем это, если пользователь начал скроллить сам.
 */
export function HashScrollAnchor() {
  useEffect(() => {
    const hash = window.location.hash
    if (!hash || hash === "#order") return

    let element: HTMLElement | null = null
    try {
      element = document.querySelector<HTMLElement>(hash)
    } catch {
      return
    }
    if (!element) return

    let cancelled = false
    const cancel = () => {
      cancelled = true
    }

    // Любое действие пользователя отменяет доводку скролла
    window.addEventListener("wheel", cancel, { passive: true, once: true })
    window.addEventListener("touchstart", cancel, { passive: true, once: true })
    window.addEventListener("keydown", cancel, { once: true })

    const scrollToTarget = () => {
      if (cancelled || !element) return
      const top = element.getBoundingClientRect().top + window.scrollY
      if (Math.abs(window.scrollY - top) < 2) return
      window.scrollTo({ top, behavior: "auto" })
    }

    scrollToTarget()

    const timers = [50, 250, 600, 1200, 2000].map((delay) =>
      window.setTimeout(scrollToTarget, delay),
    )
    window.addEventListener("load", scrollToTarget)

    return () => {
      cancelled = true
      timers.forEach((timer) => window.clearTimeout(timer))
      window.removeEventListener("load", scrollToTarget)
      window.removeEventListener("wheel", cancel)
      window.removeEventListener("touchstart", cancel)
      window.removeEventListener("keydown", cancel)
    }
  }, [])

  return null
}
