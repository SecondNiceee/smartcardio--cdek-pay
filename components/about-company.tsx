import { ResponsivePicture } from "@/components/responsive-picture"

type CompanySectionProps = {
  title: string
  imageName: string
  imageAlt: string
  imagePosition?: React.CSSProperties["objectPosition"]
  reversed?: boolean
  children: React.ReactNode
}

function CompanySection({
  title,
  imageName,
  imageAlt,
  imagePosition,
  reversed = false,
  children,
}: CompanySectionProps) {
  return (
    <section className="py-10 md:py-16">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 md:px-8 lg:grid-cols-2 lg:gap-16">
        <div className={reversed ? "lg:order-2" : undefined}>
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            {title}
          </h2>
          <div className="mt-6 flex flex-col gap-4 text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
            {children}
          </div>
        </div>
        <div className={reversed ? "lg:order-1" : undefined}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-foreground/10">
            <ResponsivePicture
              name={imageName}
              alt={imageAlt}
              fill
              imgStyle={{ objectPosition: imagePosition }}
            />
          </div>
        </div>
      </div>
    </section>
  )
}

export function AboutCompany() {
  return (
    <main>
      <section className="bg-primary pb-20 pt-36 text-primary-foreground md:pb-28 md:pt-44">
        <div className="mx-auto max-w-4xl px-4 md:px-8">
          <h1 className="text-balance text-4xl font-bold tracking-tight md:text-6xl">
            О СмартКардио
          </h1>
          <div className="mt-8 flex flex-col gap-5 text-pretty text-base leading-relaxed text-primary-foreground/85 md:text-xl">
            <p>СмартКардио - российский проект, созданный на стыке клинической кардиологии и инженерной разработки.</p>
            <p>Идея прибора появилась из реальной врачебной практики. Нарушения ритма сердца не всегда удаётся &quot;поймать&quot; во время рутинных обследований: человек может чувствовать перебои, сердцебиение или дискомфорт, но к моменту визита к врачу эпизод уже проходит.</p>
            <p>Мы создали СмартКардио, чтобы у человека была возможность записывать показатели работы сердца в то время, когда он находится вне стен медицинских учреждений.</p>
          </div>
        </div>
      </section>

      <CompanySection
        title="Наша философия"
        imageName="about-freedom"
        imageAlt="Человек использует прибор СмартКардио вне медицинского учреждения"
        imagePosition="42% center"
      >
        <p>Философия СмартКардио - бережное отношение ко времени человека.</p>
        <p>Это касается всех этапов работы: быстрой записи показателей, удобной передачи данных врачу, понятного приложения и простой логистики без лишних этапов ожидания. </p>
        <p>При этом мы не сводим сложную медицинскую задачу к упрощённым решениям. Многоканальная регистрация ЭКГ синхронно с другими показателями - результат кропотливой работы и собственных запатентованных инженерных решений.</p>
      </CompanySection>

      <CompanySection
        title="Развитие проекта"
        imageName="about-development"
        imageAlt="Представители проекта СмартКардио на отраслевом мероприятии"
        imagePosition="center 68%"
        reversed
      >
        <p>СмартКардио является партнёром Московского инновационного кластера и принимает участие в образовательных и отраслевых мероприятиях города Москвы.</p>
        <p>Мы развиваем СмартКардио как российскую технологическую платформу, объединяющую портативную регистрацию показателей, мобильное приложение, взаимодействие с врачами, телемедицинские и исследовательские направления.</p>
        <p>
          <a
            href="https://i.moscow/company/50820844"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
          >
            Страница компании в Московском Инновационном Кластере (https://i.moscow/company/50820844)
          </a>
        </p>
      </CompanySection>

      <CompanySection
        title="Контакты и реквизиты"
        imageName="about-founder"
        imageAlt="Работа над проектом СмартКардио"
        imagePosition="center 58%"
      >
        <p>
          По вопросам заказов, гарантии и технической поддержки<br />
          вы можете написать нам на официальную почту:{" "}
          <a className="font-medium text-primary underline decoration-primary/30 underline-offset-4" href="mailto:support@smartcardio.ru">
            support@smartcardio.ru
          </a>
        </p>
        <p>
          Реквизиты продавца:<br />
          ООО «АРИТМЕД»<br />
          ИНН: 9726013334 КПП: 772601001<br />
          ОГРН: 1227700287330<br />
          Юридический адрес: 117570, г. Москва,<br />
          ул. Красного Маяка, д. 11, к. 5, 36
        </p>
      </CompanySection>
    </main>
  )
}
