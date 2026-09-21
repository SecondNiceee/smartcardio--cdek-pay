"use client"

/**
 * Состояние согласия на аналитические cookie.
 *
 * Хранится в localStorage и раздаётся через событие: баннер и загрузчик
 * счётчиков живут в разных местах дерева, но обязаны видеть одно и то же
 * значение. Пока выбор не сделан, состояние — `unknown`, и никакая аналитика
 * не загружается: молчание согласием не является (ч. 1 ст. 9 152-ФЗ).
 */
export type CookieConsent = "granted" | "denied" | "unknown"

const STORAGE_KEY = "sc_cookieConsent"
const EVENT = "sc:cookie-consent"

/**
 * Ключ старого баннера: он ставился при закрытии крестиком, без реального
 * выбора, поэтому согласием считаться не может. Значение игнорируется — у
 * пользователя просто ещё раз спросят.
 */
const LEGACY_KEY = "sc_cookieAccepted"

export function readCookieConsent(): CookieConsent {
  if (typeof window === "undefined") return "unknown"
  try {
    localStorage.removeItem(LEGACY_KEY)
    const value = localStorage.getItem(STORAGE_KEY)
    return value === "granted" || value === "denied" ? value : "unknown"
  } catch {
    return "unknown"
  }
}

export function writeCookieConsent(value: CookieConsent): void {
  try {
    if (value === "unknown") localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // приватный режим браузера — согласие просто не запомнится
  }
  window.dispatchEvent(new CustomEvent<CookieConsent>(EVENT, { detail: value }))
}

export function subscribeCookieConsent(listener: (value: CookieConsent) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<CookieConsent>).detail)
  window.addEventListener(EVENT, handler)
  return () => window.removeEventListener(EVENT, handler)
}
