"use client"

import { useEffect, useState } from "react"
import { CdekOrderDialog } from "@/components/cdek-order-dialog"

/**
 * Открывает попап заказа сразу при заходе на /order.
 * Используется как посадочная страница для рекламы (Яндекс.Директ):
 * адрес {domain}/order отдаёт 200 и Метрика сама фиксирует просмотр /order.
 */
export function OrderDialogAutoOpen() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    // Скроллим к блоку заказа, чтобы после закрытия попапа
    // пользователь оказался на нужной секции.
    document.getElementById("order")?.scrollIntoView({ block: "center" })
    setOpen(true)
  }, [])

  function handleOpenChange(next: boolean) {
    setOpen(next)
    // После закрытия убираем /order из адресной строки,
    // чтобы обновление страницы не открывало попап заново.
    if (!next && window.location.pathname === "/order") {
      window.history.replaceState(null, "", "/")
    }
  }

  return <CdekOrderDialog open={open} onOpenChange={handleOpenChange} />
}
