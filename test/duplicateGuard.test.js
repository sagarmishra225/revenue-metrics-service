'use strict';

/**
 * DUPLICATE COMPUTATION GUARD
 *
 * This test enforces a critical architectural invariant:
 *   There must be EXACTLY ONE place in the src/ directory that
 *   computes revenue using the canonical allow-list.
 *
 * The canonical revenue computation lives in:
 *   src/metrics/revenueQuery.js
 *
 * If someone adds a second revenue computation anywhere else in src/,
 * this test will FAIL — alerting the team before the drift goes unnoticed.
 *
 * What we scan for:
 *   The string 'COLLECTED_STATUSES' used inside a SQL query (i.e. alongside 'canonical_status')
 *   — this uniquely identifies a revenue computation.
 */

const fs = require('fs');
const path = require('path');
const { expect } = require('chai');

function getAllJsFiles(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getAllJsFiles(fullPath, files);
    } else if (entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('Duplicate Computation Guard', () => {
  const srcDir = path.join(__dirname, '..', 'src');
  const canonicalComputationFile = path.normalize(
    path.join(__dirname, '..', 'src', 'metrics', 'revenueQuery.js')
  );

  let filesWithRevenueComputation;

  before(() => {
    const allFiles = getAllJsFiles(srcDir);

    // A file is performing revenue computation if it:
    //   1. References COLLECTED_STATUSES (the allow-list)
    //   2. AND contains a SQL query referencing canonical_status
    // Both conditions together uniquely identify a revenue computation.
    filesWithRevenueComputation = allFiles.filter((filePath) => {
      const content = fs.readFileSync(filePath, 'utf8');
      const usesAllowList = content.includes('COLLECTED_STATUSES');
      const hasSqlQuery = content.includes('canonical_status');
      return usesAllowList && hasSqlQuery;
    });
  });

  it('should have EXACTLY ONE file performing revenue computation', () => {
    const relativePaths = filesWithRevenueComputation.map((f) =>
      path.relative(path.join(__dirname, '..'), f)
    );

    expect(filesWithRevenueComputation.length).to.equal(
      1,
      `Expected exactly 1 file with revenue computation, found ${filesWithRevenueComputation.length}:\n` +
      relativePaths.map((p) => `  - ${p}`).join('\n') + '\n' +
      'If you need a second revenue metric, extend computeRevenue() in src/metrics/revenueQuery.js instead.'
    );
  });

  it('the revenue computation should be in src/metrics/revenueQuery.js', () => {
    if (filesWithRevenueComputation.length === 1) {
      expect(path.normalize(filesWithRevenueComputation[0])).to.equal(
        canonicalComputationFile,
        'Revenue computation must live in src/metrics/revenueQuery.js'
      );
    }
  });

  it('revenueStatuses constants file should NOT contain SQL queries (constants only)', () => {
    const constantsFile = path.join(srcDir, 'constants', 'revenueStatuses.js');
    const content = fs.readFileSync(constantsFile, 'utf8');
    // The constants file defines the allow-list but should NOT run SQL
    expect(content).to.not.include('SELECT', 'revenueStatuses.js should not contain SQL SELECT statements');
    expect(content).to.not.include('FROM transactions', 'revenueStatuses.js should not query the database');
  });
});
