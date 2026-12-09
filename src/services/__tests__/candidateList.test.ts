import assert from 'node:assert/strict';
import test from 'node:test';
import type { Candidate } from '../../framework/core/schema';
import { filterCandidates, parseMoneyInput, shortReason, withoutContact } from '../candidateList';
import { makeCreator } from '../../../plugins/mock';

const row = (i: number, over: Partial<Candidate> & { gmv?: number | null; contacts?: boolean } = {}): Candidate => {
  const creator = makeCreator(i);
  creator.metrics = { ...creator.metrics, gmv: over.gmv === undefined ? 10_000_000 * i : over.gmv };
  if (over.contacts === false) creator.contacts = [];
  return { id: `c${i}`, tenantId: 't', campaignId: 'x', roundNo: 1, creator, score: 50, reasons: ['GMV tốt', 'Đúng ngành'], approved: false, status: 'pending', dropReason: null, contactChannel: null, quotedPriceVnd: null, followUpCount: 0, lastContactedAt: null, lastReply: null, lastReplyId: null, needsHuman: false, updatedAt: '', ...over } as Candidate;
};

test('đọc số tiền kiểu Việt', () => {
  assert.equal(parseMoneyInput('50tr'), 50_000_000);
  assert.equal(parseMoneyInput('1,5 tỷ'), 1_500_000_000);
  assert.equal(parseMoneyInput('200k'), 200_000);
  assert.equal(parseMoneyInput('80.000.000'), 80_000_000);
  assert.equal(parseMoneyInput(''), null);
  assert.equal(parseMoneyInput('abc'), null);
});

test('lọc theo GMV tối thiểu và chỉ người đã chọn; thiếu GMV bị loại khi có ngưỡng', () => {
  const rows = [row(1), row(5, { approved: true }), row(9, { gmv: null, approved: true })];
  assert.deepEqual(filterCandidates(rows, { onlyPicked: false, minGmv: '' }).map((r) => r.id), ['c1', 'c5', 'c9']);
  assert.deepEqual(filterCandidates(rows, { onlyPicked: false, minGmv: '30tr' }).map((r) => r.id), ['c5']);
  assert.deepEqual(filterCandidates(rows, { onlyPicked: true, minGmv: '' }).map((r) => r.id), ['c5', 'c9']);
});

test('lý do ngắn và cảnh báo người chọn rồi nhưng chưa có liên hệ', () => {
  assert.equal(shortReason(row(1)), 'GMV tốt');
  assert.equal(shortReason({ reasons: [] }), '');
  const rows = [row(1, { approved: true, contacts: false }), row(2, { approved: true }), row(3, { contacts: false })];
  assert.deepEqual(withoutContact(rows).map((r) => r.id), ['c1']);
});
