import { logger } from "@/lib/logger"
import "server-only"
export interface ValidatedPromocode {
  id: string
  code: string
  discountPercent: number
}

/**
 * Проверяет промокод на сервере через Partner API (findByCode).
 * Возвращает авторитетные id + discountPercent, либо null, если промокод
 * не найден/невалиден. НЕ доверяет данным, присланным клиентом.
 */
export async function findPromocodeByCode(code: string): Promise<ValidatedPromocode | null> {
  const partnerApi = process.env.PARTNER_API
  const apiKey = process.env.X_API_KEY

  const normalized = code.trim().toUpperCase()
  if (!normalized) return null

  if (!partnerApi || !apiKey) {
    logger.error("[partner] PARTNER_API или X_API_KEY не заданы — промокод не проверен")
    return null
  }

  try {
    const url = `${partnerApi}/promocodes/findByCode?code=${encodeURIComponent(normalized)}`
    logger.log("[partner] GET " + url)
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      cache: "no-store",
    })
    if (!res.ok) {
      logger.warn("[partner] findByCode вернул статус " + res.status)
      return null
    }
    const data = (await res.json()) as Partial<ValidatedPromocode>
    if (!data || !data.id) {
      logger.log("[partner] промокод " + normalized + " не найден")
      return null
    }
    const discountPercent = Number(data.discountPercent) || 0
    logger.log("[partner] промокод " + normalized + " валиден: скидка " + discountPercent + "%, id " + data.id)
    return { id: data.id, code: data.code ?? normalized, discountPercent }
  } catch (err) {
    logger.error("[partner] findPromocodeByCode failed:", err)
    return null
  }
}

/**
 * Регистрирует продажу по промокоду через Partner API.
 * Это единый серверный эквивалент increaseSales/incrementSales для обычных
 * заказов и заказов, оплаченных через CDEK Pay.
 *
 * Возвращает true при успехе. Не бросает исключение — ошибка Partner API
 * не должна ломать создание уже оплаченного заказа доставки.
 */
export async function incrementSales(promocodeId: string): Promise<boolean> {
  const partnerApi = process.env.PARTNER_API
  const apiKey = process.env.X_API_KEY

  if (!partnerApi || !apiKey) {
    logger.error("[partner] PARTNER_API или X_API_KEY не заданы — промокод не отмечен")
    return false
  }

  try {
    const url = `${partnerApi}/sales/create?promocodeId=${encodeURIComponent(promocodeId)}`
    logger.log("[partner] POST " + url)
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      cache: "no-store",
    })
    if (!res.ok) {
      logger.warn("[partner] sales/create вернул статус " + res.status)
      return false
    }
    logger.log("[partner] промокод " + promocodeId + " отмечен использованным")
    return true
  } catch (err) {
    logger.error("[partner] incrementSales failed:", err)
    return false
  }
}
