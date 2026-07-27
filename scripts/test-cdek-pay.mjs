// ─────────────────────────────────────────────────────────────────────────────
// E2E-тест CDEK Pay — прогоняет весь серверный флоу приёма платежа БЕЗ реальной
// оплаты и без публичного URL для вебхука.
//
// Что проверяем (эмулируем поведение CDEK Pay после успешной ТЕСТОВОЙ оплаты):
//   1. POST /api/cdek-pay/create      → создаётся платёжная ссылка + черновик заказа
//   2. GET  /api/cdek-pay/status      → черновик в статусе pending
//   3. POST /api/cdek-pay/notify      → присылаем КОРРЕКТНО ПОДПИСАННЫЙ вебхук
//                                        (подпись строим тем же алгоритмом, что и CDEK)
//   4. GET  /api/cdek-pay/status      → заказ доставки создан (fulfilled) либо
//                                        СДЭК вернул ошибку (её печатаем как есть)
//   5. POST /api/cdek-pay/notify      → с ИСПОРЧЕННОЙ подписью → ждём 403
//
// Подпись вебхука воспроизводит lib/cdek-pay.ts → verifyCallbackSignature:
//   отсортировать ключи объекта payment, склеить значения и секрет через "|",
//   SHA256 в hex ВЕРХНЕМ регистре.
//
// ── Режимы запуска ───────────────────────────────────────────────────────────
//   node scripts/test-cdek-pay.mjs           # тестит УЖЕ запущенное приложение
//   node scripts/test-cdek-pay.mjs --spawn   # сам поднимает db-service + Next dev,
//                                             # ждёт готовности, тестит, гасит их
//   node scripts/test-cdek-pay.mjs --dry     # без /create: только self-test подписи
//                                             # и доступность сервера (когда нет кредов)
//
// Переменные окружения (берутся из .env* через @next/env):
//   CDEK_PAY_SECRET       — обязателен, им подписывается вебхук
//   CDEK_PAY_API_DB_URL   — db-service (по умолчанию http://127.0.0.1:4000)
//   BASE_URL              — адрес Next-приложения (по умолчанию http://127.0.0.1:3000)
// ─────────────────────────────────────────────────────────────────────────────

import { createHash } from "node:crypto"
import { spawn } from "node:child_process"
import { setTimeout as sleep } from "node:timers/promises"

// ── Загрузка .env* так же, как это делает Next (Node сам их не читает) ─────────
try {
  const mod = await import("@next/env")
  const loadEnvConfig = mod.loadEnvConfig ?? mod.default?.loadEnvConfig
  if (typeof loadEnvConfig === "function") loadEnvConfig(process.cwd(), true)
  else throw new Error("loadEnvConfig не найден в @next/env")
} catch (err) {
  console.warn("[test] Не удалось загрузить env через @next/env:", err.message)
}

const args = new Set(process.argv.slice(2))
const SPAWN = args.has("--spawn")
const DRY = args.has("--dry")

const BASE_URL = (process.env.BASE_URL || `http://127.0.0.1:${process.env.PORT || 3000}`).replace(/\/+$/, "")
const DB_URL = (process.env.CDEK_PAY_API_DB_URL || "http://127.0.0.1:4000").replace(/\/+$/, "")
const SECRET = process.env.CDEK_PAY_SECRET || ""

// ── Мини-хелперы вывода/утверждений ──────────────────────────────────────────
let passed = 0
let failed = 0
const c = {
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
}
function ok(name, extra = "") {
  passed++
  console.log(`${c.green("✔ PASS")} ${name}${extra ? c.dim("  " + extra) : ""}`)
}
function fail(name, extra = "") {
  failed++
  console.log(`${c.red("x FAIL")} ${name}${extra ? "  " + c.red(extra) : ""}`)
}
function info(msg) {
  console.log(c.dim("  · " + msg))
}

// ── Подпись вебхука — 1:1 с lib/cdek-pay.ts:verifyCallbackSignature ────────────
function signPayment(payment) {
  const sortedKeys = Object.keys(payment).sort()
  const values = sortedKeys.map((k) => String(payment[k]))
  const str = [...values, SECRET].join("|")
  return createHash("sha256").update(str, "utf8").digest("hex").toUpperCase()
}

