import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignExportFileName, campaignExportRows } from '../campaignExport';
import { makeCreator } from '../../../plugins/mock';
import type { Candidate } from '../../framework/core/schema';

const cand = (i: number, over: Partial<Candidate> = {}): Candidate => ({
  id: `c${i}`, tenantId: 't', campaignId: 'k', roundNo: 1, creator: makeCreator(i), score: 50, reasons: [], approved: true,
  status: 'pending', dropReason: null, contactChannel: null, quotedPriceVnd: null, followUpCount: 0, lastContactedAt: null,
  lastReply: null, lastReplyId: null, needsHuman: false, updatedAt: '2026-12-10T08:00:00.000Z', ...over
});

test('chỉ xuất người đã duyệt, trạng thái tiếng Việt, ngày rút gọn', () => {
  const rows = campaignExportRows([
    cand(1, { status: 'confirmed', contactChannel: 'zalo', quotedPriceVnd: 1_500_000, lastContactedAt: '2026-12-09T03:00:00.000Z', lastReply: 'ok em' }),
    cand(2, { approved: false }),
    cand(3, { status: 'no_response', dropReason: 'no_response', followUpCount: 2, needsHuman: true })
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0]['STT'], rows[0]['Trạng thái'], rows[0]['Kênh liên hệ'], rows[0]['Báo giá (VNĐ)'], rows[0]['Liên hệ lần cuối']], [1, 'Đồng ý', 'Zalo', 1_500_000, '2026-12-09']);
  assert.deepEqual([rows[1]['STT'], rows[1]['Lý do drop'], rows[1]['Cần xử lý'], rows[1]['Số lần nhắc']], [2, 'Không trả lời', 'Có', 2]);
});

test('tên file bỏ dấu, có ngày', () => {
  assert.equal(campaignExportFileName('Bám mốc Sale 12.12 & Noel · Balo', new Date(2026, 11, 10)), 'booking-Bam-moc-Sale-12-12-Noel-Balo-20261210.xlsx');
});
