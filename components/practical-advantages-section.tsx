"use client"

import { useCallback, useState, type PointerEvent } from "react"
import { Activity, LoaderCircle, MoveHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import { useScrollAnimation } from "@/hooks/use-scroll-animation"
import { ResponsivePicture } from "@/components/responsive-picture"

const researchPapers = [
  {
    title:
      "При изучении более, чем 2000 ЭКГ было показано, что портативная шестиканальная ЭКГ репрезентативна для оценки интервала QT.",
    href: "/pdf/research1.pdf",
    preview: "/pdf/preview/research1.png",
  },
  {
    title:
      "В исследовании с участием 220 пациентов продемонстрировано, что шестиканальная запись ЭКГ более информативна для выявления фибрилляции и, особенно, трепетания предсердий по сравнению с одноканальной записью.",
    href: "/pdf/research2.pdf",
    preview: "/pdf/preview/research2.png",
  },
  {
    title:
      "В исследовании с участием 249 человек выявлено, что шестиканальная ЭКГ позволяет более точнее дифференцировать экстрасистолию и фибрилляцию предсердий, чем одноканальная ЭКГ или анализ пульсовой волны.",
    href: "/pdf/research3.pdf",
    preview: "/pdf/preview/research3.png",
  },
  {
    title:
      "В международном экспертном консенсусе отмечено, что многоканальная ЭКГ значительно превосходит одноканальную запись для определения происхождения аритмии, а также отличия нарушения ритма от артефактов.",
    href: "/pdf/research4.pdf",
    preview: "/pdf/preview/research4.png",
  },
  {
    title:
      "Шестиканальная ЭКГ превосходит по диагностической точности одноканальную запись, и сопоставима с 12-канальной ЭКГ.",
    href: "/pdf/research5.pdf",
    preview: "/pdf/preview/research5.png",
  },
] as const

const details = [
  "Одно отведение не позволяет оценить пространственную ориентацию волн.",
  "Для подтверждения синусового происхождения важна полярность P не только в I отведении.",
  "P-волны чаще лучше видны именно в нижних отведениях.",
] as const

function EcgComparison() {
  const [position, setPosition] = useState(50)
  const [isReturning, setIsReturning] = useState(false)

  const updatePosition = useCallback((event: PointerEvent<HTMLDivElement>) => {
    setIsReturning(false)
    const bounds = event.currentTarget.getBoundingClientRect()
    const nextPosition = ((event.clientX - bounds.left) / bounds.width) * 100
    setPosition(Math.min(100, Math.max(0, nextPosition)))
  }, [])

  const returnToCenter = useCallback(() => {
    setIsReturning(true)
    setPosition(50)
  }, [])

  return (
    <div
      className="relative w-full touch-none select-none overflow-hidden rounded-2xl bg-background shadow-xl ring-1 ring-border"
      onPointerMove={updatePosition}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        updatePosition(event)
      }}
      onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
      onPointerLeave={returnToCenter}
      aria-label="Интерактивное сравнение ЭКГ в одном и шести отведениях"
    >
        <img
            src="/images/rec-after.png"
            alt="Запись ЭКГ в шести отведениях"
            className="h-auto w-full"
            width={1756}
            height={1676}
        />
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          clipPath: `inset(0 ${100 - position}% 0 0)`,
          transition: isReturning ? "clip-path 500ms ease-out" : "none",
        }}
      >
          <img
              src="/images/rec-before.png"
              alt="Запись ЭКГ только в I отведении"
              className="size-full"
              width={1756}
              height={1676}
          />
      </div>

      <span className="absolute left-4 top-2 rounded-full bg-background/90 px-3 py-1 text-sm font-semibold text-foreground shadow-sm">
        Одно отведение
      </span>
      <span className="absolute right-4 top-2 rounded-full bg-background/90 px-3 py-1 text-sm font-semibold text-foreground shadow-sm">
        Шесть отведений
      </span>

      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-primary"
        style={{
          left: `${position}%`,
          transition: isReturning ? "left 500ms ease-out" : "none",
        }}
      >
        <div className="absolute left-1/2 top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background/80">
          <MoveHorizontal aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}

function DetailsDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          className="mx-auto w-full max-w-xs rounded-lg bg-brand-teal font-semibold text-slate-950 shadow-lg shadow-brand-teal/30 transition-colors hover:bg-brand-cyan sm:mx-0 sm:h-12 sm:w-auto sm:px-7 sm:text-base"
        >
          Подробнее
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-balance text-xl leading-snug md:text-2xl">
            Почему важны шесть отведений ЭКГ?
          </DialogTitle>
        </DialogHeader>
        <ol className="flex flex-col gap-4">
          {details.map((item, index) => (
            <li key={item} className="flex gap-4 rounded-xl bg-muted p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-teal font-semibold text-slate-950">
                {index + 1}
              </span>
              <p className="pt-1 text-pretty leading-relaxed text-foreground">{item}</p>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}

function PdfPreview({ href, preview, title }: { href: string; preview: string; title: string }) {
  const [isLoading, setIsLoading] = useState(true)

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group relative block h-[52vh] min-w-0 w-full cursor-pointer overflow-hidden rounded-xl border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {isLoading && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-muted"
          role="status"
          aria-label="Загрузка превью"
        >
          <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
          <span className="sr-only">Загрузка превью</span>
        </div>
      )}
      <img
        src={preview || "/placeholder.svg"}
        alt={`Превью публикации: ${title}`}
        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
        onLoad={() => setIsLoading(false)}
      />
      <span className="sr-only">Открыть {title} в новой вкладке</span>
    </a>
  )
}

function ResearchDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="mx-auto w-full max-w-xs rounded-lg border-slate-50 bg-slate-50 font-semibold text-slate-950 hover:bg-slate-200 hover:text-slate-950 sm:mx-0 sm:h-12 sm:w-auto sm:px-7 sm:text-base"
        >
          Научные доказательства
        </Button>
      </DialogTrigger>
      <DialogContent className="h-dvh max-h-dvh min-w-0 max-w-full overflow-x-hidden overflow-y-auto rounded-none border-0 p-5 sm:h-auto sm:max-h-[92vh] sm:max-w-4xl sm:rounded-lg sm:border md:p-8">
        <DialogHeader>
          <DialogTitle className="text-balance text-xl leading-snug md:text-2xl">
            Научные доказательства
          </DialogTitle>
          <DialogDescription>
            Листайте публикации стрелками или жестом. PDF можно открыть отдельно.
          </DialogDescription>
        </DialogHeader>
        <Carousel opts={{ loop: true }} className="mx-auto min-w-0 w-full max-w-full px-10">
          <CarouselContent className="min-w-0">
            {researchPapers.map((paper) => (
              <CarouselItem key={paper.href} className="min-w-0">
                <div className="flex min-w-0 flex-col gap-3">
                  <PdfPreview href={paper.href} preview={paper.preview} title={paper.title} />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="font-medium text-foreground">{paper.title}</p>
                    <Button asChild variant="outline" size="sm">
                      <a href={paper.href} target="_blank" rel="noreferrer">
                        Открыть PDF
                      </a>
                    </Button>
                  </div>
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious
            aria-label="Предыдущая публикация"
            className="left-0 top-[26vh]"
          />
          <CarouselNext
            aria-label="Следующая публикация"
            className="right-0 top-[26vh]"
          />
        </Carousel>
      </DialogContent>
    </Dialog>
  )
}

export function PracticalAdvantagesSection() {
  const { ref, style } = useScrollAnimation({ direction: "bottom" })

  return (
    <section
      id="six-lead-advantages"
      ref={ref as React.RefObject<HTMLElement>}
      style={style}
      className="relative overflow-x-hidden bg-slate-900 py-12 md:py-16"
    >
      <div className="pointer-events-none absolute -left-32 top-1/4 size-72 rounded-full bg-brand-cyan/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-1/3 size-72 rounded-full bg-brand-teal/20 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 md:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-teal/15 px-4 py-1.5 text-sm font-medium text-brand-cyan ring-1 ring-inset ring-brand-teal/50 shadow-sm shadow-brand-teal/20">
            <Activity aria-hidden="true" className="size-4" />
            {"СмартКардио\u00AE"}
          </span>
          <h2 className="mt-6 text-balance text-3xl font-bold tracking-tight text-white md:text-4xl">
            Почему важны шесть отведений ЭКГ?
          </h2>
        </div>

        <div className="mt-10 flex flex-col items-center gap-10 lg:flex-row lg:items-center lg:gap-15">
          <div className="relative flex w-full flex-col items-start gap-6 px-8 py-8 sm:px-12 sm:py-10 lg:min-w-0 lg:flex-[2]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-1 -top-1 size-20 rounded-tl-[2rem] border-l-2 border-t-2 border-brand-teal drop-shadow-[-8px_-8px_8px] drop-shadow-brand-teal sm:size-24"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1 -right-1 size-20 rounded-br-[2rem] border-b-2 border-r-2 border-brand-cyan drop-shadow-[8px_8px_8px] drop-shadow-brand-cyan sm:size-24"
            />

            <h3 className="text-balance text-2xl font-semibold leading-tight text-white md:text-3xl">
              Ценные данные — в каждом отведении
            </h3>
            <div className="flex flex-col gap-4 text-pretty text-lg leading-relaxed text-slate-300 md:text-xl">
              <p>
                Одноканальная ЭКГ показывает электрическую активность сердца только в одной проекции. СмартКардио одновременно регистрирует шесть отведений — I, II, III, aVR, aVL и aVF.
              </p>
              <p>
                В результате врач видит один и тот же эпизод сразу в нескольких взаимосвязанных проекциях, может сравнить форму комплексов в разных отведениях и получает больше данных для оценки записи.
              </p>
            </div>
            <div className="mx-auto md:mx-0 md:mr-auto  flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <DetailsDialog />
              <ResearchDialog />
            </div>
          </div>

          <div className="w-full lg:min-w-0 lg:flex-[2]">
            <EcgComparison />
            <p className="mt-4 text-center text-sm text-slate-300">
              Наведите курсор или проведите пальцем, чтобы сравнить записи
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
