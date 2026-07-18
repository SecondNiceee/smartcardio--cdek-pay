import type { Metadata } from "next"
import { CtaFooter } from "@/components/cta-footer"
import { GradientDecorations } from "@/components/gradient-decorations"
import { SiteHeader } from "@/components/site-header"
import { ResponsivePicture } from "@/components/responsive-picture"

export const metadata: Metadata = {
  title: "О компании",
  description: "О российском проекте СмартКардио, его философии и развитии.",
  alternates: {
    canonical: "/about",
  },
}

export default function AboutPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <GradientDecorations />
      <div className="relative z-10">
        <SiteHeader />

        <section className="relative flex min-h-[38rem] items-center overflow-hidden bg-primary pt-24 text-primary-foreground">
          <div className="absolute inset-0 bg-foreground/25" aria-hidden="true" />
          <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-20 md:px-8 md:py-28">
            <h1 className="max-w-4xl text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl md:text-6xl">
              О СмартКардио
            </h1>
            <div className="flex max-w-4xl flex-col gap-5 text-pretty text-lg leading-relaxed text-primary-foreground/85 md:text-xl">
              <p>СмартКардио - российский проект, созданный на стыке клинической кардиологии и инженерной разработки.</p>
              <p>Идея прибора появилась из реальной врачебной практики. Нарушения ритма сердца не всегда удаётся &quot;поймать&quot; во время рутинных обследований: человек может чувствовать перебои, сердцебиение или дискомфорт, но к моменту визита к врачу эпизод уже проходит.</p>
              <p>Мы создали СмартКардио, чтобы у человека была возможность записывать показатели работы сердца в то время, когда он находится вне стен медицинских учреждений.</p>
            </div>
          </div>
        </section>

        <div className="mx-auto flex max-w-7xl flex-col px-4 py-16 md:px-8 md:py-24">
          <section className="grid w-full items-center gap-8 py-10 md:grid-cols-2 md:gap-12 md:py-16">
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
              <ResponsivePicture
                name="smartcardio-freedom"
                alt="Человек использует прибор СмартКардио на природе"
                className="aspect-[4/3] w-full"
                imgStyle={{ objectPosition: "42% center" }}
              />
            </div>
            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8 md:p-12">
              <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">Наша философия</h2>
              <div className="mt-6 flex flex-col gap-5 text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
                <p>Философия СмартКардио - бережное отношение ко времени человека.</p>
                <p>Это касается всех этапов работы: быстрой записи показателей, удобной передачи данных врачу, понятного приложения и простой логистики без лишних этапов ожидания. </p>
                <p>При этом мы не сводим сложную медицинскую задачу к упрощённым решениям. Многоканальная регистрация ЭКГ синхронно с другими показателями - результат кропотливой работы и собственных запатентованных инженерных решений.</p>
              </div>
            </div>
          </section>

          <section className="grid w-full items-center gap-8 py-10 md:grid-cols-2 md:gap-12 md:py-16">
            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8 md:p-12">
              <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">Развитие проекта</h2>
              <div className="mt-6 flex flex-col gap-5 text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
                <p>СмартКардио является партнёром Московского инновационного кластера и принимает участие в образовательных и отраслевых мероприятиях города Москвы.</p>
                <p>Мы развиваем СмартКардио как российскую технологическую платформу, объединяющую портативную регистрацию показателей, мобильное приложение, взаимодействие с врачами, телемедицинские и исследовательские направления.</p>
                <p>
                  <a className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary" href="https://i.moscow/company/50820844" target="_blank" rel="noopener noreferrer">
                    Страница компании в Московском Инновационном Кластере (https://i.moscow/company/50820844)
                  </a>
                </p>
              </div>
            </div>
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
              <ResponsivePicture
                name="smartcardio-exhibition"
                alt="Представители СмартКардио обсуждают работу прибора на выставке"
                className="aspect-[4/3] w-full"
                imgStyle={{ objectPosition: "center" }}
              />
            </div>
          </section>

          <section className="grid w-full items-center gap-8 py-10 md:grid-cols-2 md:gap-12 md:py-16">
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
              <ResponsivePicture
                name="kirill-smartcardio"
                alt="Кирилл работает над проектом СмартКардио"
                className="aspect-[4/3] w-full"
                imgStyle={{ objectPosition: "center" }}
              />
            </div>
            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8 md:p-12">
              <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">Контакты и реквизиты</h2>
              <div className="mt-6 flex flex-col gap-5 text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
                <p>
                  По вопросам заказов, гарантии и технической поддержки<br />
                  вы можете написать нам на официальную почту:{" "}
                  <a className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary" href="mailto:support@smartcardio.ru">support@smartcardio.ru</a>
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
