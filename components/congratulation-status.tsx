"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CheckCircle, XCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type View = "loading" | "success" | "processing" | "failed"

export function CongratulationStatus() {
  const searchParams = useSearchParams()
  const paymentParam = searchParams.get("payment")
  const failedParam = paymentParam === "failed"
  // COD: заказ уже создан, проверять онлайн-оплату не нужно
  const codParam = paymentParam === "cod"
  const [view, setView] = useState<View>(failedParam ? "failed" : codParam ? "success" : "loading")

  useEffect(() => {
    function clearStoredOrder() {
      window.sessionStorage.removeItem("cdek_pay_order_id")
      window.sessionStorage.removeItem("cdek_pay_order_ts")
    }

    // Оплата провалилась — заказ не создан, следы попытки больше не нужны
    if (failedParam) {
      clearStoredOrder()
      return
    }

    if (codParam) {
      clearStoredOrder()
      setView("success")
      return
    }

    const orderId =
      typeof window !== "undefined" ? window.sessionStorage.getItem("cdek_pay_order_id") : null
    const startedAt = Number(window.sessionStorage.getItem("cdek_pay_order_ts") ?? 0)
    // Страховка: попытка оплаты старше 30 минут считается брошенной
    const isStale = !startedAt || Date.now() - startedAt > 30 * 60 * 1000

    // Нет order_id (или он устарел) — это COD/прямой заход: показываем успех
    if (!orderId || isStale) {
      clearStoredOrder()
      setView("success")
      return
    }

    let attempts = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let controller: AbortController | undefined
    let cancelled = false

    async function poll() {
      attempts += 1
      controller = new AbortController()

      try {
        const res = await fetch(`/api/cdek-pay/status?order_id=${orderId}`, {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!res.ok) throw new Error(`Status request failed: ${res.status}`)

        const json = (await res.json()) as { status?: string }
        if (cancelled) return

        if (json.status === "fulfilled") {
          clearStoredOrder()
          setView("success")
          return
        }
        if (json.status === "failed" || json.status === "not_found") {
          clearStoredOrder()
          setView("failed")
          return
        }
      } catch (error) {
        if (cancelled || (error instanceof DOMException && error.name === "AbortError")) return
        // Временная сетевая ошибка не должна останавливать проверку.
      }

      if (cancelled) return

      // После первых ~30 секунд продолжаем проверять реже и показываем,
      // что обработка занимает больше времени. Опрос остановится только
      // при конечном статусе или уходе пользователя со страницы.
      if (attempts >= 15) setView("processing")
      timer = setTimeout(poll, attempts < 15 ? 2000 : 10000)
    }

    poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
      controller?.abort()
    }
  }, [failedParam, codParam])

  if (view === "loading") {
    return (
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-lg">
        <Loader2 className="h-16 w-16 text-congratulation-foreground" strokeWidth={1.5} />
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
        <Loader2 className="h-16 w-16 text-congratulation-foreground" strokeWidth={1.5} />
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
      <div className="relative z-10 flex w-full flex-col items-center gap-6 rounded-3xl border border-brand-teal/40 bg-congratulation p-8 shadow-2xl shadow-brand-teal/15 sm:p-12">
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
