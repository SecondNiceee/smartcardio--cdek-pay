import type { Metadata } from "next"
import { CtaFooter } from "@/components/cta-footer"
import { GradientDecorations } from "@/components/gradient-decorations"
import { ResponsivePicture } from "@/components/responsive-picture"
import { SiteHeader } from "@/components/site-header"

export const metadata: Metadata = {
  title: "О компании",
  description: "О российском проекте СмартКардио, его философии и развитии.",
  alternates: {
    canonical: "/about",
  },
}

const imageFrameClass =
  "group relative min-h-80 overflow-hidden bg-muted md:min-h-[34rem]"
const pictureClass =
  "absolute inset-0 size-full transition-transform duration-700 ease-out motion-reduce:transition-none md:group-hover:scale-[1.025]"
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
      <h2 className="max-w-lg text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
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
        <SiteHeader />

        <section className="relative flex min-h-[42rem] items-center overflow-hidden bg-primary pt-24 text-primary-foreground md:min-h-[48rem]">
          <div className="absolute inset-x-0 top-1/3 h-px bg-primary-foreground/10" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-1/4 h-px bg-primary-foreground/10" aria-hidden="true" />
          <div className="absolute left-1/2 top-36 h-24 w-px bg-primary-foreground/15" aria-hidden="true" />
          <div className="absolute bottom-16 left-1/2 h-12 w-px bg-primary-foreground/15" aria-hidden="true" />

          <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center gap-8 px-4 py-24 text-center md:px-8 md:py-32">
            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px w-10 bg-primary-foreground/40" />
              <span className="size-2 rounded-full border border-primary-foreground/60" />
              <span className="h-px w-10 bg-primary-foreground/40" />
            </div>
            <h1 className="max-w-4xl text-balance text-5xl font-bold leading-none tracking-tight sm:text-6xl md:text-7xl lg:text-8xl">
              О СмартКардио
            </h1>
            <div className="h-px w-24 bg-primary-foreground/30" aria-hidden="true" />
            <div className="flex max-w-3xl flex-col gap-5 text-pretty text-base leading-relaxed text-primary-foreground/85 sm:text-lg md:text-xl">
              <p>СмартКардио - российский проект, созданный на стыке клинической кардиологии и инженерной разработки.</p>
              <p>Идея прибора появилась из реальной врачебной практики. Нарушения ритма сердца не всегда удаётся &quot;поймать&quot; во время рутинных обследований: человек может чувствовать перебои, сердцебиение или дискомфорт, но к моменту визита к врачу эпизод уже проходит.</p>
              <p>Мы создали СмартКардио, чтобы у человека была возможность записывать показатели работы сердца в то время, когда он находится вне стен медицинских учреждений.</p>
            </div>
          </div>
        </section>

        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-14 md:gap-12 md:px-8 md:py-24">
          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={imageFrameClass}>
              <ResponsivePicture
                name="smartcardio-freedom"
                alt="Человек использует прибор СмартКардио на природе"
                className={pictureClass}
                imgStyle={{ objectPosition: "42% center" }}
              />
              <div className="pointer-events-none absolute inset-0 border-[10px] border-card/10" aria-hidden="true" />
            </div>
            <div className={contentClass}>
              <SectionHeading index="01">Наша философия</SectionHeading>
              <div className={bodyClass}>
                <p>Философия СмартКардио - бережное отношение ко времени человека.</p>
                <p>Это касается всех этапов работы: быстрой записи показателей, удобной передачи данных врачу, понятного приложения и простой логистики без лишних этапов ожидания. </p>
                <p>При этом мы не сводим сложную медицинскую задачу к упрощённым решениям. Многоканальная регистрация ЭКГ синхронно с другими показателями - результат кропотливой работы и собственных запатентованных инженерных решений.</p>
              </div>
            </div>
          </section>

          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={`${contentClass} order-2 md:order-1`}>
              <SectionHeading index="02">Развитие проекта</SectionHeading>
              <div className={bodyClass}>
                <p>СмартКардио является партнёром Московского инновационного кластера и принимает участие в образовательных и отраслевых мероприятиях города Москвы.</p>
                <p>Мы развиваем СмартКардио как российскую технологическую платформу, объединяющую портативную регистрацию показателей, мобильное приложение, взаимодействие с врачами, телемедицинские и исследовательские направления.</p>
                <p>
                  <a className={linkClass} href="https://i.moscow/company/50820844" target="_blank" rel="noopener noreferrer">
                    Страница компании в Московском Инновационном Кластере (https://i.moscow/company/50820844)
                  </a>
                </p>
              </div>
            </div>
            <div className={`${imageFrameClass} order-1 md:order-2`}>
              <ResponsivePicture
                name="smartcardio-exhibition"
                alt="Представители СмартКардио обсуждают работу прибора на выставке"
                className={pictureClass}
                imgStyle={{ objectPosition: "center" }}
              />
              <div className="pointer-events-none absolute inset-0 border-[10px] border-card/10" aria-hidden="true" />
            </div>
          </section>

          <section className="grid w-full overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg shadow-foreground/5 md:grid-cols-2">
            <div className={imageFrameClass}>
              <ResponsivePicture
                name="kirill-smartcardio"
                alt="Кирилл работает над проектом СмартКардио"
                className={pictureClass}
                imgStyle={{ objectPosition: "center" }}
              />
              <div className="pointer-events-none absolute inset-0 border-[10px] border-card/10" aria-hidden="true" />
            </div>
            <div className={contentClass}>
              <SectionHeading index="03">Контакты и реквизиты</SectionHeading>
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
                  ул. Красного Маяка, д. 11, к. 5, 36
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
