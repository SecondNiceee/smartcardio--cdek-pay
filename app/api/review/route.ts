import { NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { log, logerr, logerr2, logwarn } from 'lib/utils'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { name, serial, date, email, text, rating, consent, publishConsent } = body

    // Согласие проверяем и на сервере: галочка в браузере легко обходится,
    // а обработка без согласия — обработка без правового основания (ч. 1 ст. 6 152-ФЗ).
    if (consent !== true || publishConsent !== true) {
      return NextResponse.json(
        { error: "Требуется согласие на обработку персональных данных и на публикацию отзыва" },
        { status: 400 },
      )
    }

    // Время фиксируем на сервере, а не берём из браузера: часы клиента можно
    // перевести или подменить в запросе, и такая метка ничего не доказывает.
    // Доказывать наличие согласия обязан оператор (ч. 3 ст. 9 152-ФЗ).
    const consentAt = new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }) + " МСК"

    const host = process.env.SMTP_HOST
    const port = Number(process.env.SMTP_PORT ?? 25)
    const user = process.env.SMTP_USER
    const pass = process.env.SMTP_PASS
    const to = process.env.REVIEW_EMAIL_TO
    const from = process.env.SMTP_FROM ?? (user ?? "noreply@smartcardio.ru")
    const fromName = process.env.SMTP_FROM_NAME ?? "СмартКардио сайт"

    if (!host || !to) {
      return NextResponse.json({ error: "SMTP env vars not configured" }, { status: 500 })
    }

    // SMTP_SECURE: "true" = всегда SSL (порт 465), "false" или не задано при порте != 465 = без SSL/TLS
    const secure =
      process.env.SMTP_SECURE === "true" ? true
      : process.env.SMTP_SECURE === "false" ? false
      : port === 465

    // Если соединение не зашифровано — полностью запрещаем STARTTLS-апгрейд
    const ignoreTLS = !secure
    const requireTLS = false

    const auth = user && pass ? { user, pass } : undefined

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth,
      ignoreTLS,
      requireTLS,
    })

    const stars = "★".repeat(rating) + "☆".repeat(5 - rating)

    const info = await transporter.sendMail({
      from: `"${fromName}" <${from}>`,
      to,
      subject: `Новый отзыв от ${name || "Аноним"} — ${stars}`,
      text: [
        `Оценка: ${stars} (${rating}/5)`,
        `Имя: ${name || "—"}`,
        `Email: ${email}`,
        `Серийный номер: ${serial}`,
        `Дата покупки: ${date}`,
        `Согласие на обработку и публикацию получено: ${consentAt ?? "—"}`,
        ``,
        `Отзыв:`,
        text,
      ].join("\n"),
      html: `
        <h2>Новый отзыв с сайта СмартКардио</h2>
        <p><b>Оценка:</b> ${stars} (${rating}/5)</p>
        <p><b>Имя:</b> ${name || "—"}</p>
        <p><b>Email:</b> ${email}</p>
        <p><b>Серийный номер:</b> ${serial}</p>
        <p><b>Дата покупки:</b> ${date}</p>
        <hr/>
        <p><b>Отзыв:</b></p>
        <p style="white-space:pre-wrap">${text}</p>
        <p style="color:#666;font-size:12px">
          Согласие на обработку персональных данных и на публикацию отзыва получено: ${consentAt}
        </p>
      `,
    })

    log("[review] Mail sent OK: " + info.messageId + " " + info.response)

    return NextResponse.json({ ok: true })
  } catch (err) {
    logerr2("[review] Unhandled error:", err)
    return NextResponse.json(
      {
        error: "Failed to send review",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 },
    )
  }
}
