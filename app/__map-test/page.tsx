"use client"

// ВРЕМЕННАЯ страница для проверки разворота карты. Удалить после проверки.

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CdekMap, type MapPvz } from "@/components/cdek/cdek-map"

const PVZ: MapPvz[] = Array.from({ length: 6 }).map((_, index) => ({
  code: `PVZ${index}`,
  name: `Пункт выдачи №${index + 1}`,
  location: {
    address: `ул. Тестовая, ${index + 1}`,
    address_full: `Москва, ул. Тестовая, ${index + 1}`,
    latitude: 55.75 + index * 0.01,
    longitude: 37.62 + index * 0.01,
  },
  work_time: "Пн-Пт 10:00-20:00",
}))

function installStubs() {
  const w = window as unknown as Record<string, unknown>
  if (w.__mapStubReady) return
  w.__mapStubReady = true

  const originalFetch = window.fetch
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(typeof input === "string" ? input : input instanceof URL ? input : input.url)
    if (url.includes("/api/cdek/geocode")) {
      if (url.includes("query=")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                title: "ул. Тверская, 1",
                subtitle: "Москва",
                precision: "exact",
                latitude: 55.757,
                longitude: 37.61,
              },
            ],
          }),
          { headers: { "content-type": "application/json" } },
        )
      }
      if (url.includes("ll=")) {
        return new Response(JSON.stringify({ address: "Москва, ул. Тестовая, 5" }), {
          headers: { "content-type": "application/json" },
        })
      }
      return new Response(JSON.stringify({ latitude: 55.75, longitude: 37.62 }), {
        headers: { "content-type": "application/json" },
      })
    }
    return originalFetch(input, init)
  }) as typeof window.fetch

  class StubMap {
    node: HTMLElement
    center: [number, number]
    geoObjects = { add: () => {}, remove: () => {} }
    events = { add: () => {} }
    container = { fitToViewport: () => {} }
    constructor(node: HTMLElement, state: { center: [number, number] }) {
      this.node = node
      this.center = state.center
      node.style.background =
        "repeating-linear-gradient(45deg, #8ec3a7 0 24px, #7ab694 24px 48px)"
      node.textContent = ""
      const label = document.createElement("div")
      label.textContent = "STUB MAP"
      label.style.cssText =
        "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:600 20px sans-serif;color:#0b3d24;"
      node.style.position = "relative"
      node.appendChild(label)
    }
    setCenter(center: [number, number]) {
      this.center = center
    }
    getCenter() {
      return this.center
    }
    destroy() {
      this.node.textContent = ""
      this.node.style.background = ""
    }
  }

  w.ymaps = {
    ready: (callback: () => void) => callback(),
    Map: StubMap,
    Placemark: class {
      events = { add: () => {} }
      geometry = { getCoordinates: () => [55.75, 37.62] as [number, number] }
    },
    Clusterer: class {
      add() {}
    },
  }
}

export default function MapTestPage() {
  const [stubbed, setStubbed] = useState(false)
  const [open, setOpen] = useState(true)
  const [mode, setMode] = useState<"pvz" | "courier">("pvz")

  useEffect(() => {
    installStubs()
    setStubbed(true)
  }, [])

  return (
    <main className="p-6">
      <button type="button" onClick={() => setOpen(true)} className="underline">
        Открыть модалку
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Оформление заказа</DialogTitle>
          </DialogHeader>
          <div className="flex gap-2">
            <button type="button" className="underline" onClick={() => setMode("pvz")}>
              ПВЗ
            </button>
            <button type="button" className="underline" onClick={() => setMode("courier")}>
              Курьер
            </button>
          </div>
          <div className="h-40 rounded bg-muted" />
          {stubbed && (
            <CdekMap
              mode={mode}
              city="Москва"
              pvzList={mode === "pvz" ? PVZ : []}
              onSelectPvz={() => {}}
              onSelectAddress={() => {}}
            />
          )}
          <div className="h-40 rounded bg-muted" />
        </DialogContent>
      </Dialog>
    </main>
  )
}
