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

/**
 * Комиссия сервиса оплаты при получении (наложенный платёж) — 6%.
 * Её платит ПОКУПАТЕЛЬ: сумма прибавляется к заказу отдельной строкой
 * «Сервис оплаты при получении». При оплате на сайте комиссия равна 0.
 */
export const COD_SERVICE_FEE_RATE = 0.06

export type PaymentMethod = "cod" | "online"

/** Комиссия сервиса оплаты при получении от цены товара (со скидкой). */
export function computeCodServiceFee(itemPrice: number, paymentMethod: PaymentMethod): number {
  if (paymentMethod !== "cod") return 0
  return Math.round(itemPrice * COD_SERVICE_FEE_RATE)
}

export interface ComputedAmounts {
  /** Базовая цена товара до скидки (прибор + чехол) */
  base: number
  /** Применённая скидка в процентах (после серверной валидации промокода) */
  discountPercent: number
  /** Цена товара со скидкой — столько получает продавец за товар */
  itemPrice: number
  /** Комиссия сервиса оплаты при получении (0 при оплате на сайте) */
  codServiceFee: number
  /** Сколько покупатель платит за товар: цена со скидкой + комиссия сервиса */
  buyerItemPrice: number
  /**
   * Сумма, уходящая продавцу за товар. Комиссию платит покупатель,
   * поэтому продавец получает полную цену товара.
   */
  sellerAmount: number
  /** Стоимость доставки */
  deliveryCost: number
  /** Итоговая сумма платежа (товар + комиссия сервиса + доставка) */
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

  // Комиссия за наложенный платёж — на покупателе, поэтому продавцу идёт полная цена
  const codServiceFee = computeCodServiceFee(itemPrice, params.paymentMethod)
  const buyerItemPrice = Math.round((itemPrice + codServiceFee) * 100) / 100
  const sellerAmount = itemPrice

  // Доставку берём как есть, но не даём уйти в минус
  const deliveryCost =
    Number.isFinite(params.deliveryCost) && params.deliveryCost > 0
      ? Math.round(params.deliveryCost * 100) / 100
      : 0

  const total = Math.round((buyerItemPrice + deliveryCost) * 100) / 100

  return {
    base,
    discountPercent,
    itemPrice,
    codServiceFee,
    buyerItemPrice,
    sellerAmount,
    deliveryCost,
    total,
  }
}

/**
 * Проставляет авторитетные суммы в payload заказа доставки СДЭК.
 * Мы НЕ доверяем ценам из браузера — переписываем их пересчитанными на сервере.
 *
 * payment.value — сколько СДЭК берёт с покупателя при выдаче (0 при онлайн-оплате),
 * cost — объявленная стоимость товара (сумма, уходящая продавцу).
 */
export function applyAmountsToOrderPayload(
  payload: Record<string, unknown>,
  amounts: ComputedAmounts,
): void {
  payload.sum = amounts.buyerItemPrice
  payload.delivery_recipient_cost = { value: amounts.deliveryCost }

  const packages = payload.packages as Array<Record<string, unknown>> | undefined
  const firstPackage = packages?.[0]
  const items = firstPackage?.items as Array<Record<string, unknown>> | undefined
  const firstItem = items?.[0]
  if (firstItem) {
    firstItem.payment = { value: amounts.buyerItemPrice, vat_sum: 0, vat_rate: 0 }
    firstItem.cost = amounts.sellerAmount
  }
}
