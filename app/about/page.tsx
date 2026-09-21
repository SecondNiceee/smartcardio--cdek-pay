import type { Metadata } from "next"
import { CtaFooter } from "@/components/cta-footer"
import { GradientDecorations } from "@/components/gradient-decorations"
import { ResponsivePicture } from "@/components/responsive-picture"
import { SiteHeader } from "@/components/site-header"

export const metadata: Metadata = {
  title: "О компании и проекте СмартКардио®",
  description:
    "История российского проекта СмартКардио®: наша философия, разработка портативного беспроводного кардиографа и развитие технологий домашнего мониторинга сердца.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: "/about",
    siteName: "СмартКардио® — Беспроводной кардиограф",
    title: "О компании и проекте СмартКардио®",
    description:
      "История, философия и развитие российского проекта СмартКардио® — портативного кардиографа для домашнего мониторинга сердца.",
    images: [
      {
        url: "/images/smartcardioS1.webp",
        width: 1200,
        height: 630,
        alt: "Российский портативный кардиограф СмартКардио®",
        type: "image/webp",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "О компании и проекте СмартКардио®",
    description:
      "История, философия и развитие российского проекта портативного кардиографа СмартКардио®.",
    images: ["/images/smartcardioS1.webp"],
  },
  robots: {
    index: true,
    follow: true,
  },
}

const imageFrameClass =
  "group relative min-h-80 overflow-hidden bg-muted md:min-h-[34rem]"
const pictureClass = "absolute inset-0 size-full"
const pictureZoomClass =
  "transition-transform duration-700 ease-out will-change-transform md:group-hover:scale-[1.025]"
const contentClass =
  "flex flex-col justify-center bg-card p-7 sm:p-10 md:min-h-[34rem] lg:p-14"
const bodyClass =
  "flex max-w-xl flex-col gap-5 text-pretty text-base leading-relaxed text-muted-foreground md:text-lg"
const linkClass =
  "font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"

function SectionHeading({ index, children }: { index: string; children: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4">
      <div className="flex items-center gap-3 text-sm font-semibold tracking-[0.2em] text-primary" aria-hidden="true">
        <span>{index}</span>
        <span className="h-px w-10 bg-primary/40" />
      </div>
      <h2 className="max-w-lg text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
        {children}
      </h2>
    </div>
  )
}

export default function AboutPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <GradientDecorations />
      <div className="relative z-10">
        <SiteHeader solid />

        <div className="mx-auto flex max-w-7xl flex-col gap-16 px-4 py-8 md:gap-20 md:px-8 md:py-10">
          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={`${contentClass} order-2 md:order-1`}>
              <div className="mb-7 flex flex-col gap-4">
                <div className="flex items-center gap-3 text-sm font-semibold tracking-[0.2em] text-primary" aria-hidden="true">
                  <span>01</span>
                  <span className="h-px w-10 bg-primary/40" />
                </div>
                <h1 className="max-w-lg text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
                  О СмартКардио
                </h1>
              </div>
              <div className={bodyClass}>
                <p>СмартКардио - российский проект, созданный на стыке клинической кардиологии и инженерной разработки.</p>
                <p>Идея прибора появилась из реальной врачебной практики. Нарушения ритма сердца не всегда удаётся &quot;поймать&quot; во время рутинных обследований: человек может чувствовать перебои, сердцебиение или дискомфорт, но к моменту визита к врачу эпизод уже проходит.</p>
                <p>Мы создали СмартКардио, чтобы у человека была возможность записывать показатели работы сердца в то время, когда он находится вне стен медицинских учреждений.</p>
              </div>
            </div>
            <div className={`${imageFrameClass} order-1 md:order-2`}>
              <ResponsivePicture
                name="kate-with-device"
                alt="Прибор СмартКардио для регистрации показателей работы сердца"
                loading="eager"
                fetchPriority="high"
                className={pictureClass}
                imgClassName={pictureZoomClass}
                imgStyle={{ objectPosition: "bottom" }}
              />
            </div>
          </section>
          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={imageFrameClass}>
              <ResponsivePicture
                name="smartcardio-freedom"
                alt="Человек использует прибор СмартКардио на природе"
                className={pictureClass}
                imgClassName={pictureZoomClass}
                imgStyle={{ objectPosition: "42% center" }}
              />
            </div>
            <div className={contentClass}>
              <SectionHeading index="02">Наша философия</SectionHeading>
              <div className={bodyClass}>
                <p>Философия СмартКардио - бережное отношение ко времени человека.</p>
                <p>Это касается всех этапов работы: быстрой записи показателей, удобной передачи данных врачу, понятного приложения и простой логистики без лишних этапов ожидания. </p>
                <p>При этом мы не сводим сложную медицинскую задачу к упрощённым решениям. Многоканальная регистрация ЭКГ синхронно с другими показателями - результат кропотливой работы и собственных запатентованных инженерных решений.</p>
              </div>
            </div>
          </section>

          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={`${contentClass} order-2 md:order-1`}>
              <SectionHeading index="03">Развитие проекта</SectionHeading>
              <div className={bodyClass}>
                <p>СмартКардио является партнёром Московского инновационного кластера и принимает участие в образовательных и отраслевых мероприятиях города Москвы.</p>
                <p>Мы развиваем СмартКардио как российскую технологическую платформу, объединяющую портативную регистрацию показателей, мобильное приложение, взаимодействие с врачами, телемедицинские и исследовательские направления.</p>
                <p>
                  <a className={linkClass} href="https://i.moscow/company/50820844" target="_blank" rel="noopener noreferrer">
                    Страница компании в Московском Инновационном Кластере
                  </a>
                </p>
              </div>
            </div>
            <div className={`${imageFrameClass} order-1 md:order-2`}>
              <ResponsivePicture
                name="smartcardio-exhibition"
                alt="Представители СмартКардио обсуждают работу прибора на выставке"
                className={pictureClass}
                imgClassName={pictureZoomClass}
                imgStyle={{ objectPosition: "center" }}
              />
            </div>
          </section>

          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={imageFrameClass}>
              <ResponsivePicture
                name="kirill-smartcardio"
                alt="Кирилл работает над проектом СмартКардио"
                className={pictureClass}
                imgClassName={pictureZoomClass}
                imgStyle={{ objectPosition: "center" }}
              />
            </div>
            <div className={contentClass}>
              <SectionHeading index="04">Контакты и реквизиты</SectionHeading>
              <div className={bodyClass}>
                <p>
                  По вопросам заказов, гарантии и технической поддержки<br />
                  вы можете написать нам на официальную почту:{" "}
                  <a className={linkClass} href="mailto:support@smartcardio.ru">support@smartcardio.ru</a>
                </p>
                <p>
                  Реквизиты продавца:<br />
                  ООО «АРИТМЕД»<br />
                  ИНН: 9726013334 КПП: 772601001<br />
                  ОГРН: 1227700287330<br />
                  Юридический адрес: 117570, г. Москва, <br />
                  ул. Красного Маяка, д. 11, к. 5, 36 <br />
                  Производственная площадка: ООО "АЛТ Мастер"<br />
                  Адрес производства: 124460, г. Москва, Зеленоград, проезд 4801, дом 7, стр. 5
                </p>
              </div>
            </div>
          </section>
        </div>

        <CtaFooter />
      </div>
    </main>
  )
}