import type { Metadata } from "next"
import { Download, Monitor } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Приложение СмартКардио® для Windows",
  description:
    "Скачайте приложение СмартКардио® для Windows. Версии для других платформ находятся в разработке.",
  alternates: {
    canonical: "/app-download",
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function AppDownloadPage() {
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <SiteHeader solid />

      <section className="flex flex-1 items-center px-4 py-12 md:px-8 md:py-20">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 text-center">
          <div className="flex max-w-2xl flex-col items-center gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
              СмартКардио
            </p>
            <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">
              Приложение
            </h1>
            <p className="text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
              Установите приложение СмартКардио на компьютер с Windows.
            </p>
          </div>

          <Card className="w-full max-w-xl text-left shadow-lg shadow-foreground/5">
            <CardHeader>
              <div className="flex items-center gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <Monitor aria-hidden="true" className="size-6" />
                </span>
                <div className="flex flex-col gap-1">
                  <CardTitle>Windows</CardTitle>
                  <CardDescription>Версия для компьютеров с Windows</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Button asChild size="lg" className="w-full sm:w-auto">
                <a href="/server/download" download>
                  <Download data-icon="inline-start" aria-hidden="true" />
                  Скачать для Windows
                </a>
              </Button>
            </CardContent>
            <CardFooter>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Другие платформы разрабатываются...
              </p>
            </CardFooter>
          </Card>
        </div>
      </section>
    </main>
  )
}
