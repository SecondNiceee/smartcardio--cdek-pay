import Image from "next/image"
import Link from "next/link"
import { CookieSettingsButton } from "@/components/cookie-banner"
import { LEGAL_URLS } from "@/lib/legal"
import { FooterNav } from "./footer-nav"

const legalLinkClass =
  "rounded-full border border-border px-4 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"

export function CtaFooter() {
  return (
    <footer id="contact" className="border-t border-border">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="flex flex-col items-center justify-between gap-4 py-6 sm:flex-row">
          <a
            href="/"
            aria-label="СмартКардио — на главную страницу"
            className="flex items-center gap-2.5 rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Image
              src="/images/logo.jpg"
              alt="Логотип СмартКардио"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <span className="text-base font-semibold tracking-tight text-foreground">
              СмартКардио®
            </span>
          </a>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} СмартКардио®. Все права защищены.
          </p>
        </div>

         <FooterNav />

        <div className="border-t border-border py-6">
          <div className="text-sm leading-relaxed text-muted-foreground">
            <div className="flex flex-col gap-3">
              {/*
                Роли подписаны явно: из двух юрлиц покупателю должно быть
                понятно, с кем он заключает договор и кому предъявлять
                требования (ст. 9 Закона «О защите прав потребителей»).
              */}
              <div>
                <p className="text-foreground">
                  ООО «АРИТМЕД» — продавец, оператор персональных данных
                </p>
                <p>ОГРН 1227700287330 · ИНН 9726013334 · г. Москва</p>
              </div>
              <div>
                <p className="text-foreground">ООО «СмартКардио»</p>
                <p>ОГРН 1256400009580 · ИНН 6450120179 · г. Саратов</p>
              </div>
            </div>
          </div>
          <p className="mt-6 text-pretty text-xs leading-relaxed text-muted-foreground">
            Не является медицинским устройством, перед применением проконсультируйтесь со специалистом.
            Для расшифровки результата также обратитесь к специалисту. Товар приобретается дистанционным
            способом: от него можно отказаться в любое время до передачи, а после передачи — в течение 7 дней
            при сохранении товарного вида и потребительских свойств (п. 4 ст. 26.1 Закона «О защите прав
            потребителей»). Порядок возврата описан в оферте.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={LEGAL_URLS.offer} className={legalLinkClass}>
              Публичная оферта
            </Link>
            <Link href={LEGAL_URLS.privacy} className={legalLinkClass}>
              Политика обработки персональных данных
            </Link>
            <Link href={LEGAL_URLS.consent} className={legalLinkClass}>
              Согласие на обработку данных
            </Link>
            <CookieSettingsButton className={legalLinkClass} />
          </div>
        </div>
      </div>
    </footer>
  )
}
