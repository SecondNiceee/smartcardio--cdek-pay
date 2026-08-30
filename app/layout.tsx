import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { StructuredData } from '@/components/structured-data'
import { CookieBanner } from '@/components/cookie-banner'
import './globals.css'

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://smartcardio.ru'
const yandexMetrikaId = Number(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID)

const yandexMetrikaScript = Number.isFinite(yandexMetrikaId) ? `
    (function(m,e,t,r,i,k,a){
        m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
        m[i].l=1*new Date();
        for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
        k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
    })(window, document,'script','https://mc.yandex.ru/metrika/tag.js', 'ym');
    ym(${yandexMetrikaId}, 'init', {webvisor:true, clickmap:true, referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
` : '';

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
    themeColor: '#ffffff',
}

export const metadata: Metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: 'Купить кардиограф СмартКардио® | Беспроводной ЭКГ прибор для дома',
        template: '%s | СмартКардио® - Беспроводной кардиограф',
    },
    description:
        'Купить беспроводной кардиограф СмартКардио® с доставкой по России. ЭКГ и измерение сатурации без геля и проводов. Результат сразу в телефоне. Российское производство. Гарантия качества.',
    keywords: [
        // Основные целевые запросы
        'кардиограф',
        'портативный кардиограф',
        'прибор для ЭКГ',
        'купить кардиограф',
        // Вариации основных запросов
        'беспроводной кардиограф',
        'кардиограф для дома',
        'домашний кардиограф',
        'переносной кардиограф',
        'компактный кардиограф',
        'мини кардиограф',
        'карманный кардиограф',
        // ЭКГ запросы
        'снять ЭКГ',
        'ЭКГ дома',
        'сделать ЭКГ',
        'ЭКГ онлайн',
        'ЭКГ прибор',
        'ЭКГ аппарат',
        'прибор для снятия ЭКГ',
        'аппарат для ЭКГ дома',
        'электрокардиограф',
        'электрокардиограмма',
        'измерение ЭКГ дома',
        'домашний ЭКГ аппарат',
        'персональный ЭКГ монитор',
        'расшифровка ЭКГ',
        'ЭКГ 6 отведений',
        'дистанционная ЭКГ',
        // Функциональные запросы
        'сатурация',
        'пульсоксиметр',
        'пульсоксиметрия',
        'мониторинг сердца',
        'кардиомонитор',
        'кардиология',
        'диагностика сердца',
        'аритмия',
        'измерить пульс',
        'проверить сердце дома',
        // Брендовые запросы
        'СмартКардио',
        'СмартКардио®',
        'Смарткардио',
        'SmartCardio',
        // Коммерческие запросы
        'кардиограф цена',
        'кардиограф купить недорого',
        'кардиограф стоимость',
        'кардиограф заказать',
        'кардиограф с доставкой',
        'купить кардиограф для дома',
        'купить портативный кардиограф',
        'купить беспроводной кардиограф',
        'купить кардиограф онлайн',
        'купить ЭКГ прибор',
        'купить прибор для ЭКГ дома',
        'купить кардиограф в Москве',
        'купить кардиограф с доставкой по России',
        'где купить кардиограф',
        'купить домашний кардиограф',
        'купить кардиограф СмартКардио',
        // Технические запросы
        'кардиограф российского производства',
        'беспроводной ЭКГ',
        'ЭКГ без проводов',
        'ЭКГ без геля',
        'мобильный кардиограф',
        'кардиограф с приложением',
        'кардиограф bluetooth',
        // Медицинские запросы
        'медицинский прибор для сердца',
        'прибор для измерения сердцебиения',
        'аппарат для контроля сердца',
        'домашняя диагностика сердца',
    ],
    authors: [{ name: 'СмартКардио®', url: siteUrl }],
    creator: 'СмартКардио®',
    publisher: 'СмартКардио®',
    applicationName: 'СмартКардио®',
    generator: 'Next.js',
    referrer: 'origin-when-cross-origin',
    category: 'Медицинское оборудование',
    classification: 'Медицинские приборы, Кардиография, ЭКГ',
    alternates: {
        canonical: '/',
        languages: {
            'ru-RU': siteUrl,
        },
    },
    formatDetection: {
        telephone: true,
        email: false,
        address: false,
    },
    openGraph: {
        type: 'website',
        locale: 'ru_RU',
        countryName: 'Россия',
        url: siteUrl,
        siteName: 'СмартКардио® — Беспроводной кардиограф',
        title: 'Купить беспроводной кардиограф СмартКардио® | ЭКГ для дома',
        description:
            'Беспроводной кардиограф СмартКардио® — ЭКГ и сатурация без геля и проводов. Результат сразу в телефоне. Российское производство с доставкой по всей России.',
        images: [
            {
                url: '/images/smartcardioS1.webp',
                width: 1200,
                height: 630,
                alt: 'Портативный кардиограф СмартКардио® для измерения ЭКГ дома',
                type: 'image/webp',
            },
            {
                url: '/images/phones.png',
                width: 800,
                height: 600,
                alt: 'Приложение СмартКардио® — расшифровка ЭКГ на смартфоне',
                type: 'image/png',
            },
        ],
    },
    twitter: {
        card: 'summary_large_image',
        title: 'СмартКардио® — портативный кардиограф для ЭКГ дома',
        description:
            'Снимите ЭКГ за 20 секунд без гелей и проводов. Запись 6 отведений и мгновенная расшифровка на основе ИИ.',
        images: ['/images/smartcardioS1.webp'],
        creator: '@smartcardio',
        site: '@smartcardio',
    },
    robots: {
        index: true,
        follow: true,
        nocache: false,
        googleBot: {
            index: true,
            follow: true,
            noimageindex: false,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
        },
    },
    other: {
        'geo.region': 'RU',
        'geo.placename': 'Россия',
        'og:price:amount': '15600',
        'og:price:currency': 'RUB',
        'product:price:amount': '15600',
        'product:price:currency': 'RUB',
        'product:availability': 'in stock',
        'product:condition': 'new',
        'product:brand': 'СмартКардио®',
        'msapplication-TileColor': '#ffffff',
    },
    icons: {
        icon: [
            { url: "favicon.ico" },
        ],
        apple: [
            { url: "/images/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
        ],
    },
    manifest: "/manifest.json",
}

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html lang="ru" className="bg-background overflow-x-hidden">
        <head>
            {/* Preload video poster to avoid duplicate fetch on hydration */}
            <link rel="preload" as="image" href="/images/smartcardioStart.webp" />

            {/* Дополнительные SEO мета-теги */}
            <meta httpEquiv="Content-Language" content="ru" />
            <meta name="geo.region" content="RU" />
            <meta name="geo.placename" content="Россия" />
            <meta name="language" content="Russian" />
            <meta name="audience" content="all" />
            <meta name="distribution" content="global" />
            <meta name="rating" content="general" />
            <meta name="revisit-after" content="7 days" />
            <meta name="coverage" content="Worldwide" />
            <meta name="target" content="all" />
            <meta name="HandheldFriendly" content="True" />
            <meta name="MobileOptimized" content="320" />
            <meta name="apple-mobile-web-app-capable" content="yes" />
            <meta name="apple-mobile-web-app-status-bar-style" content="default" />
            <meta name="apple-mobile-web-app-title" content="СмартКардио®" />

            {/* Оптимизация загрузки Яндекс.Метрики */}
            <link rel="preconnect" href="https://mc.yandex.ru" />
            <link rel="dns-prefetch" href="https://mc.yandex.ru" />
        </head>
        <body className="font-sans antialiased overflow-x-hidden max-w-full">
        <StructuredData />
        {children}
        <CookieBanner />

        {/*
          Удалены скрипты сквозной идентификации посетителей (sc_UserId в localStorage
          и цифровой отпечаток FingerprintJS с openfpcdn.io).

          Причины:
          1. Постоянный идентификатор устройства и его отпечаток — персональные данные:
             они позволяют выделять конкретного посетителя среди прочих. Собирались
             у всех и до получения согласия, без правового основания (ч. 1 ст. 6 152-ФЗ)
             и без заявленной цели (ч. 2 ст. 5 запрещает сбор «на будущее»).
          2. Ни то, ни другое не было описано в политике обработки ПДн, хотя ст. 14
             даёт субъекту право знать состав и цели обработки. Отзыв согласия был
             нереализуем: отпечаток не удаляется на стороне пользователя.
          3. Скрипт грузился как ES-модуль с openfpcdn.io без SRI и без фиксации
             версии. Владелец CDN мог исполнить любой код на странице, включая чтение
             полей формы заказа.
          4. Данные никуда не сохранялись: маршрута /uid в проекте нет, оба fetch
             отвечали 404, а fetch не реджектится на 404 — поэтому ошибка не всплывала.

          Сам отпечаток считался локально в браузере и на серверы Fingerprint Inc.
          не отправлялся (телеметрия в CDN-сборке выключена по умолчанию), поэтому
          трансграничной передачи самого отпечатка здесь не было — за границу уходил
          только запрос за скриптом с IP, User-Agent и Referer.

          Если идентификация нужна: назвать цель и основание, поставить пакет
          @fingerprintjs/fingerprintjs через npm и раздавать со своего домена,
          включать по согласию (или с правом возражения при законном интересе),
          поднять эндпоинт в РФ со сроком хранения и удалением при отзыве.
        */}

        <script
            dangerouslySetInnerHTML={{
                __html: yandexMetrikaScript
            }}
        />

        </body>
        </html>
    )
}
