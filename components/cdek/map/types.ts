/**
 * Типы карты ПВЗ. Вынесены отдельно, чтобы presentational-компоненты
 * (`map-search`, `nearest-pvz-list` и т.д.) не тянули за собой логику карты.
 */

/** Пункт выдачи в том виде, в котором его отдаёт CDEK и рисует карта. */
export interface MapPvz {
  code: string
  name: string
  location: {
    address: string
    address_full?: string
    latitude: number
    longitude: number
  }
  work_time: string
}

/** Подсказка геокодера для строки поиска. */
export interface AddressSuggestion {
  title: string
  subtitle: string
  precision: string
  latitude: number
  longitude: number
}

/** Ближайший к найденному адресу ПВЗ с посчитанным расстоянием. */
export interface NearestPvz {
  pvz: MapPvz
  km: number
}

export type MapMode = "pvz" | "courier"

/* ── Минимальные типы JS API Яндекс.Карт (нужные нам методы) ───────────────── */

export interface YandexEvent {
  get(name: string): unknown
}

export interface YandexMap {
  geoObjects: { add(object: unknown): void; remove(object: unknown): void }
  events: { add(event: string, handler: (event: YandexEvent) => void): void }
  setCenter(center: [number, number], zoom?: number): void
  getCenter(): [number, number]
  /**
   * `fitToViewport` пересчитывает размеры и смещение контейнера. Без вызова после
   * изменения размера карта продолжает считать, что она прежнего размера и в прежней
   * точке экрана — из-за этого ломается перетаскивание мышью.
   */
  container: { fitToViewport(): void }
  destroy(): void
}

export interface YandexPlacemark {
  events: { add(event: string, handler: (event: YandexEvent) => void): void }
  geometry: { getCoordinates(): [number, number] }
}

export interface YandexClusterer {
  add(objects: YandexPlacemark[]): void
}

export interface YandexMapsApi {
  ready(callback: () => void): void
  Map: new (
    element: HTMLElement,
    state: { center: [number, number]; zoom: number; controls: string[] },
  ) => YandexMap
  Placemark: new (
    coordinates: [number, number],
    properties: Record<string, string>,
    options: Record<string, unknown>,
  ) => YandexPlacemark
  Clusterer: new (options: Record<string, boolean | number | string>) => YandexClusterer
}

declare global {
  interface Window {
    ymaps?: YandexMapsApi
  }
}
