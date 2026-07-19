import { Suspense } from "react"
import { CongratulationStatus } from "@/components/congratulation-status"

export default function CongratulationPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center overflow-hidden bg-congratulation px-4 py-16 text-center">
      <Suspense fallback={null}>
        <CongratulationStatus />
      </Suspense>
    </main>
  )
}
