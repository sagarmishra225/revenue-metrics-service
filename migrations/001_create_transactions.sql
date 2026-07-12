-- Revenue Metrics Service — Database Migration 001
-- Creates the normalized transactions table with idempotency guarantees

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS transactions (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  source_system   VARCHAR(50)   NOT NULL,   -- 'stripe', 'razorpay_mock', 'crm_mock'
  source_id       VARCHAR(255)  NOT NULL,   -- original ID from the source system
  source_status   VARCHAR(100)  NOT NULL,   -- raw status string from source (e.g. 'succeeded', 'paid')
  canonical_status VARCHAR(50)  NOT NULL,   -- normalized status: COLLECTED | PENDING | FAILED | VOIDED | REFUNDED
  amount_cents    BIGINT        NOT NULL,   -- amount in smallest currency unit (paise for INR)
  currency        CHAR(3)       NOT NULL DEFAULT 'INR',
  description     TEXT,
  collected_at    TIMESTAMPTZ   NOT NULL,   -- when the money was actually settled/collected
  ingested_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Idempotency: same (source_system, source_id) can never appear twice
  CONSTRAINT uq_source_transaction UNIQUE (source_system, source_id)
);

-- Indexes for fast revenue queries
CREATE INDEX IF NOT EXISTS idx_txn_canonical_status  ON transactions (canonical_status);
CREATE INDEX IF NOT EXISTS idx_txn_collected_at      ON transactions (collected_at);
CREATE INDEX IF NOT EXISTS idx_txn_source_system     ON transactions (source_system);
-- Composite index for the most common query pattern
CREATE INDEX IF NOT EXISTS idx_txn_status_date       ON transactions (canonical_status, collected_at);
