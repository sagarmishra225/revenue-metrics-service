'use strict';

const express = require('express');
const { validateDateRange } = require('../middleware/validateDateRange');
const { computeRevenue } = require('../metrics/revenueQuery');

const router = express.Router();

/**
 * Formats paise → INR string with comma-separated format.
 * e.g. 485000 → "₹4,850.00"
 */
function formatINR(amountCents) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amountCents / 100);
}

/**
 * GET /metrics/revenue/summary
 *
 * Returns the single total revenue collected for a date range.
 *
 * Query params:
 *   start  YYYY-MM-DD  (inclusive)
 *   end    YYYY-MM-DD  (inclusive)
 *
 * Example:
 *   GET /metrics/revenue/summary?start=2024-01-01&end=2024-03-31
 */
router.get('/summary', validateDateRange, async (req, res) => {
  try {
    const { startDate, endDate } = req.dateRange;

    const result = await computeRevenue({ startDate, endDate, groupBy: null });

    return res.json({
      start: startDate,
      end: endDate,
      currency: result.currency,
      total_collected_cents: result.grandTotalCents,
      total_collected_formatted: formatINR(result.grandTotalCents),
      transaction_count: result.grandTotalCount,
      canonical_statuses_counted: result.canonicalStatusesCounted,
    });
  } catch (err) {
    console.error('[/summary] Error:', err.message);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

/**
 * GET /metrics/revenue/breakdown
 *
 * Returns revenue broken down by day or week, plus a grand total.
 * grand_total_cents is ALWAYS equal to /summary total_collected_cents for the same range —
 * both are computed by the same computeRevenue() function.
 *
 * Query params:
 *   start    YYYY-MM-DD  (inclusive)
 *   end      YYYY-MM-DD  (inclusive)
 *   groupBy  'day' | 'week'  (default: 'day')
 *
 * Example:
 *   GET /metrics/revenue/breakdown?start=2024-01-01&end=2024-03-31&groupBy=week
 */
router.get('/breakdown', validateDateRange, async (req, res) => {
  try {
    const { startDate, endDate } = req.dateRange;
    const groupBy = req.query.groupBy === 'week' ? 'week' : 'day';

    const result = await computeRevenue({ startDate, endDate, groupBy });

    const breakdown = result.rows.map((row) => ({
      period: String(row.period),
      collected_cents: Number(row.collected_cents),
      collected_formatted: formatINR(Number(row.collected_cents)),
      transaction_count: Number(row.transaction_count),
    }));

    return res.json({
      start: startDate,
      end: endDate,
      group_by: groupBy,
      currency: result.currency,
      // grand_total is derived from the same computation as /summary — they ALWAYS agree
      grand_total_cents: result.grandTotalCents,
      grand_total_formatted: formatINR(result.grandTotalCents),
      grand_total_count: result.grandTotalCount,
      canonical_statuses_counted: result.canonicalStatusesCounted,
      breakdown,
    });
  } catch (err) {
    console.error('[/breakdown] Error:', err.message);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

module.exports = router;
