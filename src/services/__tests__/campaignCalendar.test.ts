import assert from 'node:assert/strict';
import test from 'node:test';
import { suggestCampaigns } from '../../framework/core/campaign/suggest';
import { DEFAULT_SEASONAL_CALENDAR } from '../../framework/core/config/tenantConfig';
import { buildCampaignCalendar, eventKeyFor, startingWithin, timingOf, validateEvent } from '../campaignCalendar';

const today = new Date(2026, 11, 8); // 08/12/2026
const all = suggestCampaigns(new Date(Date.UTC(2026, 11, 8)), { seasonalCalendar: DEFAULT_SEASONAL_CALENDAR }, { min: 0.7, max: 0.8, source: 'config', sample: 0 } as never, [], 366);

test('calendar has 12 months from the current month, each event in its peak month', () => {
  const months = buildCampaignCalendar(all, today);
  assert.equal(months.length, 12);
  assert.equal(months[0].label, 'Tháng 12/2026');
  assert.equal(months[0].isCurrent, true);
  assert.equal(months[11].label, 'Tháng 11/2027');
  assert.deepEqual(months[0].items.map((i) => i.eventKey), ['12-12']);
  assert.deepEqual(months[1].items.map((i) => i.eventKey), ['tet']);
  assert.equal(months.reduce((n, m) => n + m.items.length, 0), DEFAULT_SEASONAL_CALENDAR.length);
});

test('timing: overdue start is "now", within 30 days is "soon"', () => {
  const s1212 = all.find((s) => s.eventKey === '12-12')!;
  assert.equal(timingOf(s1212, today).timing, 'now');
  const tet = all.find((s) => s.eventKey === 'tet')!;
  assert.deepEqual(timingOf(tet, today), { timing: 'soon', daysToStart: 3 }); // 20/01 − 40 ngày = 11/12
  assert.deepEqual(startingWithin(all, today, 45).map((s) => s.eventKey).sort(), ['12-12', 'tet']);
  const later = all.find((s) => s.eventKey === '6-6')!;
  assert.equal(timingOf(later, today).timing, 'later');
});

test('new event keys are unique ascii slugs', () => {
  assert.equal(eventKeyFor('Ngày Đôi 5.5', 5, 5, new Set()), 'ngay-doi-5-5');
  assert.equal(eventKeyFor('Ngày Đôi 5.5', 5, 5, new Set(['ngay-doi-5-5'])), 'ngay-doi-5-5-2');
});

test('validateEvent rejects bad dates and numbers', () => {
  const ok = { name: 'Sale 5.5', month: 5, day: 5, targetConfirmed: 10, leadDays: 20 };
  assert.equal(validateEvent(ok), null);
  assert.match(validateEvent({ ...ok, day: 31, month: 4 })!, /ngày không hợp lệ/);
  assert.match(validateEvent({ ...ok, name: ' ' })!, /Thiếu tên/);
  assert.match(validateEvent({ ...ok, targetConfirmed: 0 })!, /≥ 1/);
  assert.match(validateEvent({ ...ok, leadDays: Number.NaN })!, /chuẩn bị/);
});
