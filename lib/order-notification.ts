import "server-only"
import { getOrder } from "@/lib/cdek"
import { sendOrderConfirmationEmail } from "@/lib/order-email"
import { log, logerr, logerr2 } from "lib/utils"

/**
 * СДЭК регистрирует заказ асинхронно: POST /v2/orders сразу возвращает только uuid,
 * а номер накладной (cdek_number) появляется позже в GET /v2/orders/{uuid}.
 * Поэтому опрашиваем с нарастающими паузами — суммарно около 10 минут.
 */
const RETRY_DELAYS_MS = [2_000, 3_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000, 180_000, 180_000]

/** uuid заказов, по которым письмо уже ушло или ожидание уже запущено (защита от дублей в рамках процесса). */
const inFlight = new Set<string>()

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Ждёт, пока СДЭК присвоит заказу номер, и отправляет покупателю письмо.
 * Вызывается в фоне через after() — ответ клиенту не задерживается,
 * закрытие браузера на работу не влияет.
 */
export async function notifyCustomerWhenCdekNumberReady(params: {
  uuid: string
  email?: string
  name?: string
}): Promise<void> {
  const { uuid } = params
  log(`[order-notify] старт фонового ожидания номера: uuid=${uuid}, email=${params.email ?? "—"}, name=${params.name ?? "—"}`)

  if (!params.email) {
    log(`[order-notify] у заказа ${uuid} нет email получателя — письмо не отправляем`)
    return
  }
  if (inFlight.has(uuid)) {
    log(`[order-notify] ожидание номера для ${uuid} уже запущено — пропускаем`)
    return
  }
  inFlight.add(uuid)

  for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt++) {
    await sleep(RETRY_DELAYS_MS[attempt])

    try {
      const order = await getOrder(uuid)
      const cdekNumber = order.entity?.cdek_number

      const errors = order.requests?.flatMap((r) => r.errors ?? []) ?? []
      const invalid = order.requests?.some((r) => r.state === "INVALID")
      log(
        `[order-notify] попытка ${attempt + 1}/${RETRY_DELAYS_MS.length} для ${uuid}: ` +
          `cdek_number=${cdekNumber ?? "—"}, states=${order.requests?.map((r) => r.state).join(",") ?? "—"}`,
      )
      if (invalid) {
        logerr(`[order-notify] СДЭК отклонил заказ ${uuid}: ${errors.map((e) => e.message).join("; ")}`)
        return
      }

      if (cdekNumber) {
        log(`[order-notify] заказ ${uuid} получил номер СДЭК ${cdekNumber} (попытка ${attempt + 1})`)
        await sendOrderConfirmationEmail({
          to: params.email,
          name: params.name ?? order.entity?.recipient?.name,
          cdekNumber,
        })
        return
      }
    } catch (err) {
      logerr2(`[order-notify] ошибка при проверке заказа ${uuid} (попытка ${attempt + 1}):`, err)
    }
  }

  // Номер так и не появился — разрешаем повторный запуск и оставляем след в логах для ручной обработки
  inFlight.delete(uuid)
  logerr(`[order-notify] СДЭК не присвоил номер заказу ${uuid} за отведённое время — письмо НЕ отправлено`)
}
