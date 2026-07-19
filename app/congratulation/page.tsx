import { Suspense } from "react"
import { CongratulationStatus } from "@/components/congratulation-status"
import { GradientDecorations } from "@/components/gradient-decorations"

export default function CongratulationPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-congratulation px-4 py-16 text-center">
      <GradientDecorations />
      <div className="relative z-10">
        <Suspense fallback={null}>
          <CongratulationStatus />
        </Suspense>
      </div>
    </main>
  )
}
