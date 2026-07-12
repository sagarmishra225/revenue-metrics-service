# Revenue Metrics Service

A Node.js/Express service that computes **total revenue collected** across multiple source systems using a canonical **allow-list** of statuses. Deployed on Render free tier with Supabase Postgres.

## Live Demo

- **Base URL**: `https://revenue-metrics-service.onrender.com`
- **Health**: `GET /health`
- **Summary**: `GET /metrics/revenue/summary?start=2024-01-01&end=2024-12-31`
- **Breakdown (weekly)**: `GET /metrics/revenue/breakdown?start=2024-01-01&end=2024-12-31&groupBy=week`
- **Breakdown (daily)**: `GET /metrics/revenue/breakdown?start=2024-01-01&end=2024-06-30&groupBy=day`

## Problem Statement Solved

Build a single metrics service that:
- ✅ Computes revenue collected across multiple source systems (Stripe + mock sources)
- ✅ Uses an **allow-list** (not exclusion list) — unknown statuses default to NOT collected
- ✅ Both `/summary` and `/breakdown` always agree — they share one computation function
- ✅ A duplicate-computation guard test catches any second revenue calculation added
- ✅ Single currency (INR) throughout

## Architecture

### Status Normalization

Each source system uses different vocabulary. We normalize all to a canonical enum:

| Source | Raw Status | Canonical |
|---|---|---|
| Stripe | `succeeded` | `COLLECTED` ✓ |
| Stripe | `paid` | `COLLECTED` ✓ |
| Razorpay | `captured` | `COLLECTED` ✓ |
| CRM | `completed` | `COLLECTED` ✓ |
| Any | `pending`, `processing` | `PENDING` |
| Any | `failed`, `declined` | `FAILED` |
| Any | `voided`, `cancelled` | `VOIDED` |
| Any | `refunded`, `reversed` | `REFUNDED` |
| **Any unknown** | `settled`, `authorized`, etc. | `UNKNOWN` (excluded) |

The allow-list lives in **one file**: `src/constants/revenueStatuses.js`.

### Why Allow-list, Not Exclusion-list

An exclusion list says "don't count these". But if a new source adds `"settled"` as a status, it silently flows through as revenue — potentially inflating numbers with no alert.

An allow-list says "only count these". Any new/unknown status is automatically excluded until someone explicitly maps it. The code is safe by default.

### Always-Consistent Views

Both `/summary` and `/breakdown` call **the same function** `computeRevenue()` in `src/metrics/revenueQuery.js`. The breakdown groups rows by day/week; the summary sums them. They share the same SQL, same allow-list, same date range — they **cannot** disagree.

### Duplicate Computation Guard

`test/duplicateGuard.test.js` scans all `.js` files in `src/` and asserts that the revenue computation pattern appears in **exactly one file**. If someone adds a second revenue calculation anywhere, the test suite fails immediately.

## Local Setup

### Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier)
- A [Stripe](https://stripe.com) test account (free)

### 1. Clone and install
```bash
git clone <repo-url>
cd revenue-metrics-service
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Edit `.env`:
- `DATABASE_URL` → from Supabase dashboard → Settings → Database → Connection String (URI)
- `STRIPE_SECRET_KEY` → from Stripe dashboard → Developers → API Keys → `sk_test_...`

### 3. Run migrations
```bash
npm run migrate
```

### 4. Seed mock data (razorpay + CRM sources)
```bash
npm run seed
```

### 5. Ingest Stripe test data
```bash
npm run ingest:stripe
```

### 6. Start the server
```bash
npm run dev
```

### 7. Test the endpoints
```bash
# Health check
curl http://localhost:3001/health

# Summary — all revenue in 2024
curl "http://localhost:3001/metrics/revenue/summary?start=2024-01-01&end=2024-12-31"

# Weekly breakdown
curl "http://localhost:3001/metrics/revenue/breakdown?start=2024-01-01&end=2024-12-31&groupBy=week"

# Daily breakdown
curl "http://localhost:3001/metrics/revenue/breakdown?start=2024-01-01&end=2024-03-31&groupBy=day"
```

The `grand_total_cents` in `/breakdown` **always equals** `total_collected_cents` in `/summary` for the same date range.

### 8. Run tests
```bash
npm test
```

Tests:
- `normalizer.test.js` — every status maps correctly; unknown statuses default to UNKNOWN
- `revenueQuery.test.js` — computation is correct; grand_total = sum(periods); allow-list is used
- `duplicateGuard.test.js` — exactly one file in src/ computes revenue

## Deployment (Render)

1. Push code to a GitHub repo
2. Create a new Web Service on [Render](https://render.com) → connect GitHub repo
3. Set environment variables in Render dashboard:
   - `DATABASE_URL`
   - `STRIPE_SECRET_KEY`
   - `NODE_ENV=production`
4. Deploy. After deploy, run migrations manually via Render shell:
   ```bash
   node scripts/migrate.js
   node scripts/seed.js
   node scripts/ingestStripe.js
   ```

## API Reference

### `GET /metrics/revenue/summary`
| Param | Type | Required | Description |
|---|---|---|---|
| `start` | `YYYY-MM-DD` | ✓ | Start date (inclusive) |
| `end` | `YYYY-MM-DD` | ✓ | End date (inclusive) |

Response:
```json
{
  "start": "2024-01-01",
  "end": "2024-12-31",
  "currency": "INR",
  "total_collected_cents": 7249500,
  "total_collected_formatted": "₹72,495.00",
  "transaction_count": 21,
  "canonical_statuses_counted": ["COLLECTED"]
}
```

### `GET /metrics/revenue/breakdown`
| Param | Type | Required | Description |
|---|---|---|---|
| `start` | `YYYY-MM-DD` | ✓ | Start date (inclusive) |
| `end` | `YYYY-MM-DD` | ✓ | End date (inclusive) |
| `groupBy` | `day\|week` | — | Default: `day` |

Response:
```json
{
  "start": "2024-01-01",
  "end": "2024-12-31",
  "group_by": "week",
  "currency": "INR",
  "grand_total_cents": 7249500,
  "grand_total_formatted": "₹72,495.00",
  "grand_total_count": 21,
  "canonical_statuses_counted": ["COLLECTED"],
  "breakdown": [
    { "period": "2024-W01", "collected_cents": 350000, "collected_formatted": "₹3,500.00", "transaction_count": 2 },
    { "period": "2024-W02", "collected_cents": 449900, "collected_formatted": "₹4,499.00", "transaction_count": 3 }
  ]
}
```

## Data Sources Used

| Source | Type | Real/Mock | Auth |
|---|---|---|---|
| Stripe | Payment processor | **Real** (test mode API) | `sk_test_...` |
| razorpay_mock | Payment processor | Mock (seeded rows) | N/A |
| crm_mock | CRM invoices | Mock (seeded rows) | N/A |

## Tradeoffs Made

- **Single currency (INR)**: Simplifies aggregation; multi-currency would need either per-currency reporting or FX rate storage.
- **Mock sources**: Stripe is the only "real" external source. Additional source systems (Razorpay, CRM) are simulated with seeded rows. The normalization and allow-list logic is the same regardless.
- **No webhook ingestion**: Stripe data is pull-based (batch ingest script). A production system would also listen to Stripe webhooks for real-time updates.
- **`pg` over an ORM**: Direct SQL is explicit and easier to audit for the revenue computation. No magic query builders that might hide what's actually being summed.
- **IST (Asia/Kolkata) timezone**: Date grouping uses IST to match business reporting expectations.

## Sources & References

- [Stripe PaymentIntents API](https://stripe.com/docs/api/payment_intents/list)
- [Supabase connection pooling](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [node-postgres (pg) docs](https://node-postgres.com/)
- [Render free tier deployment](https://render.com/docs/free)
- [PostgreSQL DATE_TRUNC](https://www.postgresql.org/docs/current/functions-datetime.html)
- [ISO week numbering (TO_CHAR IYYY-IW)](https://www.postgresql.org/docs/current/functions-formatting.html)
