import "server-only"
import { log, logerr, logwarn, logerr2 } from "lib/utils"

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
    logerr("[partner] PARTNER_API или X_API_KEY не заданы — промокод не проверен")
    return null
  }

  try {
    const url = `${partnerApi}/promocodes/findByCode?code=${encodeURIComponent(normalized)}`
    log("[partner] GET " + url)
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      cache: "no-store",
    })
    if (!res.ok) {
      logwarn("[partner] findByCode вернул статус " + res.status)
      return null
    }
    const data = (await res.json()) as Partial<ValidatedPromocode>
    if (!data || data.id === undefined || data.id === null || data.id === "") {
      log("[partner] промокод " + normalized + " не найден")
      return null
    }
    // Partner API может вернуть id числом — приводим к строке,
    // иначе он теряется на пути в БД (колонка promocode_id TEXT)
    const id = String(data.id)
    const discountPercent = Number(data.discountPercent) || 0
    log(
      "[partner] промокод " + normalized + " валиден: скидка " + discountPercent +
        "%, id " + id + " (raw typeof " + typeof data.id + ")",
    )
    return { id, code: data.code ?? normalized, discountPercent }
  } catch (err) {
    logerr2("[partner] findPromocodeByCode failed:", err)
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
    logerr("[partner] PARTNER_API или X_API_KEY не заданы — промокод не отмечен")
    return false
  }

  try {
    const url = `${partnerApi}/sales/create?promocodeId=${encodeURIComponent(promocodeId)}`
    log("[partner] POST " + url)
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      cache: "no-store",
    })
    if (!res.ok) {
      logwarn("[partner] sales/create вернул статус " + res.status)
      return false
    }
    log("[partner] промокод " + promocodeId + " отмечен использованным")
    return true
  } catch (err) {
    logerr2("[partner] incrementSales failed:", err)
    return false
  }
}
