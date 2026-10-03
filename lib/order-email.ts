import "server-only"
import { createMailTransport, getFromHeader } from "@/lib/mailer"
import { log } from "lib/utils"

const SUPPORT_EMAIL = "support@smartcardio.ru"

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function getTrackingUrl(cdekNumber: string): string {
  return `https://www.cdek.ru/ru/tracking/?order_id=${encodeURIComponent(cdekNumber)}`
}

/** Письмо покупателю «Спасибо за заказ» с номером СДЭК и ссылкой на отслеживание. */
export async function sendOrderConfirmationEmail(params: {
  to: string
  name?: string
  cdekNumber: string
}): Promise<void> {
  const { to, cdekNumber } = params
  const name = params.name?.trim()
  const greeting = name ? `Здравствуйте, ${name}!` : "Здравствуйте!"
  const trackingUrl = getTrackingUrl(cdekNumber)

  const text = [
    greeting,
    "",
    "Спасибо за заказ СмартКардио.",
    `Ваш заказ №${cdekNumber} будет передан в службу доставки СДЭК в течение 3-х рабочих дней.`,
    "",
    "Отследить доставку можно по ссылке:",
    trackingUrl,
    "",
    "Официальный контакт для вопросов по заказу, доставке, комплектации и гарантии:",
    SUPPORT_EMAIL,
    "",
    "С уважением,",
    "Команда СмартКардио",
  ].join("\n")

  const html = `
    <p>${escapeHtml(greeting)}</p>
    <p>Спасибо за заказ СмартКардио.</p>
    <p>Ваш заказ №<b>${escapeHtml(cdekNumber)}</b> будет передан в службу доставки СДЭК в течение 3-х рабочих дней.</p>
    <p>Отследить доставку можно по ссылке:<br/><a href="${trackingUrl}">${trackingUrl}</a></p>
    <p>Официальный контакт для вопросов по заказу, доставке, комплектации и гарантии:<br/>
      <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>
    <p>С уважением,<br/>Команда СмартКардио</p>
  `

  const info = await createMailTransport().sendMail({
    from: getFromHeader("СмартКардио"),
    to,
    replyTo: SUPPORT_EMAIL,
    subject: `Ваш заказ СмартКардио №${cdekNumber}`,
    text,
    html,
  })

  log(`[order-email] письмо отправлено на ${to} (СДЭК №${cdekNumber}): ${info.messageId}`)
}
