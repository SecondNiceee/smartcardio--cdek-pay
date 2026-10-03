import "server-only"
import nodemailer from "nodemailer"

/**
 * Общий SMTP-транспорт. Настройки те же, что и в /api/question:
 * SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_FROM_NAME.
 */
export function createMailTransport() {
  const host = process.env.SMTP_HOST
  if (!host) throw new Error("SMTP_HOST не задан")

  const port = Number(process.env.SMTP_PORT ?? 25)
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS

  // SMTP_SECURE: "true" = всегда SSL (порт 465), "false" или не задано при порте != 465 = без SSL/TLS
  const secure =
    process.env.SMTP_SECURE === "true" ? true
    : process.env.SMTP_SECURE === "false" ? false
    : port === 465

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined,
    // Если соединение не зашифровано — полностью запрещаем STARTTLS-апгрейд
    ignoreTLS: !secure,
    requireTLS: false,
  })
}

export function getFromHeader(defaultName: string): string {
  const from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "noreply@smartcardio.ru"
  const fromName = process.env.SMTP_FROM_NAME ?? defaultName
  return `"${fromName}" <${from}>`
}
