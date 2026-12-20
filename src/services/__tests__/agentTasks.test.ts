import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBookingTasks, pipelineCounts } from '../agentTasks';
import type { BookingRecord } from '../../types';

const NOW = new Date(2026, 11, 20, 9);
const bk = (p: Partial<BookingRecord>) =>
  ({ bookingRecordId: 'B', creatorId: '@a', creatorName: 'A', bookingStatus: 'Accepted', trackingCode: '', castingDate: '', firstContactDate: '', shippingDate: '', receivedDate: '', plannedPostDate: '', publishedContentUrl: '', adsCode: '', ...p }) as BookingRecord;

test('chờ gửi hàng: ≥5 ngày gấp, ≥2 ngày cao, ít hơn hoặc thiếu ngày thì thường', () => {
  const t = buildBookingTasks([
    bk({ bookingRecordId: '1', castingDate: '2026-12-14' }),
    bk({ bookingRecordId: '2', castingDate: '2026-12-17' }),
    bk({ bookingRecordId: '3', castingDate: '2026-12-20' }),
    bk({ bookingRecordId: '4' })
  ], NOW);
  const by = Object.fromEntries(t.map((x) => [x.bookingId, x.priority]));
  assert.deepEqual(by, { '1': 'urgent', '2': 'high', '3': 'normal', '4': 'normal' });
  assert.equal(t[0].bookingId, '1', 'gấp lên đầu');
  assert.equal(t.find((x) => x.bookingId === '4')!.days, null, 'thiếu ngày thì không đoán độ trễ');
});

test('trễ ngày Air và giao chậm là gấp; thiếu mã vận đơn và chờ leader là cao', () => {
  const t = buildBookingTasks([
    bk({ bookingRecordId: 'a', bookingStatus: 'Waiting Content', plannedPostDate: '2026-12-15', trackingCode: 'X' }),
    bk({ bookingRecordId: 'b', bookingStatus: 'In Transit', shippingDate: '2026-12-01', trackingCode: 'Y' }),
    bk({ bookingRecordId: 'c', bookingStatus: 'In Transit', shippingDate: '2026-12-19' }),
    bk({ bookingRecordId: 'd', bookingStatus: 'Waiting Leader Approval', trackingCode: 'Z' })
  ], NOW);
  const get = (id: string) => t.find((x) => x.bookingId === id)!;
  assert.equal(get('a').kind, 'overdue-air');
  assert.equal(get('a').days, 5);
  assert.equal(get('b').kind, 'slow-delivery');
  assert.equal(get('b').priority, 'urgent');
  assert.equal(get('c').kind, 'tracking');
  assert.equal(get('c').priority, 'high');
  assert.equal(get('d').priority, 'high');
});

test('mỗi booking một việc: việc gấp nhất, vấn đề còn lại nằm ở extra; booking hoàn thành thì bỏ qua', () => {
  const t = buildBookingTasks([
    bk({ bookingRecordId: 'x', bookingStatus: 'Delivered', receivedDate: '2026-12-01', plannedPostDate: '2026-12-10' }),
    bk({ bookingRecordId: 'y', bookingStatus: 'Completed' }),
    bk({ bookingRecordId: 'z', bookingStatus: 'Posted', publishedContentUrl: 'https://v', adsCode: '' })
  ], NOW);
  assert.equal(t.filter((x) => x.bookingId === 'x').length, 1);
  assert.equal(t.find((x) => x.bookingId === 'x')!.kind, 'overdue-air');
  assert.equal(t.find((x) => x.bookingId === 'x')!.extra.length, 1);
  assert.ok(!t.some((x) => x.bookingId === 'y'));
  assert.equal(t.find((x) => x.bookingId === 'z')!.kind, 'air-data');
});

test('thanh tiến độ đếm đúng theo giai đoạn', () => {
  const c = pipelineCounts([bk({ bookingStatus: 'Accepted' }), bk({ bookingStatus: 'In Transit' }), bk({ bookingStatus: 'Posted' }), bk({ bookingStatus: 'Completed' }), bk({ bookingStatus: 'Ready to Air' })]);
  assert.deepEqual(c.map((x) => x.count), [1, 1, 1, 1, 1]);
});

test('việc đánh dấu xong hoặc hoãn thì ẩn; việc loại khác nặng hơn vẫn hiện; includeHidden vẫn trả về kèm nhãn', () => {
  const NOW = new Date('2026-12-20T09:00:00');
  const base = { bookingRecordId: 'x1', bookingStatus: 'Accepted', castingDate: '2026-12-01', creatorName: 'A', productName: '', campaignName: '', ownerPic: 'H' } as unknown as BookingRecord;
  assert.equal(buildBookingTasks([base], NOW).length, 1);
  const done = { ...base, agentTask: { doneKind: 'ship' } } as BookingRecord;
  assert.equal(buildBookingTasks([done], NOW).length, 0);
  assert.equal(buildBookingTasks([done], NOW, true)[0].hidden, 'done');
  const snoozed = { ...base, agentTask: { snoozeUntil: '2026-12-21' } } as BookingRecord;
  assert.equal(buildBookingTasks([snoozed], NOW).length, 0);
  const expired = { ...base, agentTask: { snoozeUntil: '2026-12-20' } } as BookingRecord;
  assert.equal(buildBookingTasks([expired], NOW).length, 1, 'hết hạn hoãn thì hiện lại');
  const other = { ...done, bookingStatus: 'In Transit', trackingCode: '', shippingDate: '' } as BookingRecord;
  assert.equal(buildBookingTasks([other], NOW)[0].kind, 'tracking');
});
