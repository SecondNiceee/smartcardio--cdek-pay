import type { MetadataRoute } from "next"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://smartcardio.ru"

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/about`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/congratulation`,
      lastModified,
      changeFrequency: "never",
      priority: 0.1,
    },
    // Политика должна быть в открытом доступе (ч. 2 ст. 18.1 152-ФЗ) —
    // значит, и доступной поисковикам, а не спрятанной в подвале.
    {
      url: `${siteUrl}/legal/offer`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/legal/privacy`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/legal/consent`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ]
}
