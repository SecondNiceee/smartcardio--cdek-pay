"use client"

import { useState } from "react"
import Image from "next/image"
import { X, Menu } from "lucide-react"
import { CdekOrderDialog } from "@/components/cdek-order-dialog"

const navItems = [
  { label: "Как это работает", href: "/#how" },
  { label: "Инструкция", href: "/pdf/smartcardio.pdf" },
  { label: "О компании", href: "/about" },
  { label: "СМИ о нас", href: "/pdf/press202606.pdf" },
]

export function SiteHeader({ solid = false }: { solid?: boolean }) {
  const [open, setOpen] = useState(false)
  const [orderOpen, setOrderOpen] = useState(false)

  const handleNav = (href: string) => {
    setOpen(false)
    // small delay so panel closes before scroll
    setTimeout(() => {
      const el = document.querySelector(href)
      if (el) el.scrollIntoView({ behavior: "smooth" })
    }, 150)
  }

  // Ссылки вида "/#how": на главной — плавный скролл без перезагрузки,
  // на других страницах (например /about) — обычный переход на главную с якорем.
  const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    setOpen(false)
    if (!href.startsWith("/#")) return

    const hash = href.slice(1) // "#how"
    event.preventDefault()

    // Не на главной (например /about): грузим главную с якорем.
    // location.assign гарантирует переход, даже если секции с этим id тут нет.
    if (window.location.pathname !== "/") {
      window.location.assign(`/${hash}`)
      return
    }

    const el = document.querySelector(hash)
    if (!el) {
      window.location.assign(`/${hash}`)
      return
    }

    window.history.pushState(null, "", `/${hash}`)
    el.scrollIntoView({ behavior: "smooth" })
  }

  const logoTextClass = solid ? "text-foreground" : "text-white"
  const logoAccentClass = solid ? "text-foreground/70" : "text-white/70"
  const navLinkClass = solid
    ? "text-foreground/80 hover:text-foreground"
    : "text-white/80 hover:text-white"
  const mobileHoverClass = solid
    ? "text-foreground/80 hover:bg-foreground/5 hover:text-foreground"
    : "text-white/80 hover:bg-white/10 hover:text-white"

  return (
    <header className={solid ? "relative z-50 bg-background shadow-sm" : "absolute inset-x-0 top-0 z-50"}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 md:px-8">
        {/* Logo */}
        <a href="/" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background p-2 shadow-md">
            <Image
              loading="eager"
              src="/images/logo.jpg"
              alt="Логотип СмартКардио"
              width={40}
              height={40}
              className="h-full w-full object-contain"
              priority
            />
          </span>
          <span className={`text-lg font-semibold tracking-tight ${logoTextClass}`}>
            Смарт<span className={logoAccentClass}>Кардио</span><sup className="text-xs">®</sup>
          </span>
        </a>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-9 md:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target={item.href.startsWith("/pdf/") ? "_blank" : undefined}
              rel={item.href.startsWith("/pdf/") ? "noopener noreferrer" : undefined}
              onClick={(event) => handleAnchorClick(event, item.href)}
              className={`text-base font-medium transition-colors ${navLinkClass}`}
            >
              {item.label}
            </a>
          ))}
          <a
            href="/app-download"
            className={`text-base font-medium transition-colors ${navLinkClass}`}
          >
            Приложение
          </a>
        </nav>

        {/* Desktop CTA */}
        <CdekOrderDialog
          trigger={
            <button
              className={`hidden items-center justify-center rounded-md px-4 py-2 text-sm font-medium shadow-sm transition-colors md:inline-flex ${
                solid
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-background text-foreground hover:bg-background/90"
              }`}
            >
              Заказать прибор
            </button>
          }
        />

        {/* Mobile burger */}
        <button
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`flex items-center justify-center rounded-md p-2 transition-colors md:hidden ${solid ? "text-foreground hover:bg-foreground/5" : "text-white hover:bg-white/10"}`}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className={`absolute inset-x-0 top-full z-40 border-t backdrop-blur-md md:hidden ${solid ? "border-border bg-background/95" : "border-white/10 bg-black/90"}`}>
          <nav className="flex flex-col gap-1 px-4 py-4">
            {navItems.map((item) =>
              item.href.startsWith("#") ? (
                <button
                  key={item.href}
                  onClick={() => handleNav(item.href)}
                  className={`w-full rounded-lg px-3 py-3 text-left text-base font-medium transition-colors ${mobileHoverClass}`}
                >
                  {item.label}
                </button>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  target={item.href.startsWith("/pdf/") ? "_blank" : undefined}
                  rel={item.href.startsWith("/pdf/") ? "noopener noreferrer" : undefined}
                  onClick={(event) => handleAnchorClick(event, item.href)}
                  className={`block w-full rounded-lg px-3 py-3 text-base font-medium transition-colors ${mobileHoverClass}`}
                >
                  {item.label}
                </a>
              )
            )}
            <a
              href="/app-download"
              onClick={() => setOpen(false)}
              className={`block w-full rounded-lg px-3 py-3 text-base font-medium transition-colors ${mobileHoverClass}`}
            >
              Приложение
            </a>
            <div className={`mt-2 border-t pt-2 ${solid ? "border-border" : "border-white/10"}`}>
              <button
                onClick={() => {
                  setOpen(false)
                  window.history.pushState(
                    null,
                    "",
                    `${window.location.pathname}${window.location.search}#order`,
                  )
                  window.dispatchEvent(new Event("open-order-dialog"))
                }}
                className={`block w-full rounded-md px-4 py-2.5 text-center text-sm font-medium shadow-sm transition-colors ${
                  solid
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-background text-foreground hover:bg-background/90"
                }`}
              >
                Заказать прибор
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Controlled order dialog (always mounted) */}
      <CdekOrderDialog open={orderOpen} onOpenChange={setOrderOpen} />
    </header>
  )
}
