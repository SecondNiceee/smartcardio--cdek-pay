import "server-only"

/**
 * Авторитетные цены — единственный источник правды для суммы платежа.
 * Клиент НЕ может влиять на эти значения: сервер всегда пересчитывает
 * итоговую сумму сам, игнорируя то, что прислал браузер.
 *
 * Значения должны совпадать с константами в UI (components/cdek/step-single.tsx),
 * иначе пользователь увидит одну цену, а заплатит другую.
 */
export const DEVICE_PRICE = 15600 // цена прибора
export const CASE_PRICE = 300 // доплата за чехол
export const COMMISSION = 0.06 // комиссия СДЭК (6%)

export interface ComputedAmounts {
  /** Базовая цена товара до скидки (прибор + чехол) */
  base: number
  /** Применённая скидка в процентах (после серверной валидации промокода) */
  discountPercent: number
  /** Цена товара со скидкой — то, что реально платит покупатель за товар */
  itemPrice: number
  /** Цена товара за вычетом комиссии СДЭК (сумма, уходящая продавцу) */
  sellerAmount: number
  /** Стоимость доставки */
  deliveryCost: number
  /** Итоговая сумма платежа (товар + доставка) */
  total: number
}

/**
 * Считает итоговую сумму заказа на сервере.
 * Скидка применяется ТОЛЬКО к товару (не к доставке) — так же, как в UI.
 */
export function computeOrderAmounts(params: {
  withCase: boolean
  discountPercent: number
  deliveryCost: number
}): ComputedAmounts {
  const base = DEVICE_PRICE + (params.withCase ? CASE_PRICE : 0)

  // Санитизируем скидку: только 0..100
  const discountPercent =
    Number.isFinite(params.discountPercent) && params.discountPercent > 0
      ? Math.min(100, params.discountPercent)
      : 0

  const discountAmount = Math.round((base * discountPercent) / 100)
  const itemPrice = base - discountAmount
  const sellerAmount = Math.round(itemPrice * (1 - COMMISSION) * 100) / 100

  // Доставку берём как есть, но не даём уйти в минус
  const deliveryCost = Number.isFinite(params.deliveryCost) && params.deliveryCost > 0
    ? Math.round(params.deliveryCost * 100) / 100
    : 0

  const total = Math.round((itemPrice + deliveryCost) * 100) / 100

  return { base, discountPercent, itemPrice, sellerAmount, deliveryCost, total }
}
