"use client"

import type { ReactNode } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

/**
 * Оператор персональных данных. Указывается в тексте согласия — требование
 * ч. 4 ст. 9 152-ФЗ: субъект должен видеть, кому именно он даёт согласие.
 */
export const PD_OPERATOR = "ООО «АРИТМЕД»"

/** Политика обработки персональных данных (ст. 18.1 152-ФЗ). */
export const PRIVACY_POLICY_URL = "/pdf/confidential.pdf"

export function PrivacyPolicyLink({ label = "Политикой обработки персональных данных" }: { label?: string }) {
  return (
    <a
      href={PRIVACY_POLICY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-2 hover:text-foreground"
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </a>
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
  purpose,
  extra,
}: {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** Конкретная цель обработки — она у каждой формы своя. */
  purpose: string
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
          Я даю {PD_OPERATOR} согласие на обработку моих персональных данных {purpose} и подтверждаю, что ознакомился с{" "}
          <PrivacyPolicyLink />
          {/* Неразрывный пробел: иначе звёздочка переносится на отдельную строку */}
          <span className="text-destructive">{"\u00A0*"}</span>
        </Label>
      </div>
      {extra}
    </div>
  )
}
