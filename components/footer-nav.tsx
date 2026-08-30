"use client"

import Link from "next/link"
import { DownloadDialog } from "@/components/download-dialog"
import { navItems } from "./site-header"

export function FooterNav() {
  return (
    <nav aria-label="Навигация в подвале" className="border-t border-border py-6">
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {navItems.map((item) => {
          const isPdf = item.href.startsWith("/pdf/")
          return (
            <li key={item.href}>
              {isPdf ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  href={item.href}
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              )}
            </li>
          )
        })}
        <li>
          <DownloadDialog
            trigger={
              <button className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Приложение
              </button>
            }
          />
        </li>
      </ul>
    </nav>
  )
}
