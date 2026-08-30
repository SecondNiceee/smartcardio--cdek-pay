import { Suspense } from "react"
import { ResponsivePicture } from "@/components/responsive-picture"
import { CongratulationStatus } from "@/components/congratulation-status"

export default function CongratulationPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-16 text-center">
      {/* Background image — full width/height, darkened */}
      <div className="absolute inset-0">
        <ResponsivePicture
          name="footerBg2"
          alt=""
          fill
          fetchPriority="high"
          loading="eager"
        />
        <div className="absolute inset-0 bg-black/60" />
      </div>


        {/* Text box — solid, non-transparent background */}
        <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white px-6 py-10 text-neutral-900 shadow-2xl sm:px-10">
            <Suspense fallback={null}>
                <CongratulationStatus />
            </Suspense>
        </div>

      {/*<Suspense fallback={null}>*/}
      {/*  <CongratulationStatus />*/}
      {/*</Suspense>*/}
    </main>
  )
}
