'use strict';
/**
 * Database migration script.
 * Reads all SQL files from /migrations in order and executes them.
 * Safe to run multiple times (uses IF NOT EXISTS / CREATE INDEX IF NOT EXISTS).
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { query, end } = require('../src/config/database');

async function migrate() {
  const migrationsDir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  console.log(`[Migrate] Found ${files.length} migration file(s)`);

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');
    console.log(`[Migrate] Running: ${file}`);
    try {
      await query(sql);
      console.log(`[Migrate] ✓ ${file} applied`);
    } catch (err) {
      console.error(`[Migrate] ✗ ${file} failed:`, err.message);
      process.exit(1);
    }
  }

  console.log('[Migrate] All migrations applied successfully.');
  await end();
}

migrate().catch((err) => {
  console.error('[Migrate] Fatal:', err.message);
  process.exit(1);
});
