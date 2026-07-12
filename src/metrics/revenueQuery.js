/**
 * CANONICAL REVENUE COMPUTATION
 *
 * THIS IS THE ONE AND ONLY PLACE WHERE REVENUE IS COMPUTED.
 *
 * Both /summary and /breakdown endpoints call this function.
 * There is no other revenue calculation in this codebase.
 *
 * The duplicate guard test (test/duplicateGuard.test.js) scans all source files
 * and asserts that the revenue query pattern appears in exactly ONE file.
 * Adding a second revenue computation WILL cause that test to fail.
 */

'use strict';

const db = require('../config/database');
const { COLLECTED_STATUSES } = require('../constants/revenueStatuses');

/**
 * Compute collected revenue for a given date range.
 *
 * Uses the COLLECTED_STATUSES allow-list — only transactions with
 * canonical_status IN (allow-list) are summed. Unknown or new statuses
 * never sneak through.
 *
 * @param {object} opts
 * @param {string} opts.startDate  - ISO date string 'YYYY-MM-DD' (inclusive)
 * @param {string} opts.endDate    - ISO date string 'YYYY-MM-DD' (inclusive)
 * @param {string} [opts.groupBy]  - 'day' | 'week' | null (null = no grouping)
 * @param {string} [opts.currency] - Currency filter (default 'INR')
 * @returns {Promise<RevenueResult>}
 */
async function computeRevenue({ startDate, endDate, groupBy = null, currency = 'INR' }) {
  // Build the grouping expression
  let selectPeriod = '';
  let groupByClause = '';

  if (groupBy === 'day') {
    selectPeriod = `DATE(collected_at AT TIME ZONE 'Asia/Kolkata') AS period,`;
    groupByClause = `GROUP BY DATE(collected_at AT TIME ZONE 'Asia/Kolkata')`;
  } else if (groupBy === 'week') {
    selectPeriod = `TO_CHAR(DATE_TRUNC('week', collected_at AT TIME ZONE 'Asia/Kolkata'), 'IYYY-"W"IW') AS period,`;
    groupByClause = `GROUP BY DATE_TRUNC('week', collected_at AT TIME ZONE 'Asia/Kolkata')`;
  }

  // ALLOW-LIST: only canonical_status values in COLLECTED_STATUSES count as revenue.
  // $3, $4, ... params are expanded for the IN clause.
  const statusPlaceholders = COLLECTED_STATUSES.map((_, i) => `$${i + 3}`).join(', ');

  const sql = `
    SELECT
      ${selectPeriod}
      COALESCE(SUM(amount_cents), 0)::BIGINT   AS collected_cents,
      COUNT(*)::INT                            AS transaction_count
    FROM transactions
    WHERE
      collected_at >= $1::TIMESTAMPTZ
      AND collected_at < ($2::DATE + INTERVAL '1 day')::TIMESTAMPTZ
      AND currency = '${currency}'
      AND canonical_status IN (${statusPlaceholders})
    ${groupByClause}
    ${groupBy ? 'ORDER BY 1 ASC' : ''}
  `;

  const params = [
    `${startDate}T00:00:00+05:30`,
    endDate,
    ...COLLECTED_STATUSES,
  ];

  const result = await db.query(sql, params);

  // Grand total (always computed from the same rows)
  const grandTotalCents = result.rows.reduce(
    (sum, row) => sum + Number(row.collected_cents),
    0
  );
  const grandTotalCount = result.rows.reduce(
    (sum, row) => sum + Number(row.transaction_count),
    0
  );

  return {
    startDate,
    endDate,
    currency,
    canonicalStatusesCounted: [...COLLECTED_STATUSES],
    grandTotalCents,
    grandTotalCount,
    rows: result.rows,
  };
}

module.exports = { computeRevenue };
