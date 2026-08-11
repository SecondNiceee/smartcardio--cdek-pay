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

export type PaymentMethod = "cod" | "online"

export interface ComputedAmounts {
  /** Базовая цена товара до скидки (прибор + чехол) */
  base: number
  /** Применённая скидка в процентах (после серверной валидации промокода) */
  discountPercent: number
  /** Цена товара со скидкой (без сервисного сбора) */
  itemPrice: number
  /**
   * Сервисный сбор за оплату при получении — комиссия СДЭК, переложенная
   * на покупателя. При онлайн-оплате всегда 0 (её платит продавец).
   */
  serviceFee: number
  /** Сумма, которую покупатель платит за товар: itemPrice + serviceFee */
  itemPayment: number
  /** Сумма, уходящая продавцу (itemPayment за вычетом комиссии СДЭК) */
  sellerAmount: number
  /** Стоимость доставки */
  deliveryCost: number
  /** Итоговая сумма платежа (товар + сервисный сбор + доставка) */
  total: number
}

/**
 * Считает сервисный сбор за оплату при получении.
 *
 * Комиссия СДЭК удерживается с суммы, СОБРАННОЙ с покупателя, поэтому наценка
 * считается методом gross-up: itemPrice / (1 - COMMISSION), а не itemPrice * 1.06.
 * Иначе продавцу приходило бы меньше цены товара (на 15 900 ₽ — минус ~57 ₽).
 *
 * При онлайн-оплате сбор равен 0 — комиссию платит продавец.
 */
export function computeServiceFee(itemPrice: number, paymentMethod: PaymentMethod): number {
  if (paymentMethod !== "cod") return 0
  const grossedUp = Math.round(itemPrice / (1 - COMMISSION))
  return grossedUp - itemPrice
}

/**
 * Считает итоговую сумму заказа на сервере.
 * Скидка применяется ТОЛЬКО к товару (не к доставке) — так же, как в UI.
 */
export function computeOrderAmounts(params: {
  withCase: boolean
  discountPercent: number
  deliveryCost: number
  /** Способ оплаты: при "cod" 6% комиссии добавляются к сумме покупателя */
  paymentMethod: PaymentMethod
}): ComputedAmounts {
  const base = DEVICE_PRICE + (params.withCase ? CASE_PRICE : 0)

  // Санитизируем скидку: только 0..100
  const discountPercent =
    Number.isFinite(params.discountPercent) && params.discountPercent > 0
      ? Math.min(100, params.discountPercent)
      : 0

  const discountAmount = Math.round((base * discountPercent) / 100)
  const itemPrice = base - discountAmount

  // При оплате при получении 6% комиссии СДЭК платит покупатель отдельной строкой
  const serviceFee = computeServiceFee(itemPrice, params.paymentMethod)
  const itemPayment = itemPrice + serviceFee
  const sellerAmount = Math.round(itemPayment * (1 - COMMISSION) * 100) / 100

  // Доставку берём как есть, но не даём уйти в минус
  const deliveryCost = Number.isFinite(params.deliveryCost) && params.deliveryCost > 0
    ? Math.round(params.deliveryCost * 100) / 100
    : 0

  const total = Math.round((itemPayment + deliveryCost) * 100) / 100

  return {
    base,
    discountPercent,
    itemPrice,
    serviceFee,
    itemPayment,
    sellerAmount,
    deliveryCost,
    total,
  }
}
