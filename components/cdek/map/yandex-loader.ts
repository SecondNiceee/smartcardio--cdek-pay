import type { YandexMapsApi } from "./types"

export const YANDEX_API_KEY = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY

const YANDEX_SCRIPT_ID = "yandex-maps-api"

/**
 * Один общий промис на страницу: карта монтируется/размонтируется при переключении
 * "ПВЗ" ↔ "Курьером", и скрипт не должен загружаться повторно.
 */
/*
 * ПДн, не закрыто: скрипт грузится в браузере покупателя, поэтому ООО «ЯНДЕКС»
 * получает его IP, User-Agent и свои cookie. Карта монтируется вместе с шагом
 * выбора ПВЗ, то есть передача происходит раньше, чем человек дойдёт до галочки
 * согласия ниже в форме. Основание подтягивается через п. 5 ч. 1 ст. 6 152-ФЗ
 * (выбор ПВЗ — часть оформления договора), но чище грузить карту по клику:
 * плашка «Показать карту пунктов выдачи» + предупреждение о сервисах Яндекса.
 */
let yandexMapsPromise: Promise<YandexMapsApi> | null = null

export function loadYandexMaps(): Promise<YandexMapsApi> {
  if (window.ymaps) {
    return new Promise((resolve) => window.ymaps?.ready(() => resolve(window.ymaps!)))
  }

  if (yandexMapsPromise) return yandexMapsPromise

  yandexMapsPromise = new Promise<YandexMapsApi>((resolve, reject) => {
    const existingScript = document.getElementById(YANDEX_SCRIPT_ID) as HTMLScriptElement | null
    const script = existingScript ?? document.createElement("script")

    const handleLoad = () => {
      if (!window.ymaps) {
        reject(new Error("Yandex Maps API is unavailable"))
        return
      }
      window.ymaps.ready(() => resolve(window.ymaps!))
    }

    script.addEventListener("load", handleLoad, { once: true })
    script.addEventListener("error", () => reject(new Error("Failed to load Yandex Maps API")), {
      once: true,
    })

    if (!existingScript) {
      script.id = YANDEX_SCRIPT_ID
      script.async = true
      script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(YANDEX_API_KEY ?? "")}&lang=ru_RU`
      document.head.appendChild(script)
    }
  }).catch((error) => {
    // Неудачную загрузку не кэшируем, чтобы можно было повторить попытку.
    yandexMapsPromise = null
    throw error
  })

  return yandexMapsPromise!
}
