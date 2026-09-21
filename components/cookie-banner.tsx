"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  readCookieConsent,
  subscribeCookieConsent,
  writeCookieConsent,
} from "@/lib/cookie-consent"
import { LEGAL_URLS } from "@/lib/legal"

/**
 * Уведомление о cookie с двумя равнозначными кнопками.
 *
 * Крестика намеренно нет: закрытие баннера — это не выбор, а отказ, и раньше
 * оно засчитывалось как согласие. Отказ здесь такой же полноценный вариант,
 * как согласие, и он реально отключает загрузку счётчиков.
 */
export function CookieBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(readCookieConsent() === "unknown")
    return subscribeCookieConsent((value) => setVisible(value === "unknown"))
  }, [])

  if (!visible) return null

  return (
    <div
      className="fixed inset-x-4 bottom-4 z-[9999] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-80"
      role="dialog"
      aria-label="Уведомление об использовании cookie"
    >
      <div className="overflow-hidden rounded-2xl bg-foreground text-background shadow-2xl">
        <div className="flex flex-col gap-2 px-5 pt-4">
          <p className="text-pretty text-sm font-medium leading-relaxed">
            Мы используем аналитические cookie, чтобы понимать, как посетители пользуются сайтом.
          </p>
          <p className="text-pretty text-xs leading-relaxed text-background/70">
            Без них сайт работает полностью, включая оформление заказа.{" "}
            <Link
              href={`${LEGAL_URLS.privacy}#cookies`}
              className="underline underline-offset-2 hover:text-background"
            >
              Подробнее в политике
            </Link>
            .
          </p>
        </div>

        <div className="mx-5 mt-4 h-px bg-background/10" />

        <div className="grid grid-cols-2 gap-2 px-5 py-3">
          <button
            type="button"
            onClick={() => writeCookieConsent("denied")}
            className="rounded-xl border border-background/30 py-2.5 text-sm font-bold text-background transition-opacity hover:opacity-80 active:scale-[0.98]"
          >
            Отклонить
          </button>
          <button
            type="button"
            onClick={() => writeCookieConsent("granted")}
            className="rounded-xl bg-background py-2.5 text-sm font-bold text-foreground transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            Принять
          </button>
        </div>
      </div>
    </div>
  )
}

/** Ссылка в подвале: позволяет изменить ранее сделанный выбор. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => writeCookieConsent("unknown")} className={className}>
      Настройки cookie
    </button>
  )
}
