# cdek-pay-db-service

Отдельный HTTP-сервис, инкапсулирующий все обращения к Postgres для CDEK Pay.
Next.js больше не держит `pg.Pool` — он ходит в этот сервис по HTTP.
Сервис должен быть доступен только внутри приватной сети (не публиковать наружу),
поэтому отдельная авторизация не используется.

## Зачем

- **Пулинг соединений.** Долгоживущий процесс держит один пул на весь сервис,
  вместо того чтобы каждый serverless-инстанс Next.js плодил свои соединения.
- **Единый владелец схемы** `cdek_pay_orders` и миграций.
- **Секреты БД** уходят с фронтового слоя.

## Запуск

```bash
cp .env.example .env   # заполните DATABASE_URL
npm install
npm run dev            # разработка (tsx watch)
# или
npm run build && npm start   # прод
```

## Доступ

Сервис не имеет собственной авторизации и рассчитан на работу в изолированной
сети (VPC / внутренний хост / firewall). **Не выставляйте его в публичный интернет.**
Next.js обращается к нему по адресу из `CDEK_PAY_API_DB_URL`.

## Ручки

| Метод  | Путь                        | Функция `lib/db.ts`     |
| ------ | --------------------------- | ----------------------- |
| GET    | `/health`                   | healthcheck             |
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

## Подключение из Next.js

Главное приложение уже переключено: `lib/db.ts` — это HTTP-клиент к этому сервису.
Нужна только переменная окружения в Next.js-проекте:

```
CDEK_PAY_API_DB_URL=http://db-service-host:4000
```

Сигнатуры функций `lib/db.ts` не изменились, поэтому `order-fulfillment.ts`
и роуты `app/api/cdek-pay/*` трогать не пришлось.
