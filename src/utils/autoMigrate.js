'use strict';
/**
 * Auto-migration: runs all pending SQL migrations on startup.
 * Safe to call multiple times — all migrations use IF NOT EXISTS.
 * This ensures Render deployments work out of the box without manual shell access.
 */

const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');

async function runMigrations() {
  const migrationsDir = path.join(__dirname, '..', '..', 'migrations');

  if (!fs.existsSync(migrationsDir)) {
    console.log('[AutoMigrate] No migrations directory found, skipping.');
    return;
  }

  const files = fs.readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    try {
      await query(sql);
      console.log(`[AutoMigrate] ✓ ${file}`);
    } catch (err) {
      // Log but don't crash — migration may already be applied
      console.warn(`[AutoMigrate] ⚠ ${file}: ${err.message}`);
    }
  }
}

module.exports = { runMigrations };
