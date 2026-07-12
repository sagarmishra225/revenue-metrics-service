'use strict';

/**
 * Seed data for mock source systems.
 *
 * Demonstrates normalization across three different status vocabularies:
 *   - stripe        (real data from Stripe test mode — ingested separately)
 *   - razorpay_mock (simulates Razorpay: statuses: captured, failed, refunded, created)
 *   - crm_mock      (simulates a CRM: statuses: completed, voided, pending, declined)
 *
 * All amounts are in INR paise.
 */

require('dotenv').config();

const db = require('../config/database');
const { normalize } = require('../constants/revenueStatuses');

/**
 * Mock transactions spread across Jan–Jun 2024
 */
const MOCK_TRANSACTIONS = [
  // ── razorpay_mock ───────────────────────────────────────────────────────────
  // "captured" = Razorpay's word for a successful charge
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_001', sourceStatus: 'captured',  amountCents: 150000, collectedAt: '2024-01-05T10:30:00+05:30', description: 'Plan subscription - Basic' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_002', sourceStatus: 'captured',  amountCents: 299900, collectedAt: '2024-01-12T14:15:00+05:30', description: 'Plan subscription - Pro' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_003', sourceStatus: 'failed',    amountCents: 150000, collectedAt: '2024-01-18T09:00:00+05:30', description: 'Plan subscription - Basic (failed)' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_004', sourceStatus: 'captured',  amountCents: 499900, collectedAt: '2024-02-03T11:00:00+05:30', description: 'Plan subscription - Enterprise' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_005', sourceStatus: 'refunded',  amountCents: 299900, collectedAt: '2024-02-10T16:45:00+05:30', description: 'Pro subscription - refunded' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_006', sourceStatus: 'captured',  amountCents: 150000, collectedAt: '2024-02-20T08:30:00+05:30', description: 'Plan subscription - Basic' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_007', sourceStatus: 'captured',  amountCents: 299900, collectedAt: '2024-03-01T12:00:00+05:30', description: 'Plan subscription - Pro' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_008', sourceStatus: 'created',   amountCents: 150000, collectedAt: '2024-03-15T15:30:00+05:30', description: 'Basic - pending payment' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_009', sourceStatus: 'captured',  amountCents: 499900, collectedAt: '2024-04-02T10:00:00+05:30', description: 'Plan subscription - Enterprise' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_010', sourceStatus: 'captured',  amountCents: 150000, collectedAt: '2024-04-18T14:30:00+05:30', description: 'Plan subscription - Basic' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_011', sourceStatus: 'failed',    amountCents: 499900, collectedAt: '2024-05-05T09:45:00+05:30', description: 'Enterprise - payment failed' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_012', sourceStatus: 'captured',  amountCents: 299900, collectedAt: '2024-05-20T11:15:00+05:30', description: 'Plan subscription - Pro' },
  { sourceSystem: 'razorpay_mock', sourceId: 'rp_013', sourceStatus: 'captured',  amountCents: 150000, collectedAt: '2024-06-10T10:00:00+05:30', description: 'Plan subscription - Basic' },

  // ── crm_mock ────────────────────────────────────────────────────────────────
  // CRM uses "completed", "voided", "pending", "declined"
  { sourceSystem: 'crm_mock', sourceId: 'crm_001', sourceStatus: 'completed',  amountCents: 200000,  collectedAt: '2024-01-08T13:00:00+05:30', description: 'Invoice INV-2024-001' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_002', sourceStatus: 'completed',  amountCents: 350000,  collectedAt: '2024-01-22T10:30:00+05:30', description: 'Invoice INV-2024-002' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_003', sourceStatus: 'voided',     amountCents: 200000,  collectedAt: '2024-02-05T09:00:00+05:30', description: 'Invoice INV-2024-003 (voided)' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_004', sourceStatus: 'completed',  amountCents: 750000,  collectedAt: '2024-02-14T14:00:00+05:30', description: 'Invoice INV-2024-004' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_005', sourceStatus: 'pending',    amountCents: 350000,  collectedAt: '2024-02-28T16:00:00+05:30', description: 'Invoice INV-2024-005 (pending)' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_006', sourceStatus: 'completed',  amountCents: 1200000, collectedAt: '2024-03-10T11:00:00+05:30', description: 'Invoice INV-2024-006' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_007', sourceStatus: 'declined',   amountCents: 750000,  collectedAt: '2024-03-22T15:30:00+05:30', description: 'Invoice INV-2024-007 (declined)' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_008', sourceStatus: 'completed',  amountCents: 350000,  collectedAt: '2024-04-05T09:30:00+05:30', description: 'Invoice INV-2024-008' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_009', sourceStatus: 'completed',  amountCents: 200000,  collectedAt: '2024-04-20T12:00:00+05:30', description: 'Invoice INV-2024-009' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_010', sourceStatus: 'completed',  amountCents: 750000,  collectedAt: '2024-05-08T10:45:00+05:30', description: 'Invoice INV-2024-010' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_011', sourceStatus: 'voided',     amountCents: 1200000, collectedAt: '2024-05-18T14:00:00+05:30', description: 'Invoice INV-2024-011 (voided)' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_012', sourceStatus: 'completed',  amountCents: 350000,  collectedAt: '2024-06-03T11:30:00+05:30', description: 'Invoice INV-2024-012' },
  { sourceSystem: 'crm_mock', sourceId: 'crm_013', sourceStatus: 'completed',  amountCents: 1200000, collectedAt: '2024-06-25T13:00:00+05:30', description: 'Invoice INV-2024-013' },
];

async function upsertTransaction(txn) {
  const canonicalStatus = normalize(txn.sourceStatus);
  const sql = `
    INSERT INTO transactions
      (source_system, source_id, source_status, canonical_status, amount_cents, currency, description, collected_at)
    VALUES
      ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (source_system, source_id)
    DO UPDATE SET
      source_status    = EXCLUDED.source_status,
      canonical_status = EXCLUDED.canonical_status,
      amount_cents     = EXCLUDED.amount_cents,
      description      = EXCLUDED.description,
      ingested_at      = NOW()
    RETURNING id
  `;
  const result = await db.query(sql, [
    txn.sourceSystem,
    txn.sourceId,
    txn.sourceStatus,
    canonicalStatus,
    txn.amountCents,
    'INR',
    txn.description || null,
    txn.collectedAt,
  ]);
  return { id: result.rows[0].id, canonicalStatus };
}

async function seedMockData() {
  console.log('[Seed] Seeding mock source system transactions...');
  let seeded = 0;

  for (const txn of MOCK_TRANSACTIONS) {
    try {
      const { id, canonicalStatus } = await upsertTransaction(txn);
      console.log(`  [ok] ${txn.sourceSystem}/${txn.sourceId} | ${txn.sourceStatus} → ${canonicalStatus} | ₹${(txn.amountCents / 100).toFixed(2)}`);
      seeded++;
    } catch (err) {
      console.error(`  [error] ${txn.sourceId}:`, err.message);
    }
  }

  console.log(`[Seed] Done. Seeded ${seeded}/${MOCK_TRANSACTIONS.length} mock transactions.`);
  return seeded;
}

module.exports = { seedMockData, MOCK_TRANSACTIONS };
