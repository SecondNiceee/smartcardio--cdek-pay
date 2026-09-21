"use client"

import { useState, type ReactNode, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { StepSingle } from "@/components/cdek/step-single"
import type { FormData, PvzLocation, CourierLocation, DeliveryType } from "@/components/cdek/types"
import { buildConsentRecord } from "@/lib/legal"
// shipment_point берётся из env CDEK_SHIPMENT_POINT через API route

import { log, logerr, logerr2, logwarn } from 'lib/utils'
import { ResponsivePicture } from "./responsive-picture"


// ─── Constants ────────────────────────────────────────────────────────────────

const DEVICE_PRICE = 15600   // цена прибора (платит покупатель)
const COMMISSION = 0.06      // комиссия СДЭК 6%
const SELLER_AMOUNT = Math.round(DEVICE_PRICE * (1 - COMMISSION) * 100) / 100
const ORDER_DIALOG_VIRTUAL_PATH = "/order"

// Тарифы: ПВЗ→ПВЗ = 136, ПВЗ→дверь = 137
const TARIFF_PVZ_TO_PVZ = 136
const TARIFF_PVZ_TO_DOOR = 137

const INITIAL_FORM: FormData = {
  name: "",
  phone: "",
  email: "",
  city: "",
  cityCode: "",
  regionCode: 0,
  comment: "",
  // Галочка НЕ предустановлена: предустановленное согласие юридически
  // равно отсутствию согласия (ч. 1 ст. 9 152-ФЗ — согласие сознательное).
  consent: false,
}

// ─── Main component ───────────────────────────────────────────────────────────

export function CdekOrderDialog({
  trigger,
  open: openProp,
  onOpenChange: onOpenChangeProp,
}: {
  trigger?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const isControlled = openProp !== undefined
  const [openInternal, setOpenInternal] = useState(false)
  const open = isControlled ? openProp : openInternal
  const setOpen = (next: boolean) => {
    if (!isControlled) setOpenInternal(next)
    onOpenChangeProp?.(next)
  }
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM)
  const [deliveryType, setDeliveryType] = useState<DeliveryType | null>(null)
  const [selectedPvz, setSelectedPvz] = useState<PvzLocation | null>(null)
  const [courierLocation, setCourierLocation] = useState<CourierLocation | null>(null)
  const [deliverySum, setDeliverySum] = useState(0)
  const [deliveryTariffCode, setDeliveryTariffCode] = useState(TARIFF_PVZ_TO_PVZ)
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "online" | null>("online")
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!isControlled) return

    const syncDialogWithHash = () => {
      setOpen(window.location.hash === "#order")
    }
    const openDialogAndTrackPageView = () => {
      syncDialogWithHash()

      const metrika = (window as Window & {
        ym?: (counterId: number, method: "hit", url: string, options: { title: string; referer: string }) => void
      }).ym

      const counterId = Number(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID)

      if (Number.isFinite(counterId)) {
        metrika?.(counterId, "hit", `${window.location.origin}${ORDER_DIALOG_VIRTUAL_PATH}`, {
          title: "Оформление заказа СмартКардио",
          referer: `${window.location.origin}${window.location.pathname}${window.location.search}`,
        })
      }
    }

    syncDialogWithHash()
    window.addEventListener("hashchange", syncDialogWithHash)
    window.addEventListener("open-order-dialog", openDialogAndTrackPageView)

    return () => {
      window.removeEventListener("hashchange", syncDialogWithHash)
      window.removeEventListener("open-order-dialog", openDialogAndTrackPageView)
    }
  }, [isControlled])

  function openOrderDialog() {
    if (window.location.hash !== "#order") {
      window.history.pushState(
        null,
        "",
        `${window.location.pathname}${window.location.search}#order`,
      )
    }
    window.dispatchEvent(new Event("open-order-dialog"))
  }


  function handleOpenChange(next: boolean) {
    setOpen(next)

    if (!next && window.location.hash === "#order") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      )
    }
    
    if (!next) {
      setTimeout(() => {
        setFormData(INITIAL_FORM)
        setDeliveryType(null)
        setSelectedPvz(null)
        setCourierLocation(null)
        setDeliverySum(0)
        setDeliveryTariffCode(138)
        setPaymentMethod(null)
        setSubmitting(false)
        setSubmitError(null)
      }, 300)

      if (!next && window.location.hash === "#order") {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`,
        )
      }

    }
  }

  async function handleSubmitOrder(
    withCase: boolean,
    discountPercent = 0,
    promocodeId: string | null = null,
    promoCode: string | null = null,
  ) {
    setSubmitting(true)
    setSubmitError(null)

    const CASE_PRICE = 300
    const fullPrice = DEVICE_PRICE + (withCase ? CASE_PRICE : 0)
    // Цена с учётом промокода — именно её платит покупатель (payment.value в СДЭК)
    const discount = discountPercent > 0 ? discountPercent : 0
    const itemPrice = Math.round(fullPrice * (1 - discount / 100) * 100) / 100
    const itemName = withCase
      ? "Прибор СмартКардио® с чехлом для хранения"
      : "СмартКардио® прибор"
    // Оплата при получении: 6% комиссии СДЭК перекладываем на покупателя
    // отдельной строкой «Сервис оплаты при получении». Наценка считается
    // gross-up (÷ 0.94), иначе продавцу придёт меньше цены товара, т.к. СДЭК
    // удерживает 6% с собранной суммы, а не с базовой цены.
    // Онлайн-оплата: сбор = 0, комиссию платит продавец.
    const serviceFee =
      paymentMethod === "cod" ? Math.round(itemPrice / (1 - COMMISSION)) - itemPrice : 0
    // Сумма, которую СДЭК получает с покупателя за товар
    const itemPayment = Math.round((itemPrice + serviceFee) * 100) / 100
    // Комиссия СДЭК (6%) удерживается с суммы, собранной с покупателя
    const sellerAmount = Math.round(itemPayment * (1 - COMMISSION) * 100) / 100
    const deliveryCost = Math.round(deliverySum * 100) / 100

    log("[order] discountPercent: " + discount + " | fullPrice: " + fullPrice + "| itemPrice (с учётом скидки):" + itemPrice + "| sellerAmount (после комиссии):" + sellerAmount)

    const basePayload = {
      tariff_code: deliveryTariffCode,
      // Тарифы 136/137: отправитель сдаёт посылку на ПВЗ → shipment_point (код ПВЗ из env)
      // from_location НЕ передаём — он нужен только при вызове курьера от двери
      sum: itemPayment,
      delivery_recipient_cost: { value: deliveryCost },
      recipient: {
        name: formData.name,
        phones: [{ number: formData.phone }],
        ...(formData.email ? { email: formData.email } : {}),
      },
      packages: [
        {
          number: "1",
          weight: 500,
          length: 33,
          width: 24,
          height: withCase ? 6 : 5,
          items: [
            {
              name: itemName,
              ware_key: withCase ? "SMARTCARDIO-001-CASE" : "SMARTCARDIO-001",
              payment: { value: itemPayment, vat_sum: 0, vat_rate: 0 },
              cost: sellerAmount,
              weight: 500,
              amount: 1,
            },
          ],
        },
      ],
      ...(formData.comment ? { comment: formData.comment } : {}),
    }

    // Append delivery-type-specific fields
    // Тариф 136 (ПВЗ→ПВЗ): delivery_point = код ПВЗ получателя
    // Тариф 137 (ПВЗ→дверь): to_location = город+адрес полу��ателя
    const deliveryFields =
      deliveryType === "pvz" && selectedPvz
        ? { delivery_point: selectedPvz.code }
        : {
            to_location: {
              code: Number(formData.cityCode),
              address: courierLocation?.address ?? "",
            },
          }

    // Полные данные заказа доставки (без shipment_point — его добавит сервер)
    const orderPayload = { ...basePayload, ...deliveryFields }

    // Согласие отправляем отдельно от payload СДЭК: сервер обязан проверить его
    // сам и зафиксировать версию текста, на которую согласился покупатель.
    const consent = buildConsentRecord("order")

    try {
      if (paymentMethod === "online") {
        // ─── Онлайн-оплата: сначала оплата, заказ доставки создаётся в вебхуке ───
        // Заказ доставки и списание промокода НЕ делаем здесь — только после
        // подтверждения оплаты (webhook /api/cdek-pay/notify). Это исключает
        // создание неоплаченных заказов и «сгорание» промокодов без оплаты.
        const origin = typeof window !== "undefined" ? window.location.origin : ""
        // Сбрасываем order_id предыдущей (незавершённой) попытки оплаты,
        // чтобы страница «Спасибо» не проверяла статус чужого заказа.
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("cdek_pay_order_id")
        }
        const payRes = await fetch("/api/cdek-pay/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            // Сумму НЕ передаём — сервер посчитает её сам по withCase + deliveryCost + промокоду
            withCase,
            deliveryCost,
            promoCode,
            payFor: "Заказ СмартКардио®",
            userPhone: formData.phone.replace(/\D/g, ""),
            userEmail: formData.email || undefined,
            returnUrlSuccess: `${origin}/congratulation`,
            returnUrlFail: `${origin}/congratulation?payment=failed`,
            orderPayload,
            consent,
          }),
        })

        const payJson = (await payRes.json()) as { link?: string; order_id?: number; error?: string }

        if (!payRes.ok || payJson.error || !payJson.link) {
          setSubmitError(payJson.error ?? "Не удалось создать платёжную ссылку")
          return
        }

        // Сохраняем order_id, чтобы страница «Спасибо» могла проверить статус оплаты
        if (typeof window !== "undefined" && payJson.order_id) {
          window.sessionStorage.setItem("cdek_pay_order_id", String(payJson.order_id))
          window.sessionStorage.setItem("cdek_pay_order_ts", String(Date.now()))
        }

        window.location.href = payJson.link
      } else {
        // ─── Наложенный платёж (COD): заказ доставки создаём сразу ───
        const res = await fetch("/api/cdek/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...orderPayload, consent }),
        })

        const json = (await res.json()) as { uuid?: string; error?: string }

        if (!res.ok || json.error) {
          setSubmitError(json.error ?? "Неизвестная ошибка при создании заказа")
          return
        }

        // Промокод отмечаем использованным
        if (promocodeId !== null) {
          try {
            const saleRes = await fetch(`/api/sales/create?promocodeId=${promocodeId}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
            })
            if (!saleRes.ok) {
              logwarn("[order] sales/create returned non-OK: " + saleRes.status)
            } else {
              log("[order] sales/create OK for promocodeId: " + promocodeId)
            }
          } catch (saleErr) {
            logerr2("[order] sales/create failed:", saleErr)
          }
        }

        // COD-заказ уже создан: гасим возможную брошенную онлайн-попытку и явно
        // сообщаем странице «Спасибо», что проверять оплату не нужно.
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("cdek_pay_order_id")
        }
        window.location.href = "/congratulation?payment=cod"
      }
    } catch {
      setSubmitError("Ошибка соединения с сервером. Попробуйте ещё раз.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger ? <span onClick={() => openOrderDialog()}>{trigger}</span> : null}

      <DialogContent
        className="max-h-[92vh] min-w-0 overflow-x-hidden overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(event) => {
          const target = event.target
          if (target instanceof Element && target.closest('[data-cdek-map-fullscreen="true"]')) {
            event.preventDefault()
          }
        }}
      >
        <>
            <DialogHeader>
            <div className="md:w-[45%] w-[70%] overflow-hidden mx-auto rounded-xl mb-3" style={{ height: 200 }}>
                <ResponsivePicture              
                  alt="Прибор СмартКардио® с чехлом"
                  name="deviceWithCase"
                  width={480}
                  height={320}
                  className="w-full h-full object-cover object-center"
                  loading="eager"
                  fetchPriority="high"
                />
            </div>
              <DialogTitle className="text-center text-xl">
                Оформление заказа
              </DialogTitle>
              <DialogDescription className="sr-only">
                Оформление заказа СмартКардио® через СДЭК
              </DialogDescription>
            </DialogHeader>

            <div className="mt-1 min-w-0">
              <StepSingle
                data={formData}
                onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
                deliveryType={deliveryType}
                onDeliveryTypeChange={setDeliveryType}
                selectedPvz={selectedPvz}
                onSelectPvz={setSelectedPvz}
                courierLocation={courierLocation}
                onCourierChange={setCourierLocation}
                onDeliveryChange={(sum, tariffCode) => {
                  setDeliverySum(sum)
                  setDeliveryTariffCode(tariffCode)
                }}
                paymentMethod={paymentMethod}
                onPaymentMethodChange={setPaymentMethod}
                onSubmit={(withCase, discountPercent, promocodeId, promoCode) =>
                  handleSubmitOrder(withCase, discountPercent, promocodeId, promoCode)
                }
                loading={submitting}
                error={submitError}
              />
            </div>
          </>
      </DialogContent>
    </Dialog>
  )
}
