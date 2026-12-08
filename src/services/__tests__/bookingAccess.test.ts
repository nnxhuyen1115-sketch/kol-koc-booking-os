import test from 'node:test';
import assert from 'node:assert/strict';
import { filterBookingsForUser, mergeHiddenBookings } from '../../utils/bookingAccess.ts';

const mk = (id: string, extra: Record<string, unknown> = {}) => ({ bookingRecordId: id, ...extra }) as any;
const sheet = mk('s1', { lastUpdatedBy: 'Google Sheet Import' });
const flagged = mk('f1', { accessLevel: 'admin_only' });
const normal = mk('n1', { lastUpdatedBy: 'Xuân Huyền' });

test('admin sees everything, member does not see admin-only bookings', () => {
  const all = [sheet, flagged, normal];
  assert.equal(filterBookingsForUser(all, true).length, 3);
  assert.deepEqual(filterBookingsForUser(all, false).map((b) => b.bookingRecordId), ['n1']);
});

test('non-admin save keeps hidden admin-only bookings', () => {
  const merged = mergeHiddenBookings([sheet, flagged, normal], [mk('n1'), mk('n2')], false);
  assert.deepEqual(merged.map((b) => b.bookingRecordId).sort(), ['f1', 'n1', 'n2', 's1']);
  assert.equal(mergeHiddenBookings([sheet], [mk('x')], true).length, 1);
});
