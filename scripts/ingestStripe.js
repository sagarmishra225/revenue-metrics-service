'use strict';
/**
 * Stripe ingestion script.
 * Pulls all PaymentIntents from Stripe test mode and upserts them.
 * Run after `npm run migrate` and `npm run seed`.
 * Safe to re-run — uses ON CONFLICT upsert (idempotent).
 */

require('dotenv').config();
const { ingestStripePaymentIntents } = require('../src/ingest/stripeIngestor');
const { end } = require('../src/config/database');

async function main() {
  try {
    await ingestStripePaymentIntents();
  } catch (err) {
    console.error('[IngestStripe] Fatal:', err.message);
    process.exit(1);
  } finally {
    await end();
  }
}

main();
