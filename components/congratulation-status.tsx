"use client"

import { useEffect, useState, type CSSProperties } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CheckCircle, XCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type View = "loading" | "success" | "processing" | "failed"

export function CongratulationStatus() {
  const searchParams = useSearchParams()
  const failedParam = searchParams.get("payment") === "failed"
  const [view, setView] = useState<View>(failedParam ? "failed" : "loading")

  useEffect(() => {
    if (failedParam) return

    const orderId =
      typeof window !== "undefined" ? window.sessionStorage.getItem("cdek_pay_order_id") : null

    // Нет order_id — это наложенный платёж (COD) или прямой заход: показываем успех
    if (!orderId) {
      setView("success")
      return
    }

    let attempts = 0
    let timer: ReturnType<typeof setTimeout>
    let cancelled = false

    async function poll() {
      attempts += 1
      try {
        const res = await fetch(`/api/cdek-pay/status?order_id=${orderId}`, { cache: "no-store" })
        const json = (await res.json()) as { status?: string }
        if (cancelled) return

        if (json.status === "fulfilled") {
          window.sessionStorage.removeItem("cdek_pay_order_id")
          setView("success")
          return
        }
        if (json.status === "failed" || json.status === "not_found") {
          setView("failed")
          return
        }
      } catch {
        // игнорируем — попробуем ещё раз
      }

      // status pending — ждём вебхук, опрашиваем до ~30 секунд
      if (attempts < 15) {
        timer = setTimeout(poll, 2000)
      } else {
        setView("processing")
      }
    }

    poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [failedParam])

  if (view === "loading") {
    return (
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-lg">
        <Loader2 className="h-16 w-16 animate-spin text-congratulation-foreground" strokeWidth={1.5} />
        <h1 className="text-2xl font-bold tracking-tight text-congratulation-foreground text-balance sm:text-3xl">
          Проверяем оплату…
        </h1>
        <p className="text-lg text-congratulation-foreground/80 text-pretty leading-relaxed">
          Пожалуйста, подождите — это займёт несколько секунд.
        </p>
      </div>
    )
  }

  if (view === "failed") {
    return (
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-lg">
        <XCircle className="h-16 w-16 text-congratulation-foreground" strokeWidth={1.5} />
        <h1 className="text-3xl font-bold tracking-tight text-congratulation-foreground text-balance sm:text-4xl">
          Оплата не прошла
        </h1>
        <p className="text-lg text-congratulation-foreground/80 text-pretty leading-relaxed">
          Заказ не был оплачен, поэтому доставка не оформлена. Попробуйте оформить заказ ещё раз.
        </p>
        <Button asChild size="lg" className="mt-2">
          <Link href="/">Вернуться на главную</Link>
        </Button>
      </div>
    )
  }

  if (view === "processing") {
    return (
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-lg">
        <Loader2 className="h-16 w-16 animate-spin text-congratulation-foreground" strokeWidth={1.5} />
        <h1 className="text-3xl font-bold tracking-tight text-congratulation-foreground text-balance sm:text-4xl">
          Оплата обрабатывается
        </h1>
        <p className="text-lg text-congratulation-foreground/80 text-pretty leading-relaxed">
          Мы получили ваш платёж и оформляем доставку. Подтверждение придёт на вашу электронную
          почту.
        </p>
        <Button asChild size="lg" className="mt-2">
          <Link href="/">На главную</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="relative flex w-full max-w-xl items-center justify-center">
      <div className="congratulation-burst pointer-events-none fixed inset-0 z-20" aria-hidden="true">
        <i />
        {Array.from({ length: 32 }, (_, index) => {
          const angle = (index / 32) * Math.PI * 2
          const distance = 180 + (index % 4) * 32

          return (
            <span
              key={index}
              style={
                {
                  "--burst-x": `${Math.cos(angle) * distance}px`,
                  "--burst-y": `${Math.sin(angle) * distance}px`,
                  "--burst-delay": `${(index % 5) * 18}ms`,
                } as CSSProperties
              }
            />
          )
        })}
      </div>

      <div className="congratulation-card relative z-10 flex w-full flex-col items-center gap-6 rounded-3xl border border-brand-teal/40 bg-congratulation p-8 shadow-2xl shadow-brand-teal/15 sm:p-12">
        <div className="flex h-20 w-20 items-center justify-center rounded-full border border-brand-teal/30 bg-brand-teal/10">
          <CheckCircle className="h-11 w-11 text-brand-teal" strokeWidth={1.7} />
        </div>
        <div className="flex flex-col items-center gap-3">
          <h1 className="text-balance text-3xl font-bold tracking-tight text-congratulation-foreground sm:text-4xl">
            Заказ успешно оформлен!
          </h1>
          <p className="text-pretty text-base leading-relaxed text-congratulation-muted sm:text-lg">
            Подробности заказа и информация о доставке отправлены на вашу электронную почту.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/">На главную</Link>
        </Button>
      </div>
    </div>
  )
}
