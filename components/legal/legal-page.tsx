import type { ReactNode } from "react"
import { CtaFooter } from "@/components/cta-footer"
import { SiteHeader } from "@/components/site-header"
import { LEGAL_REVISION } from "@/lib/legal"

/**
 * Каркас юридического документа: обычная HTML-страница вместо скана в PDF.
 * Текст должен быть доступен поисковикам, скринридерам и копированию — иначе
 * «размещение в открытом доступе» формально есть, а фактически нет.
 */
export function LegalPage({
  title,
  lead,
  children,
}: {
  title: string
  lead?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="relative min-h-screen bg-background">
      <SiteHeader solid />

      <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 md:px-8 md:py-14">
        <header className="flex flex-col gap-3 border-b border-border pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Редакция от {LEGAL_REVISION}
          </p>
          <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            {title}
          </h1>
          {lead && (
            <p className="text-pretty text-base leading-relaxed text-muted-foreground">{lead}</p>
          )}
        </header>

        <div className="flex flex-col gap-10">{children}</div>
      </article>

      <CtaFooter />
    </main>
  )
}

/** Нумерованный раздел документа. `id` используется для ссылок из форм. */
export function LegalSection({
  id,
  number,
  title,
  children,
}: {
  id?: string
  number?: string
  title: string
  children: ReactNode
}) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-4">
      <h2 className="text-balance text-xl font-semibold tracking-tight text-foreground md:text-2xl">
        {number && <span className="mr-2 text-primary">{number}</span>}
        {title}
      </h2>
      <div className="flex flex-col gap-3 text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
        {children}
      </div>
    </section>
  )
}

/** Маркированный список внутри раздела. */
export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-primary">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

/**
 * Пара «термин — значение». Используется для реквизитов и для таблиц целей:
 * на узких экранах пары складываются в колонку, а не ломают вёрстку.
 */
export function LegalDefinitions({ rows }: { rows: { term: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border">
      {rows.map((row) => (
        <div key={row.term} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-6">
          <dt className="shrink-0 text-sm font-medium text-foreground sm:w-56">{row.term}</dt>
          <dd className="text-sm leading-relaxed text-muted-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
