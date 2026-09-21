"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { CONSENT_SCOPES, LEGAL_URLS, OPERATOR, type ConsentScope } from "@/lib/legal"

/**
 * Оператор персональных данных. Указывается в тексте согласия — требование
 * ч. 4 ст. 9 152-ФЗ: субъект должен видеть, кому именно он даёт согласие.
 */
export const PD_OPERATOR = OPERATOR.short

/** Политика обработки персональных данных (ст. 18.1 152-ФЗ). */
export const PRIVACY_POLICY_URL = LEGAL_URLS.privacy

const linkClass = "underline underline-offset-2 hover:text-foreground"

export function PrivacyPolicyLink({ label = "политикой обработки персональных данных" }: { label?: string }) {
  return (
    <Link
      href={PRIVACY_POLICY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </Link>
  )
}

/**
 * Ссылка на текст согласия — отдельный документ, а не часть оферты.
 * С 01.09.2025 согласие оформляется отдельно от иных документов (ч. 1 ст. 9
 * 152-ФЗ), поэтому в форме остаётся одна строка, а состав данных, цели,
 * получатели и срок живут в документе, на который она ссылается.
 */
export function ConsentTextLink({ scope, label = "согласие" }: { scope: ConsentScope; label?: string }) {
  return (
    <Link
      href={`${LEGAL_URLS.consent}#${CONSENT_SCOPES[scope].anchor}`}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </Link>
  )
}

/**
 * Чекбокс согласия на обработку персональных данных.
 *
 * Осознанно НЕ имеет значения по умолчанию: согласие должно быть конкретным,
 * информированным и сознательным (ч. 1 ст. 9 152-ФЗ), поэтому предустановленная
 * галочка юридически равна отсутствию согласия. Состояние всегда приходит
 * извне и инициализируется как false.
 */
export function ConsentCheckbox({
  id,
  checked,
  onCheckedChange,
  scope,
  extra,
}: {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** Цель обработки — определяет, на какой раздел текста согласия ведёт ссылка. */
  scope: ConsentScope
  /** Дополнительный текст под основным (например, про публикацию отзыва). */
  extra?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <Checkbox id={id} checked={checked} onCheckedChange={(v) => onCheckedChange(v === true)} className="mt-0.5" />
        {/*
          block, а не наследуемый от Label flex: у shadcn-Label класс
          `flex items-center gap-2`, из-за которого текст, ссылка и звёздочка
          превращаются в отдельные флекс-колонки вместо цельного абзаца.
        */}
        <Label htmlFor={id} className="block text-sm font-normal leading-relaxed text-muted-foreground">
          Я даю {PD_OPERATOR} <ConsentTextLink scope={scope} /> на обработку персональных данных и ознакомлен с{" "}
          <PrivacyPolicyLink label="политикой" />
          <span className="text-destructive"> *</span>
        </Label>
      </div>
      {extra}
    </div>
  )
}
