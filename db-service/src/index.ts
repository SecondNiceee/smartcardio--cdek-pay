import { logger } from "./logger.js"
// Загружаем .env ДО любых других импортов, чтобы db.js увидел DATABASE_URL при инициализации.
import "dotenv/config"
import express, { type NextFunction, type Request, type Response } from "express"
import {
  claimForFulfillment,
  ensureSchema,
  getDraftOrder,
  saveDraftOrder,
  updateOrderStatus,
  type OrderStatus,
} from "./db.js"

const PORT = Number(process.env.PORT ?? 4000)

const app = express()
app.use(express.json({ limit: "1mb" }))

/**
 * Ключ авторизации. Если задан CDEK_PAY_API_DB_KEY — все ручки (кроме /health)
 * требуют совпадающий заголовок X-DB-API-KEY. Это позволяет безопасно выставить
 * сервис за reverse proxy на публичном домене.
 * Если ключ не задан — авторизация выключена (совместимость с приватной сетью).
 */
const API_KEY = process.env.CDEK_PAY_API_DB_KEY ?? ""

/** Оборачивает async-хендлер, чтобы ошибки уходили в error middleware. */
function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }
}

// Healthcheck — без авторизации, чтобы прокси/мониторинг могли пинговать
app.get("/health", (_req, res) => {
  res.json({ ok: true })
})

// Авторизация по ключу (применяется ко всем ручкам ниже /health)
app.use((req: Request, res: Response, next: NextFunction) => {
  if (!API_KEY) {
    next()
    return
  }
  const provided = req.header("X-DB-API-KEY")
  if (provided !== API_KEY) {
    res.status(401).json({ error: "unauthorized" })
    return
  }
  next()
})

const VALID_STATUSES: OrderStatus[] = ["pending", "paid", "processing", "fulfilled", "failed"]

/** POST /orders/draft — saveDraftOrder */
app.post(
  "/orders/draft",
  asyncHandler(async (req, res) => {
    const { orderId, accessKey, amountKopecks, orderPayload, promocodeId } = req.body ?? {}
    if (
      typeof orderId !== "number" ||
      typeof accessKey !== "string" ||
      typeof amountKopecks !== "number" ||
      typeof orderPayload !== "object" ||
      orderPayload === null
    ) {
      res.status(400).json({ error: "invalid_body" })
      return
    }
    // Принимаем id промокода и строкой, и числом — раньше число молча
    // отбрасывалось в null, из-за чего promocode_id не сохранялся
    const normalizedPromocodeId =
      typeof promocodeId === "string" && promocodeId !== ""
        ? promocodeId
        : typeof promocodeId === "number" && Number.isFinite(promocodeId)
          ? String(promocodeId)
          : null

    if (promocodeId !== undefined && promocodeId !== null && normalizedPromocodeId === null) {
      logger.warn(
        "[server] promocodeId неожидаемого типа (" + typeof promocodeId + ") для order_id " + orderId,
      )
    }

    await saveDraftOrder({
      orderId,
      accessKey,
      amountKopecks,
      orderPayload,
      promocodeId: normalizedPromocodeId,
    })
    logger.log(
      "[server] /orders/draft order_id " + orderId + " promocode_id=" + String(normalizedPromocodeId),
    )
    res.json({ ok: true })
  }),
)

/** GET /orders/:orderId — getDraftOrder */
app.get(
  "/orders/:orderId",
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.orderId)
    if (!Number.isFinite(orderId)) {
      res.status(400).json({ error: "invalid_order_id" })
      return
    }
    const order = await getDraftOrder(orderId)
    if (!order) {
      res.status(404).json({ error: "not_found" })
      return
    }
    res.json(order)
  }),
)

/** POST /orders/:orderId/claim — claimForFulfillment (атомарный захват) */
app.post(
  "/orders/:orderId/claim",
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.orderId)
    if (!Number.isFinite(orderId)) {
      res.status(400).json({ error: "invalid_order_id" })
      return
    }
    const paymentId = req.body?.paymentId
    const claimed = await claimForFulfillment(orderId, typeof paymentId === "number" ? paymentId : undefined)
    // null => захватить не удалось (уже выполняется/выполнен). Отдаём 200 с claimed: null,
    // чтобы вызывающий отличал «гонку проиграл» от ошибок сети/сервера.
    res.json({ claimed })
  }),
)

/** PATCH /orders/:orderId/status — updateOrderStatus */
app.patch(
  "/orders/:orderId/status",
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.orderId)
    if (!Number.isFinite(orderId)) {
      res.status(400).json({ error: "invalid_order_id" })
      return
    }
    const { status, paymentId, cdekOrderUuid, error } = req.body ?? {}
    if (!VALID_STATUSES.includes(status)) {
      res.status(400).json({ error: "invalid_status" })
      return
    }
    await updateOrderStatus(orderId, status, {
      paymentId: typeof paymentId === "number" ? paymentId : undefined,
      cdekOrderUuid: typeof cdekOrderUuid === "string" ? cdekOrderUuid : undefined,
      error: typeof error === "string" ? error : undefined,
    })
    res.json({ ok: true })
  }),
)

// Централизованная обработка ошибок
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  logger.error("[server] unhandled error:", err)
  res.status(500).json({ error: "internal_error" })
})

// Прогреваем схему при старте, затем поднимаем сервер
ensureSchema()
  .then(() => {
    app.listen(PORT, () => {
      logger.log(`[server] cdek-pay-db-service слушает порт ${PORT}`)
    })
  })
  .catch((err) => {
    logger.error("[server] не удалось инициализировать схему БД:", err)
    process.exit(1)
  })
