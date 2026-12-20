import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReport, periodOf, reportFileName, reportSheets } from '../bookingReport';
import type { BookingRecord } from '../../types';

const NOW = new Date(2026, 11, 20, 9); // chủ nhật 20/12/2026
const bk = (p: Partial<BookingRecord>) =>
  ({ bookingRecordId: 'B', creatorId: '@a', creatorName: 'A', ownerPic: 'Huyền', productName: 'Balo', campaignName: 'Sale', bookingStatus: 'Accepted', trackingCode: '', castingDate: '', firstContactDate: '', shippingDate: '', receivedDate: '', plannedPostDate: '', actualPostDate: '', publishedContentUrl: '', adsCode: '', ...p }) as BookingRecord;

test('kỳ tuần chạy thứ 2 → chủ nhật; chủ nhật vẫn thuộc tuần của thứ 2 trước đó; lùi một tuần', () => {
  const w = periodOf('week', NOW);
  assert.equal(w.start.getDate(), 14);
  assert.equal(w.end.getDate(), 20);
  assert.equal(periodOf('week', NOW, -1).start.getDate(), 7);
  const m = periodOf('month', NOW);
  assert.equal(m.start.getDate(), 1);
  assert.equal(m.end.getDate(), 31);
  assert.equal(periodOf('month', NOW, -1).end.getMonth(), 10);
});

test('đếm booking mới, gửi hàng, Air theo ngày trong kỳ; so với kỳ trước; booking không có ngày không vào kỳ nào', () => {
  const bookings = [
    bk({ bookingRecordId: '1', castingDate: '2026-12-15', shippingDate: '2026-12-16', bookingStatus: 'In Transit', trackingCode: 'X' }),
    bk({ bookingRecordId: '2', castingDate: '2026-12-16', actualPostDate: '2026-12-19', bookingStatus: 'Posted', ordersAfter15Days: 4 }),
    bk({ bookingRecordId: '3', castingDate: '2026-12-08' }),
    bk({ bookingRecordId: '4' })
  ];
  const r = buildReport(bookings, 'week', NOW, 0, NOW);
  assert.deepEqual([r.now.created, r.now.shipped, r.now.aired, r.now.orders], [2, 1, 1, 4]);
  assert.equal(r.before.created, 1);
  assert.deepEqual(r.cohort, { shippedPct: 100, airedPct: 50 });
  assert.equal(r.byOwner[0].name, 'Huyền');
  assert.equal(r.byOwner[0].created, 2);
  assert.ok(r.insights.some((s) => /Chốt 2 booking mới \(\+1 so với tuần trước\)/.test(s)));
});

test('kỳ không có dữ liệu thì nhận xét nói thiếu ngày chứ không bịa số', () => {
  const r = buildReport([bk({})], 'month', NOW, 0, NOW);
  assert.equal(r.now.created, 0);
  assert.equal(r.cohort, null);
  assert.match(r.insights[0], /chưa ghi nhận booking nào có ngày/);
});

test('file Excel: tên file, các sheet và chi tiết chỉ gồm booking có ngày trong kỳ', () => {
  const bookings = [bk({ bookingRecordId: '1', castingDate: '2026-12-15' }), bk({ bookingRecordId: '2', castingDate: '2026-10-01' })];
  const r = buildReport(bookings, 'week', NOW, 0, NOW);
  assert.equal(reportFileName(r.period), 'bao-cao-booking-tuan-20261214.xlsx');
  const sheets = reportSheets(r, bookings, NOW);
  assert.deepEqual(sheets.map((s) => s.name), ['Tổng quan', 'Theo người phụ trách', 'Theo sản phẩm', 'Theo campaign', 'Chi tiết booking', 'Việc tồn đọng']);
  const detail = sheets.find((s) => s.name === 'Chi tiết booking')!;
  assert.equal(detail.rows.length, 2, 'một dòng tiêu đề + một booking trong kỳ');
  assert.equal(detail.rows[1][0], '1');
});

test('nhận xét cảnh báo booking đã Air/gửi hàng nhưng thiếu ngày; file xlsx ghi và đọc lại đủ sheet', async () => {
  const XLSX = await import('xlsx');
  const bookings = [bk({ bookingRecordId: '1', bookingStatus: 'Posted', castingDate: '2026-12-15' }), bk({ bookingRecordId: '2', bookingStatus: 'In Transit', castingDate: '2026-12-16' })];
  const r = buildReport(bookings, 'week', NOW, 0, NOW);
  assert.ok(r.insights.some((s) => /1 booking đã Air chưa có ngày Air thực tế và 2 booking đã gửi hàng chưa có ngày gửi/.test(s)));
  const wb = XLSX.utils.book_new();
  for (const sh of reportSheets(r, bookings, NOW)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sh.rows), sh.name.slice(0, 31));
  const back = XLSX.read(XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' }), { type: 'buffer' });
  assert.deepEqual(back.SheetNames, ['Tổng quan', 'Theo người phụ trách', 'Theo sản phẩm', 'Theo campaign', 'Chi tiết booking', 'Việc tồn đọng']);
  assert.equal(XLSX.utils.sheet_to_json(back.Sheets['Chi tiết booking'], { header: 1 }).length, 3);
});
