import { NextRequest, NextResponse } from "next/server"
import { incrementSales } from "@/lib/partner"

export async function POST(req: NextRequest) {
  const promocodeId = req.nextUrl.searchParams.get("promocodeId")

  if (!promocodeId) {
    return NextResponse.json({ error: "promocodeId не указан" }, { status: 400 })
  }

  const registered = await incrementSales(promocodeId)

  if (!registered) {
    return NextResponse.json({ error: "Ошибка при регистрации продажи" }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
