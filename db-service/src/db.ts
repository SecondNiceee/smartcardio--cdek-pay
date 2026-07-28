import { logger } from "./logger.js"
import { Pool } from "pg"

/**
 * Postgres pool (ваш VPS). Строка подключения — DATABASE_URL.
 * В отличие от Next.js на serverless, здесь процесс долгоживущий,
 * поэтому пул создаётся один раз на весь жизненный цикл сервиса.
 */
const connectionString = process.env.DATABASE_URL ?? ""

if (!connectionString) {
  throw new Error("[db] DATABASE_URL не задан. Добавьте строку подключения в переменные окружения.")
}

const pool = new Pool({
  connectionString,
  // Включаем SSL только если в строке подключения есть sslmode=require
  ssl: /sslmode=require/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
  max: 10,
})

let schemaReady: Promise<void> | undefined

/**
 * Создаёт таблицу заказов CDEK Pay при старте (idempotent).
 * Результат кэшируется, чтобы не дёргать БД на каждый запрос.
 */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS cdek_pay_orders (
          order_id        BIGINT PRIMARY KEY,
          access_key      TEXT NOT NULL,
          status          TEXT NOT NULL DEFAULT 'pending',
          amount_kopecks  BIGINT NOT NULL,
          order_payload   JSONB NOT NULL,
          promocode_id    TEXT,
          cdek_order_uuid TEXT,
          payment_id      BIGINT,
          error           TEXT,
          created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `)
      .then(() => undefined)
      .catch((err) => {
        schemaReady = undefined
        logger.error("[db] ensureSchema failed:", err)
        throw err
      })
  }
  return schemaReady
}

export type OrderStatus = "pending" | "paid" | "processing" | "fulfilled" | "failed"

export interface DraftOrder {
  order_id: number
  access_key: string
  status: OrderStatus
  amount_kopecks: number
  order_payload: Record<string, unknown>
  promocode_id: string | null
  cdek_order_uuid: string | null
  payment_id: number | null
  error: string | null
}

/** pg возвращает BIGINT как строку — приводим к числам. */
function normalizeRow(row: DraftOrder): DraftOrder {
  return {
    ...row,
    order_id: Number(row.order_id),
    amount_kopecks: Number(row.amount_kopecks),
    payment_id: row.payment_id !== null ? Number(row.payment_id) : null,
  }
}

/** Сохраняет черновик заказа (данные доставки) до оплаты. */
export async function saveDraftOrder(params: {
  orderId: number
  accessKey: string
  amountKopecks: number
  orderPayload: Record<string, unknown>
  promocodeId: string | null
}): Promise<void> {
  await ensureSchema()
  await pool.query(
    `INSERT INTO cdek_pay_orders (order_id, access_key, amount_kopecks, order_payload, promocode_id)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (order_id) DO UPDATE
       SET access_key = EXCLUDED.access_key,
           amount_kopecks = EXCLUDED.amount_kopecks,
           order_payload = EXCLUDED.order_payload,
           promocode_id = EXCLUDED.promocode_id,
           updated_at = now()`,
    [params.orderId, params.accessKey, params.amountKopecks, JSON.stringify(params.orderPayload), params.promocodeId],
  )
  logger.log("[db] draft saved for order_id " + params.orderId)
}

export async function getDraftOrder(orderId: number): Promise<DraftOrder | null> {
  await ensureSchema()
  const res = await pool.query<DraftOrder>(
    `SELECT order_id, access_key, status, amount_kopecks, order_payload,
            promocode_id, cdek_order_uuid, payment_id, error
       FROM cdek_pay_orders WHERE order_id = $1`,
    [orderId],
  )
  const row = res.rows[0]
  if (!row) return null
  return normalizeRow(row)
}

/**
 * Атомарно «захватывает» заказ для создания доставки, переводя его в статус
 * 'processing'. Возвращает строку ТОЛЬКО тому вызывающему, кто выиграл гонку —
 * это исключает двойное создание заказа в СДЭК, когда вебхук и страница
 * «Спасибо» срабатывают одновременно.
 *
 * ВАЖНО: захват атомарен на уровне БД (единый UPDATE ... RETURNING).
 * Именно поэтому он вынесен в ОДНУ ручку — нельзя разбивать на read+write.
 *
 * @returns захваченный черновик или null, если захватить не удалось.
 */
export async function claimForFulfillment(orderId: number, paymentId?: number): Promise<DraftOrder | null> {
  await ensureSchema()
  const res = await pool.query<DraftOrder>(
    `UPDATE cdek_pay_orders
        SET status = 'processing',
            payment_id = COALESCE($2, payment_id),
            updated_at = now()
      WHERE order_id = $1
        AND status <> 'fulfilled'
        AND (status <> 'processing' OR updated_at < now() - interval '2 minutes')
      RETURNING order_id, access_key, status, amount_kopecks, order_payload,
                promocode_id, cdek_order_uuid, payment_id, error`,
    [orderId, paymentId ?? null],
  )
  const row = res.rows[0]
  if (!row) return null
  return normalizeRow(row)
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  fields: { paymentId?: number; cdekOrderUuid?: string; error?: string } = {},
): Promise<void> {
  await ensureSchema()
  await pool.query(
    `UPDATE cdek_pay_orders
        SET status = $2,
            payment_id = COALESCE($3, payment_id),
            cdek_order_uuid = COALESCE($4, cdek_order_uuid),
            error = $5,
            updated_at = now()
      WHERE order_id = $1`,
    [orderId, status, fields.paymentId ?? null, fields.cdekOrderUuid ?? null, fields.error ?? null],
  )
}