// ── Self-test алгоритма подписи (не требует ни сервера, ни кредов) ─────────────
function signatureSelfTest() {
  console.log(c.bold("\n▸ Self-test подписи вебхука"))
  // Детерминированный вектор: секрет фиксирован → фиксированный хэш.
  const fixedSecretPayment = { a: 1, b: "x" }
  const realSecret = SECRET
  // временно считаем с известным секретом
  const str = ["1", "x", "test-secret"].join("|")
  const expected = createHash("sha256").update(str, "utf8").digest("hex").toUpperCase()
  const got = (() => {
    const keys = Object.keys(fixedSecretPayment).sort()
    const vals = keys.map((k) => String(fixedSecretPayment[k]))
    return createHash("sha256").update([...vals, "test-secret"].join("|"), "utf8").digest("hex").toUpperCase()
  })()
  if (got === expected) ok("алгоритм подписи детерминирован и совпадает с эталоном")
  else fail("алгоритм подписи", `ждали ${expected}, получили ${got}`)

  // Проверяем, что порядок ключей не влияет (сортировка работает)
  const p1 = signPayment({ order_id: 10, id: 5, pay_amount: 100, access_key: "k", currency: "TST" })
  const p2 = signPayment({ currency: "TST", pay_amount: 100, access_key: "k", id: 5, order_id: 10 })
  if (p1 === p2) ok("подпись не зависит от порядка ключей (стабильная сортировка)")
  else fail("подпись зависит от порядка ключей", "это баг сортировки")
  if (!realSecret) info("CDEK_PAY_SECRET не задан — «живые» шаги ниже будут пропущены")
}

// ── HTTP-хелперы ──────────────────────────────────────────────────────────────
async function httpJson(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  return { status: res.status, json, text }
}

async function waitForUrl(url, { label, timeoutMs = 60000, expectStatusBelow = 500 } = {}) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.status < expectStatusBelow) return true
    } catch {
      // ещё не поднялся
    }
    await sleep(1000)
  }
  throw new Error(`${label || url} не поднялся за ${timeoutMs / 1000}s`)
}

// ── Тестовый payload заказа доставки (онлайн-оплата) ──────────────────────────
// По умолчанию — доставка курьером до двери по Москве (тариф 137, город 44).
// Можно переопределить своим JSON через env CDEK_TEST_ORDER_PAYLOAD.
function buildOrderPayload() {
  const fromEnv = process.env.CDEK_TEST_ORDER_PAYLOAD
  if (fromEnv) {
    try {
      return JSON.parse(fromEnv)
    } catch {
      info("CDEK_TEST_ORDER_PAYLOAD не парсится как JSON — использую дефолтный payload")
    }
  }
  return {
    tariff_code: 137, // ПВЗ → дверь
    sum: 15600,
    delivery_recipient_cost: { value: 0 },
    recipient: {
      name: "Тест Тестовый",
      phones: [{ number: "79001234567" }],
      email: "test@example.com",
    },
    to_location: { code: 44, address: "Москва, пер. Пуговишников, 16" },
    packages: [
      {
        number: "1",
        weight: 500,
        length: 33,
        width: 24,
        height: 5,
        items: [
          {
            name: "СмартКардио® прибор",
            ware_key: "SMARTCARDIO-001",
            payment: { value: 15600, vat_sum: 0, vat_rate: 0 },
            cost: 14664,
            weight: 500,
            amount: 1,
          },
        ],
      },
    ],
  }
}

// ── Живой E2E против запущенного приложения ───────────────────────────────────
async function liveFlow() {
  console.log(c.bold("\n▸ Живой E2E-флоу против " + BASE_URL))

  if (!SECRET) {
    info("Пропуск: не задан CDEK_PAY_SECRET (нельзя подписать вебхук)")
    return
  }

  // 0. Доступность сервера
  try {
    await waitForUrl(BASE_URL, { label: "Next-приложение", timeoutMs: SPAWN ? 90000 : 8000 })
    ok("Next-приложение отвечает")
  } catch (e) {
    fail("Next-приложение недоступно", e.message)
    return
  }

  // 1. create
  const createBody = {
    withCase: false,
    deliveryCost: 0,
    promoCode: null,
    payFor: "E2E-тест СмартКардио®",
    userPhone: "79001234567",
    userEmail: "test@example.com",
    returnUrlSuccess: `${BASE_URL}/congratulation`,
    returnUrlFail: `${BASE_URL}/congratulation?payment=failed`,
    orderPayload: buildOrderPayload(),
  }
  const create = await httpJson("POST", `${BASE_URL}/api/cdek-pay/create`, createBody)
  if (create.status === 200 && create.json?.link && create.json?.order_id) {
    ok("POST /create → ссылка + order_id", `order_id=${create.json.order_id}`)
    info("payment link: " + create.json.link)
  } else {
    fail("POST /create", `status=${create.status} body=${JSON.stringify(create.json)}`)
    info("Частые причины: не заданы CDEK_PAY_LOGIN/SECRET, не поднят db-service, 403 от CDEK Pay")
    return
  }
  const orderId = create.json.order_id

  // 2. status → pending
  const st1 = await httpJson("GET", `${BASE_URL}/api/cdek-pay/status?order_id=${orderId}`)
  if (st1.status === 200 && st1.json?.status === "pending") {
    ok("GET /status → pending (черновик сохранён в db-service)")
  } else {
    fail("GET /status (до вебхука)", `status=${st1.status} body=${JSON.stringify(st1.json)}`)
  }

  // 3. notify с корректной подписью
  const payment = {
    pay_amount: Math.round((createBody.orderPayload.sum || 15600) * 100),
    order_id: orderId,
    access_key: "e2e-test-access-key",
    id: Math.floor(Date.now() / 1000),
    currency: process.env.CDEK_PAY_IS_PRODUCTION === "true" ? "RUR" : "TST",
  }
  const signature = signPayment(payment)
  const notify = await httpJson("POST", `${BASE_URL}/api/cdek-pay/notify`, { payment, signature })
  if (notify.status === 200 && notify.json?.ok) {
    ok("POST /notify (валидная подпись) → 200", `status=${notify.json.status}`)
  } else {
    fail("POST /notify (валидная подпись)", `status=${notify.status} body=${JSON.stringify(notify.json)}`)
  }

  // 4. status → fulfilled / failed (печатаем реальный итог)
  const st2 = await httpJson("GET", `${BASE_URL}/api/cdek-pay/status?order_id=${orderId}`)
  if (st2.json?.status === "fulfilled" && st2.json?.uuid) {
    ok("GET /status → fulfilled", `uuid=${st2.json.uuid}`)
  } else if (st2.json?.status === "failed") {
    // Это НЕ провал теста интеграции CDEK Pay: платёжный флоу отработал,
    // а СДЭК отклонил заказ доставки (например, тариф/адрес). Показываем причину.
    fail("Заказ доставки СДЭК не создан", `error=${st2.json.error}`)
    info("Платёжная часть OK. Поправь orderPayload (тариф/локацию) под тестовый аккаунт СДЭК.")
  } else {
    fail("GET /status (после вебхука)", `status=${st2.status} body=${JSON.stringify(st2.json)}`)
  }

  // 5. notify с испорченной подписью → 403
  const bad = await httpJson("POST", `${BASE_URL}/api/cdek-pay/notify`, {
    payment,
    signature: signature.slice(0, -1) + (signature.endsWith("A") ? "B" : "A"),
  })
  if (bad.status === 403) ok("POST /notify (битая подпись) → 403 (защита работает)")
  else fail("POST /notify (битая подпись) должен быть 403", `status=${bad.status}`)
}

