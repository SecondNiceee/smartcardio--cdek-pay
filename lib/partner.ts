import "server-only"
import { log, logerr, logwarn, logerr2 } from "lib/utils"

/**
 * Помечает промокод использованным через Partner API.
 * Возвращает true при успехе. Не бросает исключение — ошибка промокода
 * не должна ломать создание заказа доставки (заказ уже оплачен).
 */
export async function markPromocodeUsed(promocodeId: string): Promise<boolean> {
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
    logerr2("[partner] markPromocodeUsed failed:", err)
    return false
  }
}
