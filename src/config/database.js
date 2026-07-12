'use strict';

const { Pool } = require('pg');
require('dotenv').config();

/**
 * Supabase Postgres connection pool — lazily initialized on first use.
 * This allows the module to be required in tests without DATABASE_URL set;
 * the pool is only created when an actual query is made.
 */
let _pool = null;

function getPool() {
  if (_pool) return _pool;
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is required');
  }
  _pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production'
      ? { rejectUnauthorized: false }
      : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
  _pool.on('error', (err) => {
    console.error('[DB] Unexpected error on idle client:', err.message);
  });
  return _pool;
}

/**
 * Execute a query against the pool.
 * @param {string} text  - SQL query string
 * @param {Array}  params - Query parameters
 * @returns {Promise<import('pg').QueryResult>}
 */
async function query(text, params) {
  const pool = getPool();
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  if (process.env.LOG_QUERIES === 'true') {
    console.debug(`[DB] query: ${text} | duration: ${duration}ms | rows: ${res.rowCount}`);
  }
  return res;
}

/**
 * Get a client from the pool (for transactions).
 */
async function getClient() {
  return getPool().connect();
}

/**
 * End the pool — used in scripts after work is done.
 */
async function end() {
  if (_pool) {
    await _pool.end();
    _pool = null;
  }
}

// Expose pool accessor for scripts that need direct pool access
Object.defineProperty(module.exports, 'pool', { get: getPool });

module.exports = { query, getClient, end };
