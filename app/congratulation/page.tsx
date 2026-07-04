import { Suspense } from "react"
import { ResponsivePicture } from "@/components/responsive-picture"
import { CongratulationStatus } from "@/components/congratulation-status"

export default function CongratulationPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-16 text-center">
      {/* Background image — full width/height, darkened */}
      <div className="absolute inset-0">
        <ResponsivePicture
          src="/images/footerBg.png"
          alt=""
          fill
          fetchPriority="high"
          loading="eager"
        />
        <div className="absolute inset-0 bg-black/60" />
      </div>

      <Suspense fallback={null}>
        <CongratulationStatus />
      </Suspense>
    </main>
  )
}
