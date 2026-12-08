import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDay, runAgentChecks, todoList } from '../agentChecks';
import type { BookingRecord, Creator } from '../../types';

const NOW = new Date(2026, 11, 8, 10);
const creator = (p: { zalo?: string; email?: string; gmv?: number; followers?: number; username?: string }) =>
  ({ id: p.username ?? 'x', username: p.username ?? 'x', contact: { zalo: p.zalo, email: p.email }, metrics: { gmv30D: p.gmv ?? 0, followers: p.followers ?? 0 } }) as unknown as Creator;
const booking = (p: Partial<BookingRecord>) =>
  ({ bookingStatus: 'Accepted', trackingCode: '', shippingDate: '', plannedPostDate: '', publishedContentUrl: '', adsCode: '', ...p }) as BookingRecord;
const find = (checks: ReturnType<typeof runAgentChecks>, id: string, label: string) => checks.find((c) => c.id === id)!.findings.find((f) => f.label === label)!;

test('parseDay: ISO, dd/mm/yyyy, dd/mm (năm hiện tại); không đọc được → null', () => {
  assert.equal(parseDay('2026-12-01', NOW)?.getDate(), 1);
  assert.equal(parseDay('05/11/2026', NOW)?.getMonth(), 10);
  assert.equal(parseDay('5/11', NOW)?.getFullYear(), 2026);
  assert.equal(parseDay('tuần sau', NOW), null);
  assert.equal(parseDay('', NOW), null);
});

test('agent kiểm tra: đếm đúng trên dữ liệu thật, thiếu ngày thì báo thiếu chứ không đoán', () => {
  const creators = [creator({ zalo: '090', gmv: 1 }), creator({}), creator({ email: 'a@b.vn', followers: 10 })];
  const bookings = [
    booking({ bookingStatus: 'Shipping Pending' }),
    booking({ bookingStatus: 'In Transit', trackingCode: 'GH1', shippingDate: '2026-11-20' }),
    booking({ bookingStatus: 'In Transit' }),
    booking({ bookingStatus: 'Waiting Content', trackingCode: 'GH2', plannedPostDate: '01/12/2026' }),
    booking({ bookingStatus: 'Waiting Leader Approval', trackingCode: 'GH3', plannedPostDate: '2026-12-20' }),
    booking({ bookingStatus: 'Posted', publishedContentUrl: 'https://v', adsCode: '' }),
    booking({ bookingStatus: 'Completed', publishedContentUrl: '', adsCode: 'X' })
  ];
  const checks = runAgentChecks(creators, bookings, NOW);
  assert.equal(find(checks, 'creator-data', 'Thiếu Zalo/SĐT/email').count, 1);
  assert.equal(find(checks, 'creator-data', 'Thiếu GMV và follower').count, 1);
  assert.equal(find(checks, 'shipping', 'Chờ gửi hàng').count, 1);
  assert.equal(find(checks, 'shipping', 'Đã gửi nhưng thiếu mã vận đơn').count, 1);
  assert.equal(find(checks, 'shipping', 'Giao quá 7 ngày').count, 1);
  assert.match(checks.find((c) => c.id === 'shipping')!.note ?? '', /1 đơn đang giao chưa có ngày gửi/);
  assert.equal(find(checks, 'content', 'Đã nhận hàng, chờ video').count, 1);
  assert.equal(find(checks, 'content', 'Chờ leader duyệt').count, 1);
  assert.equal(find(checks, 'content', 'Trễ ngày Air dự kiến').count, 1);
  assert.equal(find(checks, 'air-data', 'Thiếu link video Air').count, 1);
  assert.equal(find(checks, 'air-data', 'Thiếu code Ads').count, 1);
  assert.equal(find(checks, 'report', 'Tỷ lệ Air (%)').count, 29);

  const todos = todoList(checks);
  assert.ok(todos.every((t) => t.finding.tone === 'todo' && t.finding.count > 0));
  assert.ok(!todos.some((t) => t.finding.label === 'Tổng booking'), 'số liệu thông tin không phải việc cần làm');
});

test('agent kiểm tra: GMV chỉ có trong booking (dạng chữ) vẫn tính là có số liệu', () => {
  const checks = runAgentChecks([creator({ username: 'linh.chau' }), creator({ username: 'nam' })], [booking({ creatorId: '@Linh.Chau', gmv: '120,5 triệu' })], NOW);
  assert.equal(find(checks, 'creator-data', 'Thiếu GMV và follower').count, 1);
});

test('agent kiểm tra: không có dữ liệu → không có việc cần làm, không bịa số', () => {
  const checks = runAgentChecks([], [], NOW);
  assert.equal(todoList(checks).length, 0);
  assert.ok(checks.every((c) => c.findings.every((f) => f.count === 0)));
});
