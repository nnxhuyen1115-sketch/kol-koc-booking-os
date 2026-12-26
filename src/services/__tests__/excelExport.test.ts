import assert from 'node:assert/strict';
import test from 'node:test';
import type { BookingRecord } from '../../types';
import { bookingSummary, buildBookingWorkbook } from '../../utils/bookingExport';
import { buildReport } from '../bookingReport';
import { buildReportWorkbook } from '../bookingReportExcel';
import { buildCampaignWorkbook, campaignSummary } from '../campaignExcel';

const NOW = new Date(2026, 11, 23, 10, 0, 0);
const bk = (o: Partial<BookingRecord>) => ({ bookingRecordId: 'x', ownerPic: 'Huyền', creatorId: '@a', creatorName: 'A', productName: 'Balo', campaignName: 'Tết', castingDate: '21/12/2026', shippingDate: '', actualPostDate: '', receivedDate: '', ordersAfter15Days: null, bookingStatus: 'Accepted', gmv: '', quote: '', ...o }) as BookingRecord;
const data = [
  bk({ bookingRecordId: '1', bookingStatus: 'Posted', actualPostDate: '22/12/2026', shippingDate: '15/12/2026', ordersAfter15Days: 12 }),
  bk({ bookingRecordId: '2', creatorId: '@b', ownerPic: 'Minh', bookingStatus: 'In Transit', shippingDate: '20/12/2026' }),
  bk({ bookingRecordId: '3', creatorId: '@c', bookingStatus: 'Accepted', castingDate: '01/12/2026' })
];

test('tổng hợp booking cho biểu đồ: đếm đúng trạng thái, người phụ trách, tuần', () => {
  const s = bookingSummary(data, NOW);
  assert.equal(s.total, 3);
  assert.equal(s.creators, 3);
  assert.equal(s.aired, 1);
  assert.equal(s.shipped, 2);
  assert.equal(s.orders, 12);
  assert.equal(s.byStatus.find((x) => x.status === 'Posted')!.count, 1);
  assert.deepEqual(s.byOwner[0], ['Huyền', 2]);
  assert.equal(s.weeks.length, 8);
  assert.equal(s.weeks.reduce((n, w) => n + w.count, 0), 3, 'cả 3 booking đều rơi vào 8 tuần gần nhất');
});

test('file Excel booking: có đủ sheet, tiêu đề tô màu, trạng thái có màu, thanh dữ liệu', async () => {
  const wb = await buildBookingWorkbook(data, 'Demo', NOW);
  assert.deepEqual(wb.worksheets.map((w) => w.name), ['Tổng quan', 'Biểu đồ', 'Booking']);
  const sheet = wb.getWorksheet('Booking')!;
  assert.equal(sheet.getCell('A1').fill?.type, 'pattern');
  const header = sheet.getCell('A1').fill as { fgColor?: { argb?: string } };
  assert.equal(header.fgColor?.argb, 'FFE11D48');
  const statusCol = sheet.getRow(1).values as string[];
  const idx = statusCol.indexOf('Trạng thái');
  const posted = sheet.getRow(2).getCell(idx);
  assert.equal(posted.value, 'Đã Air');
  assert.equal((posted.fill as { fgColor?: { argb?: string } }).fgColor?.argb, 'FFDCFCE7');
  const buf = await wb.xlsx.writeBuffer();
  assert.ok(buf.byteLength > 5000);
});

test('file Excel báo cáo và campaign tạo được, đủ sheet', async () => {
  const report = buildReport(data, 'week', NOW, 0, NOW);
  const wb = await buildReportWorkbook(report, data, NOW);
  assert.equal(wb.worksheets.length, 7);
  assert.ok(wb.worksheets.some((w) => w.name === 'Việc tồn đọng'));
  assert.equal(campaignSummary([]).total, 0);
  const c = await buildCampaignWorkbook([], 'Tết', 20, NOW);
  assert.deepEqual(c.worksheets.map((w) => w.name), ['Tổng quan', 'Biểu đồ', 'Booking']);
});

test('báo cáo Word: tạo được file .docx hợp lệ, có tiêu đề, bảng và nhận xét', async () => {
  const { Packer } = await import('docx');
  const { buildReportDoc, reportDocFileName } = await import('../bookingReportDoc');
  const report = buildReport(data, 'week', NOW, 0, NOW);
  const buf = await Packer.toBuffer(buildReportDoc(report, data, 'Demo', NOW));
  assert.equal(buf.subarray(0, 2).toString(), 'PK', 'file docx là zip');
  const JSZip = (await import('jszip')).default;
  const xml = await (await JSZip.loadAsync(buf)).file('word/document.xml')!.async('string');
  assert.match(xml, /BÁO CÁO BOOKING/);
  assert.match(xml, /Kết quả trong kỳ/);
  assert.ok(xml.includes(report.insights[0].slice(0, 20)));
  assert.match(reportDocFileName(report), /^bao-cao-booking-tuan-\d+\.docx$/);
});
