'use strict';
/**
 * Seed script: inserts mock razorpay + crm transactions into the database.
 * Run after `npm run migrate`.
 */

require('dotenv').config();
const { seedMockData } = require('../src/ingest/seedData');
const { end } = require('../src/config/database');

async function main() {
  try {
    await seedMockData();
  } catch (err) {
    console.error('[Seed] Fatal error:', err.message);
    process.exit(1);
  } finally {
    await end();
  }
}

main();
