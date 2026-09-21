/**
 * Единый источник правды по юридическим документам сайта.
 *
 * Реквизиты и ссылки продублированы в политике, согласии, оферте, подвале и
 * чекбоксах форм. Если они начнут расходиться, расхождение документа и практики
 * — первое, что видит проверяющий, поэтому все значения живут здесь.
 */

/** Оператор персональных данных и продавец по оферте — одно и то же лицо. */
export const OPERATOR = {
  short: "ООО «АРИТМЕД»",
  full: 'Общество с ограниченной ответственностью «АРИТМЕД»',
  inn: "9726013334",
  kpp: "772601001",
  ogrn: "1227700287330",
  address: "117570, г. Москва, ул. Красного Маяка, д. 11, к. 5, кв. 36",
  productionAddress: "124460, г. Москва, Зеленоград, проезд 4801, д. 7, стр. 5",
  email: "support@smartcardio.ru",
  site: "smartcardio.ru",
  brand: "СмартКардио®",
} as const

/**
 * Платёжный сервис. В документах называем юридическое лицо, а не бренд:
 * получателем данных по договору поручения выступает организация, и субъект
 * должен понимать, кому именно уходят его данные (п. 7 ч. 4 ст. 9 152-ФЗ).
 */
export const CDEK_PAY = {
  brand: "CDEK Pay",
  short: "ООО «СДЭК Финанс»",
  inn: "5406810975",
  kpp: "540601001",
  ogrn: "1215400003433",
  address: "630099, Новосибирская обл., г. Новосибирск, ул. Романова, д. 28, офис 203",
} as const

/**
 * Дата последней редакции документов. Показывается в шапке каждого документа:
 * субъект должен видеть, с какой именно редакцией он соглашается.
 */
export const LEGAL_REVISION = "21 сентября 2026 г."

export const LEGAL_URLS = {
  privacy: "/legal/privacy",
  consent: "/legal/consent",
  offer: "/legal/offer",
} as const

/** Цели обработки. Каждой форме на сайте соответствует ровно одна цель. */
export type ConsentScope = "order" | "question" | "review" | "delivery-request"

export const CONSENT_SCOPES: Record<
  ConsentScope,
  { anchor: string; title: string; data: string; purpose: string }
> = {
  order: {
    anchor: "order",
    title: "Оформление, оплата и доставка заказа",
    data: "имя и фамилия, номер телефона, адрес электронной почты, город, адрес доставки или пункт выдачи, комментарий к заказу",
    purpose:
      "заключение и исполнение договора купли-продажи, приём оплаты, организация доставки, связь по заказу и гарантийное обслуживание",
  },
  question: {
    anchor: "question",
    title: "Ответ на вопрос через форму обратной связи",
    data: "имя, номер телефона или адрес электронной почты, текст обращения",
    purpose: "рассмотрение обращения и ответ на него выбранным способом связи",
  },
  review: {
    anchor: "review",
    title: "Рассмотрение отзыва о приборе",
    data: "имя, адрес электронной почты, серийный номер и дата покупки прибора, текст отзыва",
    purpose: "проверка факта покупки, рассмотрение отзыва и ответ автору",
  },
  "delivery-request": {
    anchor: "delivery-request",
    title: "Запрос «нет пункта выдачи в моём районе»",
    data: "имя, номер телефона, адрес электронной почты, город, комментарий",
    purpose: "подбор варианта доставки и ответ по этому запросу",
  },
}

/**
 * Отметка о согласии, которая уходит на сервер вместе с формой. Фиксируем факт
 * согласия, его цель и момент — рядом с заявкой (ч. 1 ст. 9 152-ФЗ).
 */
export interface ConsentRecord {
  accepted: true
  scope: ConsentScope
  at: string
}

export function buildConsentRecord(scope: ConsentScope): ConsentRecord {
  return { accepted: true, scope, at: new Date().toISOString() }
}

/**
 * Серверная проверка согласия: галочку в браузере обойти тривиально, а
 * обработка без согласия — обработка без правового основания (ч. 1 ст. 6 152-ФЗ).
 */
export function isValidConsent(value: unknown): value is ConsentRecord {
  if (typeof value !== "object" || value === null) return false
  const record = value as Partial<ConsentRecord>
  return (
    record.accepted === true &&
    typeof record.scope === "string" &&
    record.scope in CONSENT_SCOPES &&
    typeof record.at === "string"
  )
}
