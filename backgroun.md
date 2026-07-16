# Фоновый декор: логотип, точки и линии ЭКГ

## Как это сделано на этом сайте

Декор реализован отдельным React-компонентом `components/gradient-decorations.tsx`, который подключён в `app/page.tsx` первым элементом внутри `<main>`.

Слой декора:

- закреплён относительно окна: `fixed inset-0`;
- находится позади контента: фон имеет `z-0`, контент — `relative z-10`;
- не перехватывает клики: `pointer-events-none`;
- обрезает выступающие элементы: `overflow-hidden`;
- скрыт от скринридеров через `aria-hidden="true"`.

На слое находятся три типа украшений:

1. **Сетка точек** — бесконечный SVG-паттерн размером `32 × 32 px`. В каждой ячейке рисуется точка радиусом `1.5 px`. Цвет берётся из `currentColor`, а прозрачность задаётся Tailwind-классом `text-primary/[0.04]`.
2. **Три линии ЭКГ** — один переиспользуемый inline-SVG `EcgLine`, размещённый на высоте `14%`, `50%` и `82%` окна. Линии растягиваются на всю ширину благодаря `w-full` и `preserveAspectRatio="none"`. Их прозрачность составляет всего `5–6%`.
3. **Два водяных знака с логотипом** — обычные изображения в левом верхнем и правом нижнем углах. Они частично вынесены за экран и имеют прозрачность `4–5%`.

Компонент появляется только после основной отрисовки страницы: используется `requestIdleCallback`, а для браузеров без его поддержки — `setTimeout(..., 100)`. Это сделано, чтобы декоративный фон не мешал загрузке главного контента и показателю LCP.

## Какую картинку взять

Лучший вариант — **отдельный знак бренда без текста и без фона**.

Рекомендуемые параметры:

- формат: **SVG**; запасной вариант — прозрачный **WebP/PNG**;
- форма: квадратная, примерно `512 × 512 px`;
- фон: полностью прозрачный;
- изображение: простой контрастный символ без мелких подписей;
- свободные поля вокруг знака: около `8–12%`;
- цвет: один фирменный цвет или монохромная версия.

Для СмартКардио следует взять именно круглый фирменный знак/иконку сердца или кардиографа **без надписи «СмартКардио»**. Файл лучше назвать `/public/images/brand-mark.svg`.

Не стоит использовать фотографию, широкий логотип с текстом или JPG с белым прямоугольным фоном: при прозрачности `0.04–0.05` прямоугольник всё равно может быть заметен. В текущем компоненте указан `/images/logo.jpg`, но в этой ветке такого файла в `public/images` нет, поэтому перед переносом нужно добавить реальный ассет либо заменить путь.

## Готовый компонент для Next.js + Tailwind

```tsx
"use client"

import { useEffect, useState } from "react"

function EcgLine({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 600 80"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 40 H120 l10 0 6 -22 8 44 7 -52 6 60 7 -30 H210 l8 0 5 -12 5 12 H600"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BackgroundDecorations() {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setIsVisible(true))
      return () => window.cancelIdleCallback(id)
    }

    const id = window.setTimeout(() => setIsVisible(true), 100)
    return () => window.clearTimeout(id)
  }, [])

  if (!isVisible) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <svg className="absolute inset-0 h-full w-full text-primary/[0.04]">
        <defs>
          <pattern
            id="background-dot-grid"
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1.5" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#background-dot-grid)" />
      </svg>

      <EcgLine className="absolute left-0 top-[14%] h-12 w-full text-primary/[0.06] md:h-16" />
      <EcgLine className="absolute left-0 top-1/2 h-10 w-full -translate-y-1/2 text-accent/[0.05] md:h-14" />
      <EcgLine className="absolute left-0 top-[82%] h-12 w-full text-primary/[0.05] md:h-16" />

      <img
        src="/images/brand-mark.svg"
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute -left-4 top-[8%] h-16 w-auto opacity-[0.04] md:h-20"
      />
      <img
        src="/images/brand-mark.svg"
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute -right-6 bottom-[6%] h-24 w-auto opacity-[0.05] md:h-32"
      />
    </div>
  )
}
```

## Подключение

```tsx
import { BackgroundDecorations } from "@/components/background-decorations"

export default function Page() {
  return (
    <main className="relative min-h-screen">
      <BackgroundDecorations />

      <div className="relative z-10">
        {/* Весь контент страницы */}
      </div>
    </main>
  )
}
```

## Настройка эффекта

- Делайте декор почти незаметным: рекомендуемая прозрачность — `0.03–0.07`.
- Для тёмного фона используйте светлый монохромный знак; для светлого — фирменный тёмный.
- Не ставьте линии ЭКГ прямо под мелким текстом.
- На мобильных уменьшайте высоту логотипа и линий.
- Если фон нужен только внутри одной секции, замените `fixed` на `absolute`, а секции задайте `relative overflow-hidden`.
- Не добавляйте декору обработчики событий и содержательный `alt`: это визуальный слой, а не часть контента.
- Если компонент может появляться на странице несколько раз, передавайте уникальный `patternId`, чтобы SVG-паттерны не конфликтовали.

## Важное замечание

Название `GradientDecorations` немного неточное: градиентов здесь нет. По сути это фиксированный декоративный watermark-слой, поэтому для другого проекта понятнее назвать компонент `BackgroundDecorations` или `BrandWatermarkBackground`.
