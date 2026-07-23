"use client"

import { useCallback, useState, type PointerEvent } from "react"
import { Activity, MoveHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useScrollAnimation } from "@/hooks/use-scroll-animation"

const details = [
  "Одно отведение не позволяет оценить пространственную ориентацию волн.",
  "Для подтверждения синусового происхождения важна полярность P не только в I отведении.",
  "P-волны чаще лучше видны именно в нижних отведениях.",
] as const

function EcgComparison() {
  const [position, setPosition] = useState(50)

  const updatePosition = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const nextPosition = ((event.clientX - bounds.left) / bounds.width) * 100
    setPosition(Math.min(100, Math.max(0, nextPosition)))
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
      aria-label="Интерактивное сравнение ЭКГ в одном и шести отведениях"
    >
      <img
        src="/images/after.png"
        alt="После: запись ЭКГ в шести отведениях"
        className="block h-auto w-full"
        draggable={false}
      />
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src="/images/before.png"
          alt="До: запись ЭКГ только в I отведении"
          className="absolute inset-0 size-full"
          draggable={false}
        />
      </div>

      <span className="absolute left-4 top-4 rounded-full bg-background/90 px-3 py-1 text-sm font-semibold text-foreground shadow-sm">
        До
      </span>
      <span className="absolute right-4 top-4 rounded-full bg-background/90 px-3 py-1 text-sm font-semibold text-foreground shadow-sm">
        После
      </span>

      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-primary"
        style={{ left: `${position}%` }}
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
          size="lg"
          className="h-14 rounded-lg bg-brand-teal px-10 text-lg font-semibold text-slate-950 shadow-lg shadow-brand-teal/30 transition-colors hover:bg-brand-cyan"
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
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">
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

export function PracticalAdvantagesSection() {
  const { ref, style } = useScrollAnimation({ direction: "bottom" })

  return (
    <section
      id="advantages"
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
            Практические преимущества
          </h2>
        </div>

        <div className="mt-10 flex flex-col items-center gap-10 lg:flex-row lg:items-center lg:gap-10">
          <div className="relative flex w-full flex-col items-start gap-6 px-8 py-8 sm:px-12 sm:py-10 lg:min-w-0 lg:flex-[2.8]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-1 -top-1 size-20 rounded-tl-[2rem] border-l-2 border-t-2 border-brand-teal drop-shadow-[-8px_-8px_8px] drop-shadow-brand-teal sm:size-24"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1 -right-1 size-20 rounded-br-[2rem] border-b-2 border-r-2 border-brand-cyan drop-shadow-[8px_8px_8px] drop-shadow-brand-cyan sm:size-24"
            />

            <h3 className="text-balance text-2xl font-semibold leading-tight text-white md:text-3xl">
              Почему важны шесть отведений ЭКГ?
            </h3>
            <div className="flex flex-col gap-4 text-pretty text-lg leading-relaxed text-slate-300 md:text-xl">
              <p>
                Одноканальная ЭКГ показывает электрическую активность сердца только в одной проекции. СмартКардио одновременно регистрирует шесть отведений — I, II, III, aVR, aVL и aVF.
              </p>
              <p>
                В результате врач видит один и тот же эпизод сразу в нескольких взаимосвязанных проекциях, может сравнить форму комплексов в разных отведениях и получает больше данных для оценки записи.
              </p>
            </div>
            <DetailsDialog />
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
