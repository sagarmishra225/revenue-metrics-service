'use strict';

/**
 * Validates query params for date-range endpoints.
 * Ensures `start` and `end` are present and are valid ISO dates (YYYY-MM-DD).
 */
function validateDateRange(req, res, next) {
  const { start, end } = req.query;

  if (!start || !end) {
    return res.status(400).json({
      error: 'MISSING_DATE_RANGE',
      message: 'Both `start` and `end` query parameters are required (YYYY-MM-DD)',
    });
  }

  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRe.test(start) || !dateRe.test(end)) {
    return res.status(400).json({
      error: 'INVALID_DATE_FORMAT',
      message: '`start` and `end` must be in YYYY-MM-DD format',
    });
  }

  const startDate = new Date(start);
  const endDate = new Date(end);

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return res.status(400).json({
      error: 'INVALID_DATE',
      message: '`start` or `end` is not a valid calendar date',
    });
  }

  if (startDate > endDate) {
    return res.status(400).json({
      error: 'DATE_RANGE_INVALID',
      message: '`start` must be on or before `end`',
    });
  }

  // Attach parsed values for downstream use
  req.dateRange = { startDate: start, endDate: end };
  next();
}

module.exports = { validateDateRange };
