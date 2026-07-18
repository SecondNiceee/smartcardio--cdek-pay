import type { Metadata } from "next"
import { AboutCompany } from "@/components/about-company"
import { SiteHeader } from "@/components/site-header"

export const metadata: Metadata = {
  title: "О компании | СмартКардио",
  description: "О российском проекте СмартКардио, его философии, развитии и реквизитах компании.",
}

export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <AboutCompany />
    </>
  )
}
