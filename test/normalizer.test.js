'use strict';

/**
 * Tests for the canonical status normalizer.
 * Verifies that every source-system status maps to the correct canonical value,
 * and that unknown statuses default to 'UNKNOWN' (not collected).
 */

const { expect } = require('chai');
const { normalize, isCollected, COLLECTED_STATUSES } = require('../src/constants/revenueStatuses');

describe('revenueStatuses — normalize()', () => {
  // ── Collected statuses ──────────────────────────────────────────────────────
  describe('COLLECTED statuses', () => {
    [
      { source: 'stripe',        status: 'succeeded',  expected: 'COLLECTED' },
      { source: 'stripe',        status: 'paid',       expected: 'COLLECTED' },
      { source: 'razorpay_mock', status: 'captured',   expected: 'COLLECTED' },
      { source: 'crm_mock',      status: 'completed',  expected: 'COLLECTED' },
    ].forEach(({ source, status, expected }) => {
      it(`[${source}] "${status}" → ${expected}`, () => {
        expect(normalize(status)).to.equal(expected);
      });
    });
  });

  // ── Non-collected statuses ──────────────────────────────────────────────────
  describe('Non-collected statuses', () => {
    [
      { status: 'pending',                  expected: 'PENDING'  },
      { status: 'processing',               expected: 'PENDING'  },
      { status: 'requires_action',          expected: 'PENDING'  },
      { status: 'requires_confirmation',    expected: 'PENDING'  },
      { status: 'created',                  expected: 'PENDING'  },
      { status: 'failed',                   expected: 'FAILED'   },
      { status: 'declined',                 expected: 'FAILED'   },
      { status: 'requires_payment_method',  expected: 'FAILED'   },
      { status: 'voided',                   expected: 'VOIDED'   },
      { status: 'cancelled',                expected: 'VOIDED'   },
      { status: 'canceled',                 expected: 'VOIDED'   },
      { status: 'refunded',                 expected: 'REFUNDED' },
      { status: 'reversed',                 expected: 'REFUNDED' },
      { status: 'chargeback',               expected: 'REFUNDED' },
    ].forEach(({ status, expected }) => {
      it(`"${status}" → ${expected} (not collected)`, () => {
        expect(normalize(status)).to.equal(expected);
      });
    });
  });

  // ── Allow-list safety: unknown statuses must NOT count as collected ──────────
  describe('Unknown statuses (allow-list safety)', () => {
    const unknownStatuses = ['settled', 'authorized', 'cleared', 'bounced', 'disputed', '', null, undefined, 42];

    unknownStatuses.forEach((status) => {
      it(`unknown status "${status}" → UNKNOWN (NOT collected)`, () => {
        const result = normalize(status);
        expect(result).to.equal('UNKNOWN');
        expect(isCollected(result)).to.be.false;
      });
    });
  });
});

describe('revenueStatuses — isCollected()', () => {
  it('returns true only for statuses in COLLECTED_STATUSES', () => {
    expect(isCollected('COLLECTED')).to.be.true;
    expect(isCollected('PENDING')).to.be.false;
    expect(isCollected('FAILED')).to.be.false;
    expect(isCollected('VOIDED')).to.be.false;
    expect(isCollected('REFUNDED')).to.be.false;
    expect(isCollected('UNKNOWN')).to.be.false;
  });

  it('COLLECTED_STATUSES is frozen (immutable)', () => {
    expect(Object.isFrozen(COLLECTED_STATUSES)).to.be.true;
  });
});
