# Payment Gateway Service

A backend REST service for processing payment intents, refunds, and asynchronous webhook events with idempotency support and signature verification.

## Features

- **Payment Processing:** Create, capture, and query payment transactions in minor currency units (e.g., paise/cents).
- **Idempotency:** Safe request retries using `Idempotency-Key` headers to prevent duplicate charges.
- **Refund Management:** Full and partial refund workflows tied to original transaction records.
- **Webhook Verification:** HMAC-SHA256 signature validation for incoming provider events.
- **Structured Error Handling:** Consistent JSON error responses with request tracing.

## Tech Stack

- **Runtime:** Node.js (v20+)
- **Framework:** Express
- **Database:** PostgreSQL
- **Cache / Idempotency Store:** Redis
- **Validation:** Zod

## Project Structure

```text
├── src/
│   ├── config/          # Environment validation and DB/Redis clients
│   ├── controllers/     # HTTP request/response handlers
│   ├── middleware/      # Auth, rate limiting, idempotency, error handling
│   ├── routes/          # API route definitions
│   ├── services/        # Payment, refund, and webhook business logic
│   └── index.js         # Application entry point
├── tests/               # Unit and integration tests
├── .env.example         # Environment variable template
└── package.json
```

## Getting Started

### Prerequisites

- Node.js `>= 20.0.0`
- PostgreSQL `>= 15`
- Redis `>= 7`

### Installation

```bash
git clone <repository-url>
cd payment-gateway-service
npm install
cp .env.example .env
```

### Environment Variables

Configure the following variables in your `.env` file:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `PORT` | No | Server port (default: `3000`) |
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | Yes | Redis connection string for idempotency keys |
| `API_KEY_SECRET` | Yes | Secret used to authenticate internal service requests |
| `WEBHOOK_SECRET` | Yes | Shared secret for verifying provider webhook signatures |

### Running Locally

```bash
# Run database migrations
npm run db:migrate

# Start development server
npm run dev

# Start production server
npm start
```

## API Reference

All endpoints are prefixed with `/api/v1`. Monetary amounts are represented as **integers in the smallest currency unit** (e.g., `50000` = ₹500.00 or $500.00).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service and database health check |
| `POST` | `/payments` | Create a new payment intent |
| `GET` | `/payments/:id` | Retrieve payment status and metadata |
| `POST` | `/payments/:id/refund` | Issue a full or partial refund |
| `POST` | `/webhooks` | Receive and verify provider webhook events |

### Example: Create Payment

```bash
curl -X POST http://localhost:3000/api/v1/payments \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-api-token>" \
  -H "Idempotency-Key: order_98231_attempt_1" \
  -d '{
    "amount": 49900,
    "currency": "INR",
    "orderId": "ord_98231",
    "customerEmail": "customer@example.com"
  }'
```

**Response (`201 Created`):**

```json
{
  "id": "pay_01J9X8K2M4",
  "status": "pending",
  "amount": 49900,
  "currency": "INR",
  "orderId": "ord_98231",
  "createdAt": "2026-12-08T10:15:30.000Z"
}
```

## Testing

```bash
# Run all tests
npm test

# Run with coverage report
npm run test:coverage
```

## License

MIT