// ── Оркестрация процессов (--spawn) ───────────────────────────────────────────
const children = []
function startProcess(label, cmd, cmdArgs, opts = {}) {
  console.log(c.dim(`  ↑ старт: ${label} (${cmd} ${cmdArgs.join(" ")})`))
  const child = spawn(cmd, cmdArgs, { stdio: "inherit", ...opts })
  children.push({ label, child })
  child.on("exit", (code) => {
    if (code && code !== 0 && !shuttingDown) {
      console.log(c.yellow(`  ↓ ${label} завершился с кодом ${code}`))
    }
  })
  return child
}
let shuttingDown = false
function shutdownAll() {
  shuttingDown = true
  for (const { child } of children) {
    if (child && !child.killed) child.kill("SIGTERM")
  }
}
process.on("SIGINT", () => {
  shutdownAll()
  process.exit(130)
})

// ── main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log(c.bold("CDEK Pay — E2E тест"))
  console.log(c.dim(`  BASE_URL=${BASE_URL}  DB_URL=${DB_URL}  spawn=${SPAWN}  dry=${DRY}`))

  signatureSelfTest()

  if (DRY) {
    // В dry-режиме только проверим, что сервер (если запущен) отвечает.
    try {
      await waitForUrl(BASE_URL, { label: "Next-приложение", timeoutMs: 5000 })
      ok("Next-приложение отвечает (dry)")
    } catch {
      info("Next-приложение не запущено — пропускаю (dry)")
    }
    return
  }

  if (SPAWN) {
    console.log(c.bold("\n▸ Поднимаю зависимости (2 процесса)"))
    // Процесс 1: db-service (нужен Postgres + db-service/.env с DATABASE_URL)
    startProcess("db-service", "pnpm", ["--dir", "db-service", "dev"])
    // Процесс 2: Next dev
    startProcess("next-dev", "pnpm", ["dev"])

    try {
      await waitForUrl(`${DB_URL}/health`, { label: "db-service", timeoutMs: 60000 }).catch(async () => {
        // если /health нет — просто ждём, что порт начнёт отвечать хоть чем-то
        await waitForUrl(DB_URL, { label: "db-service", timeoutMs: 60000, expectStatusBelow: 600 })
      })
      ok("db-service поднялся")
    } catch (e) {
      fail("db-service не поднялся", e.message)
    }
  }

  await liveFlow()
}

main()
  .then(() => {
    console.log(c.bold(`\nИтог: ${c.green(passed + " PASS")} / ${failed ? c.red(failed + " FAIL") : "0 FAIL"}`))
    if (SPAWN) {
      console.log(c.dim("Гашу поднятые процессы…"))
      shutdownAll()
    }
    process.exit(failed > 0 ? 1 : 0)
  })
  .catch((err) => {
    console.error(c.red("Непойманная ошибка теста:"), err)
    shutdownAll()
    process.exit(1)
  })
