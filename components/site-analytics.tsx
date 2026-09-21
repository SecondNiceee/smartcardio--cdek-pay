"use client"

import { useEffect, useRef, useState } from "react"
import { readCookieConsent, subscribeCookieConsent } from "@/lib/cookie-consent"

/**
 * Счётчик посещаемости и идентификатор посетителя.
 *
 * Загружаются только после явного согласия: Яндекс.Метрика с вебвизором,
 * идентификатор посетителя и отпечаток браузера позволяют выделить конкретного
 * человека, то есть являются персональными данными. Раньше эти скрипты стояли
 * прямо в разметке и выполнялись до того, как посетитель что-либо выбрал.
 */
export function SiteAnalytics({ metrikaId }: { metrikaId?: number }) {
  const [granted, setGranted] = useState(false)
  const loadedRef = useRef(false)

  useEffect(() => {
    setGranted(readCookieConsent() === "granted")
    return subscribeCookieConsent((value) => setGranted(value === "granted"))
  }, [])

  useEffect(() => {
    // Отозвать согласие после загрузки счётчика можно только перезагрузкой
    // страницы, поэтому повторно ничего не инициализируем.
    if (!granted || loadedRef.current) return
    loadedRef.current = true

    if (Number.isFinite(metrikaId)) {
      loadYandexMetrika(Number(metrikaId))
    }
    void identifyVisitor()
  }, [granted, metrikaId])

  return null
}

/** Очередь вызовов `ym`, которую tag.js разбирает после загрузки. */
type MetrikaFn = ((...args: unknown[]) => void) & { a: unknown[]; l: number }

function loadYandexMetrika(id: number) {
  const src = "https://mc.yandex.ru/metrika/tag.js"
  const w = window as Window & { ym?: MetrikaFn }

  if (!w.ym) {
    const queue: unknown[] = []
    const ym = ((...args: unknown[]) => {
      queue.push(args)
    }) as MetrikaFn
    ym.a = queue
    ym.l = Date.now()
    w.ym = ym
  }

  if (!document.querySelector(`script[src="${src}"]`)) {
    const script = document.createElement("script")
    script.async = true
    script.src = src
    document.head.appendChild(script)
  }

  w.ym(id, "init", {
    webvisor: true,
    clickmap: true,
    referrer: document.referrer,
    url: location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  })
}

/** Идентификатор посетителя и отпечаток браузера для сквозной аналитики. */
async function identifyVisitor() {
  let userId = localStorage.getItem("sc_UserId")
  if (!userId) {
    userId = crypto.randomUUID()
    localStorage.setItem("sc_UserId", userId)
  }

  const body = JSON.stringify({ sc_UserId: userId })
  const headers = { "Content-Type": "application/json" }

  await fetch(`/uid/${userId}`, { method: "POST", headers, body }).catch(() => {})

  // manifest.js лежит в public/ и не проходит через сборщик, поэтому импортировать
  // его из модуля приложения нельзя — подключаем отдельным модульным скриптом.
  // Отпечаток не критичен: заказ и работа сайта от него не зависят.
  const script = document.createElement("script")
  script.type = "module"
  script.textContent = `
    import('/manifest.js')
      .then((m) => m.load())
      .then((agent) => agent.get())
      .then((result) => fetch(${JSON.stringify(`/uid/${userId}/fp/`)} + result.sdf, {
        method: 'POST',
        headers: ${JSON.stringify(headers)},
        body: ${JSON.stringify(body)},
      }))
      .catch(() => {})
  `
  document.body.appendChild(script)
}
