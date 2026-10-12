import "server-only"
import nodemailer from "nodemailer"
import { log, logerr2 } from "lib/utils"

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

  const p = `style="margin:0 0 16px 0;"`
  const html = `
    <p ${p}>${escapeHtml(greeting)}</p>
    <p ${p}>Спасибо за заказ СмартКардио.<br/>
      Ваш заказ №<b>${escapeHtml(cdekNumber)}</b> будет передан в службу доставки СДЭК в течение 3-х рабочих дней.</p>
    <p ${p}>Отследить доставку можно по ссылке:<br/><a href="${trackingUrl}">${trackingUrl}</a></p>
    <p ${p}>Официальный контакт для вопросов по заказу, доставке, комплектации и гарантии:<br/>
      <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>
    <p style="margin:0;">С уважением,<br/>Команда СмартКардио</p>
  `

  const host = process.env.SMTP_HOST
  if (!host) {
    logerr2("[order-email] SMTP_HOST не задан — письмо не отправлено", null)
    throw new Error("SMTP_HOST не задан")
  }

  const port = Number(process.env.SMTP_PORT ?? 25)
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  const from = process.env.SMTP_FROM ?? (user ?? "noreply@smartcardio.ru")
  const fromName = process.env.SMTP_FROM_NAME ?? "СмартКардио"

  // SMTP_SECURE: "true" = всегда SSL (порт 465), "false" или не задано при порте != 465 = без SSL/TLS
  const secure =
    process.env.SMTP_SECURE === "true" ? true
    : process.env.SMTP_SECURE === "false" ? false
    : port === 465

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined,
    // Если соединение не зашифровано — полностью запрещаем STARTTLS-апгрейд
    ignoreTLS: !secure,
    requireTLS: false,
  })

  log(
    `[order-email] отправляю на ${to}: host=${host}, port=${port}, secure=${secure}, ` +
      `auth=${user && pass ? `user=${user}` : "нет"}, from=${from}`,
  )

  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${from}>`,
      to,
      replyTo: SUPPORT_EMAIL,
      subject: `Ваш заказ СмартКардио №${cdekNumber}`,
      text,
      html,
    })
    log(
      `[order-email] письмо отправлено на ${to} (СДЭК №${cdekNumber}): messageId=${info.messageId}, ` +
        `accepted=${JSON.stringify(info.accepted)}, rejected=${JSON.stringify(info.rejected)}, response=${info.response}`,
    )
  } catch (err) {
    logerr2(`[order-email] ошибка SMTP при отправке на ${to}:`, err)
    throw err
  }
}
