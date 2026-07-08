# cdek-pay-db-service

Отдельный HTTP-сервис, инкапсулирующий все обращения к Postgres для CDEK Pay.
Next.js больше не держит `pg.Pool` — он ходит в этот сервис по HTTP с заголовком `X-API-KEY`
(тот же паттерн, что и `lib/partner.ts` с партнёрским API).

## Зачем

- **Пулинг соединений.** Долгоживущий процесс держит один пул на весь сервис,
  вместо того чтобы каждый serverless-инстанс Next.js плодил свои соединения.
- **Единый владелец схемы** `cdek_pay_orders` и миграций.
- **Секреты БД** уходят с фронтового слоя.

## Запуск

```bash
cp .env.example .env   # заполните DATABASE_URL и DB_SERVICE_API_KEY
npm install
npm run dev            # разработка (tsx watch)
# или
npm run build && npm start   # прод
```

## Аутентификация

Все ручки (кроме `/health`) требуют заголовок:

```
X-API-KEY: <DB_SERVICE_API_KEY>
```

## Ручки

| Метод  | Путь                        | Функция `lib/db.ts`     |
| ------ | --------------------------- | ----------------------- |
| GET    | `/health`                   | healthcheck (без авторизации) |
| POST   | `/orders/draft`             | `saveDraftOrder`        |
| GET    | `/orders/:orderId`          | `getDraftOrder`         |
| POST   | `/orders/:orderId/claim`    | `claimForFulfillment`   |
| PATCH  | `/orders/:orderId/status`   | `updateOrderStatus`     |

### POST /orders/draft
```json
{
  "orderId": 123,
  "accessKey": "…",
  "amountKopecks": 150000,
  "orderPayload": { "...": "данные доставки СДЭК" },
  "promocodeId": "PROMO10"   // или null
}
```
→ `{ "ok": true }`

### GET /orders/:orderId
→ `200` объект заказа (`DraftOrder`) или `404 { "error": "not_found" }`

### POST /orders/:orderId/claim
```json
{ "paymentId": 987 }   // необязательно
```
→ `{ "claimed": DraftOrder | null }`

> `claimed: null` означает, что захватить заказ не удалось (его уже обрабатывает
> другой процесс или он уже выполнен). **Атомарность гарантирована одним
> `UPDATE ... RETURNING` внутри БД** — поэтому это одна ручка, а не read+write.

### PATCH /orders/:orderId/status
```json
{
  "status": "fulfilled",             // pending | paid | processing | fulfilled | failed
  "paymentId": 987,                  // необязательно
  "cdekOrderUuid": "uuid-…",         // необязательно
  "error": "текст ошибки"            // необязательно
}
```
→ `{ "ok": true }`

## Как переключить Next.js на этот сервис

В `lib/db.ts` замените тела 4 функций на `fetch` к этому сервису:

```ts
const BASE = process.env.DB_SERVICE_URL!
const KEY = process.env.DB_SERVICE_API_KEY!
const headers = { "Content-Type": "application/json", "X-API-KEY": KEY }

export async function claimForFulfillment(orderId: number, paymentId?: number) {
  const res = await fetch(`${BASE}/orders/${orderId}/claim`, {
    method: "POST",
    headers,
    body: JSON.stringify({ paymentId }),
  })
  if (!res.ok) throw new Error(`db-service claim failed: ${res.status}`)
  const { claimed } = await res.json()
  return claimed
}
```

Сигнатуры функций не меняются, поэтому `order-fulfillment.ts` и роуты `app/api/cdek-pay/*` трогать не нужно.
