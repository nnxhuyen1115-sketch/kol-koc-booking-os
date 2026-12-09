import assert from 'node:assert/strict';
import test from 'node:test';
import type { SuggestionView } from '../campaignCalendar';
import { defaultMonth, droppedCount, EMPTY_PROGRESS, monthOptions, waitingFor } from '../bookingStart';

test('tháng mặc định: đầu tháng giữ tháng này, từ ngày 20 sang tháng kế', () => {
  assert.equal(defaultMonth(new Date(2026, 11, 9)), '2026-12');
  assert.equal(defaultMonth(new Date(2026, 11, 20)), '2027-01');
  assert.equal(defaultMonth(new Date(2026, 5, 30)), '2026-07');
});

test('12 tháng từ tháng hiện tại, kèm mốc mùa vụ của công ty', () => {
  const cal = [{ name: 'Sale 12.12 & Noel 2026', peakDate: '2026-12-12' }, { name: 'Tết 2027', peakDate: '2027-01-20' }] as SuggestionView[];
  const opts = monthOptions(new Date(2026, 11, 9), cal);
  assert.equal(opts.length, 12);
  assert.equal(opts[0].value, '2026-12');
  assert.deepEqual(opts[0].events, ['Sale 12.12 & Noel 2026']);
  assert.equal(opts[1].label, 'Tháng 1/2027');
  assert.deepEqual(opts[2].events, []);
  assert.equal(opts[11].value, '2027-11');
});

test('việc đang chờ bạn theo trạng thái và vai trò', () => {
  const approver = { isApprover: true, canWrite: true };
  const viewer = { isApprover: false, canWrite: false };
  assert.equal(waitingFor({ status: 'SUGGESTED' }, EMPTY_PROGRESS, approver), 'Chờ bạn duyệt đề xuất');
  assert.equal(waitingFor({ status: 'SUGGESTED' }, EMPTY_PROGRESS, viewer), 'Chờ người duyệt đề xuất');
  assert.equal(waitingFor({ status: 'LIST_REVIEW' }, EMPTY_PROGRESS, approver), 'Chờ bạn duyệt danh sách KOC');
  assert.equal(waitingFor({ status: 'BOOKING' }, { ...EMPTY_PROGRESS, needsHuman: 2 }, approver), '2 phản hồi cần bạn xử lý');
  assert.equal(waitingFor({ status: 'BOOKING' }, EMPTY_PROGRESS, approver), null);
  assert.equal(waitingFor({ status: 'DONE' }, EMPTY_PROGRESS, approver), null);
});

test('drop = không trả lời + vượt ngân sách + từ chối', () => {
  assert.equal(droppedCount({ ...EMPTY_PROGRESS, noResponse: 3, overBudget: 2, declined: 1, confirmed: 9 }), 6);
});
