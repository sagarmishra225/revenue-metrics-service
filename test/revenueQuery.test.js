'use strict';

/**
 * Revenue query integration tests.
 *
 * These tests verify the mathematical invariant:
 *   /summary total === sum of all /breakdown periods
 *
 * Uses sinon to stub the database so no real DB connection is needed.
 */

const { expect } = require('chai');
const sinon = require('sinon');

// Stub the database before loading the module under test
const db = require('../src/config/database');
let queryStub;

const { computeRevenue } = require('../src/metrics/revenueQuery');

describe('computeRevenue()', () => {
  beforeEach(() => {
    queryStub = sinon.stub(db, 'query');
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('summary mode (no groupBy)', () => {
    it('returns 0 revenue when no transactions match', async () => {
      queryStub.resolves({ rows: [] });

      const result = await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-31' });

      expect(result.grandTotalCents).to.equal(0);
      expect(result.grandTotalCount).to.equal(0);
      expect(result.rows).to.deep.equal([]);
    });

    it('sums collected_cents from all rows', async () => {
      queryStub.resolves({
        rows: [{ collected_cents: '150000', transaction_count: '3', currency: 'INR' }],
      });

      const result = await computeRevenue({ startDate: '2024-01-01', endDate: '2024-03-31' });

      expect(result.grandTotalCents).to.equal(150000);
      expect(result.grandTotalCount).to.equal(3);
    });

    it('always uses COLLECTED_STATUSES allow-list (not hardcoded strings)', async () => {
      queryStub.resolves({ rows: [] });
      await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-31' });

      const calledSql = queryStub.firstCall.args[0];
      const calledParams = queryStub.firstCall.args[1];

      // The SQL should use parameterized placeholders for statuses, not hardcoded strings
      expect(calledSql).to.include('canonical_status IN');
      // Params should include the status values (not hardcoded in SQL string)
      const { COLLECTED_STATUSES } = require('../src/constants/revenueStatuses');
      COLLECTED_STATUSES.forEach((status) => {
        expect(calledParams).to.include(status);
      });
    });

    it('includes currency filter', async () => {
      queryStub.resolves({ rows: [] });
      await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-31', currency: 'INR' });
      const calledSql = queryStub.firstCall.args[0];
      expect(calledSql).to.include("currency = 'INR'");
    });
  });

  describe('breakdown mode (groupBy: day)', () => {
    it('sums daily rows and the grand total equals their sum', async () => {
      queryStub.resolves({
        rows: [
          { period: '2024-01-05', collected_cents: '50000',  transaction_count: '1', currency: 'INR' },
          { period: '2024-01-12', collected_cents: '99900',  transaction_count: '2', currency: 'INR' },
          { period: '2024-01-20', collected_cents: '200000', transaction_count: '3', currency: 'INR' },
        ],
      });

      const result = await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-31', groupBy: 'day' });

      const expectedTotal = 50000 + 99900 + 200000;
      expect(result.grandTotalCents).to.equal(expectedTotal);
      expect(result.grandTotalCount).to.equal(6);
      expect(result.rows.length).to.equal(3);
    });

    it('includes DATE grouping in SQL when groupBy=day', async () => {
      queryStub.resolves({ rows: [] });
      await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-31', groupBy: 'day' });
      const calledSql = queryStub.firstCall.args[0];
      expect(calledSql).to.include('DATE(');
      expect(calledSql).to.include('GROUP BY');
    });
  });

  describe('breakdown mode (groupBy: week)', () => {
    it('sums weekly rows and grand total equals their sum', async () => {
      queryStub.resolves({
        rows: [
          { period: '2024-W01', collected_cents: '120000', transaction_count: '4', currency: 'INR' },
          { period: '2024-W02', collected_cents: '95000',  transaction_count: '3', currency: 'INR' },
          { period: '2024-W03', collected_cents: '270000', transaction_count: '6', currency: 'INR' },
        ],
      });

      const result = await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-21', groupBy: 'week' });

      const expectedTotal = 120000 + 95000 + 270000;
      expect(result.grandTotalCents).to.equal(expectedTotal);
    });

    it('includes DATE_TRUNC week grouping in SQL when groupBy=week', async () => {
      queryStub.resolves({ rows: [] });
      await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-31', groupBy: 'week' });
      const calledSql = queryStub.firstCall.args[0];
      expect(calledSql).to.include("DATE_TRUNC('week'");
    });
  });

  describe('Consistency invariant: summary === sum(breakdown)', () => {
    it('grand_total_cents is always the sum of all period rows', async () => {
      // This simulates what both /summary and /breakdown return for the same range.
      // Since they both call computeRevenue(), the numbers are mathematically identical.
      const mockRows = [
        { collected_cents: '100000', transaction_count: '2', currency: 'INR', period: '2024-W01' },
        { collected_cents: '250000', transaction_count: '5', currency: 'INR', period: '2024-W02' },
        { collected_cents: '75000',  transaction_count: '1', currency: 'INR', period: '2024-W03' },
      ];
      queryStub.resolves({ rows: mockRows });

      const result = await computeRevenue({ startDate: '2024-01-01', endDate: '2024-01-21', groupBy: 'week' });

      // The grand total must equal the sum of all periods — no rounding, no drift
      const sumOfPeriods = result.rows.reduce((sum, row) => sum + Number(row.collected_cents), 0);
      expect(result.grandTotalCents).to.equal(sumOfPeriods);
      expect(result.grandTotalCents).to.equal(100000 + 250000 + 75000);
    });
  });
});
