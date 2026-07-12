/**
 * CANONICAL REVENUE STATUS DEFINITIONS
 *
 * This file is the single source of truth for what counts as "collected" revenue.
 *
 * DESIGN DECISION — Allow-list (not exclusion-list):
 *   We define which statuses ARE collected, not which ones AREN'T.
 *   An exclusion list silently lets new or unexpected statuses through as revenue.
 *   With an allow-list, any unknown status defaults to NOT collected automatically.
 *
 * If a new source system introduces a new status (e.g. "settled"),
 * it is IGNORED from revenue until explicitly added here.
 */

'use strict';

/**
 * Canonical status enum — every transaction is normalized to one of these.
 */
const CANONICAL_STATUS = Object.freeze({
  COLLECTED: 'COLLECTED', // Money is confirmed in hand
  PENDING:   'PENDING',   // Payment in progress, not yet settled
  FAILED:    'FAILED',    // Payment attempt failed
  VOIDED:    'VOIDED',    // Payment was cancelled/voided before settlement
  REFUNDED:  'REFUNDED',  // Payment was reversed after settlement
});

/**
 * ALLOW-LIST: only these canonical statuses contribute to "revenue collected".
 * This list should be the ONLY place in the codebase that defines what counts.
 *
 * The duplicate guard test (test/duplicateGuard.test.js) enforces this.
 */
const COLLECTED_STATUSES = Object.freeze([CANONICAL_STATUS.COLLECTED]);

/**
 * Maps each source-system raw status string → canonical status.
 *
 * Sources:
 *   stripe        — succeeded, requires_payment_method, canceled, requires_action
 *   razorpay_mock — captured, failed, refunded
 *   crm_mock      — completed, voided, pending
 *
 * Any status NOT in this map → 'UNKNOWN', which is treated as NOT collected.
 */
const SOURCE_STATUS_MAP = Object.freeze({
  // ── Stripe ──────────────────────────────────────────────────────────────
  succeeded:                  CANONICAL_STATUS.COLLECTED,
  paid:                       CANONICAL_STATUS.COLLECTED,
  requires_payment_method:    CANONICAL_STATUS.FAILED,
  requires_action:            CANONICAL_STATUS.PENDING,
  requires_confirmation:      CANONICAL_STATUS.PENDING,
  processing:                 CANONICAL_STATUS.PENDING,
  canceled:                   CANONICAL_STATUS.VOIDED,  // Stripe spelling

  // ── Razorpay (mock) ─────────────────────────────────────────────────────
  captured:                   CANONICAL_STATUS.COLLECTED,
  failed:                     CANONICAL_STATUS.FAILED,
  refunded:                   CANONICAL_STATUS.REFUNDED,
  reversed:                   CANONICAL_STATUS.REFUNDED,
  created:                    CANONICAL_STATUS.PENDING,

  // ── CRM Mock source ─────────────────────────────────────────────────────
  completed:                  CANONICAL_STATUS.COLLECTED,
  voided:                     CANONICAL_STATUS.VOIDED,
  cancelled:                  CANONICAL_STATUS.VOIDED,  // British spelling
  pending:                    CANONICAL_STATUS.PENDING,
  declined:                   CANONICAL_STATUS.FAILED,
  chargeback:                 CANONICAL_STATUS.REFUNDED,
});

/**
 * Normalize a raw source status string to its canonical form.
 * Returns 'UNKNOWN' if the status is not in the map — which means NOT collected.
 *
 * @param {string} rawStatus - Raw status from source system
 * @returns {string} Canonical status
 */
function normalize(rawStatus) {
  if (typeof rawStatus !== 'string') return 'UNKNOWN';
  return SOURCE_STATUS_MAP[rawStatus.toLowerCase().trim()] || 'UNKNOWN';
}

/**
 * Returns true if a canonical status counts towards revenue collected.
 *
 * @param {string} canonicalStatus
 * @returns {boolean}
 */
function isCollected(canonicalStatus) {
  return COLLECTED_STATUSES.includes(canonicalStatus);
}

module.exports = {
  CANONICAL_STATUS,
  COLLECTED_STATUSES,
  SOURCE_STATUS_MAP,
  normalize,
  isCollected,
};
