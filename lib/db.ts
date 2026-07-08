import "server-only"
import { Pool } from "pg"
import { log, logerr2 } from "lib/utils"

/**
 * Postgres pool (ваш VPS). Строка подключения — DATABASE_URL.
 * Пул кэшируется в globalThis, чтобы hot-reload в dev не плодил новые пулы.
 */
const connectionString = process.env.DATABASE_URL ?? ""

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined
  // eslint-disable-next-line no-var
  var __pgInit: Promise<void> | undefined
}

function getPool(): Pool {
  if (!connectionString) {
    throw new Error("[db] DATABASE_URL не задан. Добавьте строку подключения в переменные окружения.")
  }
  if (!global.__pgPool) {
    global.__pgPool = new Pool({
      connectionString,
      // Включаем SSL только если в строке подключения есть sslmode=require
      ssl: /sslmode=require/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
      max: 5,
    })
  }
  return global.__pgPool
}

/**
 * Создаёт таблицу заказов CDEK Pay при первом обращении (idempotent).
 * Вызывается лениво, результат кэшируется, чтобы не дёргать БД на каждый запрос.
 */
export function ensureSchema(): Promise<void> {
  if (!global.__pgInit) {
    global.__pgInit = (async () => {
      await getPool().query(`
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
    })().catch((err) => {
      // Сбрасываем кэш, чтобы следующая попытка пересоздала схему
      global.__pgInit = undefined
      logerr2("[db] ensureSchema failed:", err)
      throw err
    })
  }
  return global.__pgInit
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

/** Сохраняет черновик заказа (данные доставки) до оплаты. */
export async function saveDraftOrder(params: {
  orderId: number
  accessKey: string
  amountKopecks: number
  orderPayload: Record<string, unknown>
  promocodeId: string | null
}): Promise<void> {
  await ensureSchema()
  await getPool().query(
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
  log("[db] draft saved for order_id " + params.orderId)
}

export async function getDraftOrder(orderId: number): Promise<DraftOrder | null> {
  await ensureSchema()
  const res = await getPool().query<DraftOrder>(
    `SELECT order_id, access_key, status, amount_kopecks, order_payload,
            promocode_id, cdek_order_uuid, payment_id, error
       FROM cdek_pay_orders WHERE order_id = $1`,
    [orderId],
  )
  const row = res.rows[0]
  if (!row) return null
  // pg возвращает BIGINT как строку — приводим к числам
  return {
    ...row,
    order_id: Number(row.order_id),
    amount_kopecks: Number(row.amount_kopecks),
    payment_id: row.payment_id !== null ? Number(row.payment_id) : null,
  }
}

/**
 * Атомарно «захватывает» заказ для создания доставки, переводя его в статус
 * 'processing'. Возвращает строку ТОЛЬКО тому вызывающему, кто выиграл гонку —
 * это исключает двойное создание заказа в СДЭК, когда вебхук и страница
 * «Спасибо» срабатывают одновременно.
 *
 * Захват разрешён, если заказ ещё не выполнен и им сейчас никто не занимается
 * (либо предыдущий 'processing' «завис» более чем на 2 минуты — тогда повтор).
 *
 * @returns захваченный черновик или null, если захватить не удалось.
 */
export async function claimForFulfillment(
  orderId: number,
  paymentId?: number,
): Promise<DraftOrder | null> {
  await ensureSchema()
  const res = await getPool().query<DraftOrder>(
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
  return {
    ...row,
    order_id: Number(row.order_id),
    amount_kopecks: Number(row.amount_kopecks),
    payment_id: row.payment_id !== null ? Number(row.payment_id) : null,
  }
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  fields: { paymentId?: number; cdekOrderUuid?: string; error?: string } = {},
): Promise<void> {
  await ensureSchema()
  await getPool().query(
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
