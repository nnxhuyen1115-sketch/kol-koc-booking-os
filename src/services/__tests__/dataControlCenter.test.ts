import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDataControlSummary } from '../dataControlCenter';

test('aggregates real creator and import states without invented values', () => {
  const summary = buildDataControlSummary({
    creators: [
      { kalodataSyncStatus: 'synced' },
      { kalodataSyncStatus: 'error' },
      { kalodataSyncStatus: 'pending' },
      { kalodataSyncStatus: 'not_found' }
    ],
    imports: [
      { totalRows: 20, errorRows: 2, status: 'Partial' },
      { totalRows: 10, errorRows: 0, status: 'Completed' }
    ],
    gmailConnected: false
  });

  assert.equal(summary.totalCreators, 4);
  assert.equal(summary.syncedCreators, 1);
  assert.equal(summary.needsReview, 3);
  assert.equal(summary.importedRows, 30);
  assert.equal(summary.importErrors, 2);
  assert.equal(summary.healthySources, 1);
  assert.equal(summary.totalSources, 3);
  assert.equal(summary.health, 'attention');
});

test('reports healthy only when every configured source is ready', () => {
  const summary = buildDataControlSummary({
    creators: [{ kalodataSyncStatus: 'synced' }],
    imports: [{ totalRows: 1, errorRows: 0, status: 'Completed' }],
    gmailConnected: true
  });

  assert.equal(summary.healthySources, 3);
  assert.equal(summary.health, 'healthy');
});
