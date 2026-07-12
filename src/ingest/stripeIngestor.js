'use strict';

/**
 * Stripe Payment Intent ingestor.
 *
 * Pulls PaymentIntents from Stripe test mode and upserts them
 * into the normalized transactions table.
 *
 * Idempotent: uses ON CONFLICT (source_system, source_id) DO UPDATE
 * so running this script twice never produces duplicate rows.
 */

require('dotenv').config();

const Stripe = require('stripe');
const db = require('../config/database');
const { normalize } = require('../constants/revenueStatuses');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });

/**
 * Converts a Stripe PaymentIntent to our normalized transaction shape.
 */
function stripePaymentIntentToTransaction(pi) {
  const canonicalStatus = normalize(pi.status);
  return {
    sourceSystem: 'stripe',
    sourceId: pi.id,
    sourceStatus: pi.status,
    canonicalStatus,
    // Stripe amounts are already in smallest unit (paise for INR)
    amountCents: pi.amount,
    currency: (pi.currency || 'inr').toUpperCase(),
    description: pi.description || null,
    // Use created timestamp as collection time; for succeeded PIs this is accurate enough
    collectedAt: new Date(pi.created * 1000).toISOString(),
  };
}

/**
 * Upsert a single transaction row (idempotent).
 */
async function upsertTransaction(txn) {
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
  const params = [
    txn.sourceSystem,
    txn.sourceId,
    txn.sourceStatus,
    txn.canonicalStatus,
    txn.amountCents,
    txn.currency,
    txn.description,
    txn.collectedAt,
  ];
  const result = await db.query(sql, params);
  return result.rows[0].id;
}

/**
 * Fetches all PaymentIntents from Stripe (paginated) and upserts them.
 * Handles rate limits gracefully with a small delay between pages.
 */
async function ingestStripePaymentIntents() {
  console.log('[Stripe Ingestor] Starting ingestion from Stripe test mode...');

  let ingestedCount = 0;
  let page = 0;
  let hasMore = true;
  let startingAfter = undefined;

  while (hasMore) {
    page++;
    const params = { limit: 100 };
    if (startingAfter) params.starting_after = startingAfter;

    let paymentIntents;
    try {
      paymentIntents = await stripe.paymentIntents.list(params);
    } catch (err) {
      console.error(`[Stripe Ingestor] Failed to fetch page ${page}:`, err.message);
      break;
    }

    console.log(`[Stripe Ingestor] Page ${page}: got ${paymentIntents.data.length} PaymentIntents`);

    for (const pi of paymentIntents.data) {
      try {
        const txn = stripePaymentIntentToTransaction(pi);
        // Only ingest INR transactions to stay single-currency
        if (txn.currency !== 'INR') {
          console.log(`  [skip] ${pi.id} — currency ${txn.currency} (not INR)`);
          continue;
        }
        await upsertTransaction(txn);
        console.log(`  [ok] ${pi.id} | ${pi.status} → ${txn.canonicalStatus} | ₹${(txn.amountCents / 100).toFixed(2)}`);
        ingestedCount++;
      } catch (err) {
        console.error(`  [error] ${pi.id}:`, err.message);
      }
    }

    hasMore = paymentIntents.has_more;
    if (hasMore) {
      startingAfter = paymentIntents.data[paymentIntents.data.length - 1].id;
      await new Promise((r) => setTimeout(r, 200)); // polite delay
    }
  }

  console.log(`[Stripe Ingestor] Done. Ingested/updated ${ingestedCount} transactions.`);
  return ingestedCount;
}

module.exports = { ingestStripePaymentIntents, upsertTransaction };
