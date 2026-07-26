"use client"

import { useEffect } from "react"

/**
 * Надёжный переход по якорю (#how, #contact и т.д.) при заходе на страницу
 * с другой страницы (например с /about → /#how).
 *
 * Проблема: секции на главной анимируются при появлении (translateY/X + opacity)
 * и содержат lazy-изображения. Браузер прокручивает к якорю сразу после парсинга
 * HTML, а затем высота контента выше якоря меняется — и пользователь оказывается
 * не на нужной секции.
 *
 * Решение: позицию считаем через offsetTop (он не зависит от transform анимаций)
 * и «доводим» скролл, пока позиция якоря не перестанет меняться (или пока не
 * истечёт таймаут). Любое действие пользователя отменяет доводку.
 */

function getOffsetTop(element: HTMLElement) {
  let top = 0
  let node: HTMLElement | null = element
  while (node) {
    top += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return top
}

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

    // Отключаем восстановление скролла браузером — оно конфликтует с доводкой
    const previousRestoration = window.history.scrollRestoration
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual"
    }

    let cancelled = false
    let rafId = 0
    const cancel = () => {
      cancelled = true
    }

    // Любое действие пользователя отменяет доводку скролла
    window.addEventListener("wheel", cancel, { passive: true, once: true })
    window.addEventListener("touchstart", cancel, { passive: true, once: true })
    window.addEventListener("keydown", cancel, { once: true })

    const start = performance.now()
    let stableFrames = 0
    let lastTarget = -1

    const tick = () => {
      if (cancelled || !element) return

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      const target = Math.min(Math.max(getOffsetTop(element), 0), Math.max(maxScroll, 0))

      if (Math.abs(window.scrollY - target) > 2) {
        window.scrollTo({ top: target, behavior: "auto" })
        stableFrames = 0
      } else if (Math.abs(target - lastTarget) < 2) {
        stableFrames += 1
      } else {
        stableFrames = 0
      }

      lastTarget = target

      // Останавливаемся, когда позиция стабильна ~20 кадров или прошло 4 секунды
      if (stableFrames > 20 || performance.now() - start > 4000) return

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = previousRestoration
      }
      window.removeEventListener("wheel", cancel)
      window.removeEventListener("touchstart", cancel)
      window.removeEventListener("keydown", cancel)
    }
  }, [])

  return null
}
