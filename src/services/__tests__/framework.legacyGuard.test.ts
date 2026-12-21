import assert from 'node:assert/strict';
import test from 'node:test';
import { legacyDenial } from '../../../server/framework/legacyGuard';

const admin = { isAdmin: true, tenantIds: [] };
const member = { isAdmin: false, tenantIds: ['acme'] };

test('API cũ: người chưa thuộc công ty nào bị chặn hết', () => {
  assert.ok(legacyDenial('/booking-copilot', { isAdmin: false, tenantIds: [] }));
});

test('API cũ: Gmail chung và Campaign Agent cũ chỉ Admin hệ thống dùng được', () => {
  for (const p of ['/integrations/gmail/send', '/integrations/gmail/outreach', '/Integrations/Gmail/disconnect', '/auth/google', '/auth/google/start', '/campaign-agent/campaigns']) {
    assert.ok(legacyDenial(p, member), p);
    assert.equal(legacyDenial(p, admin), null, p);
  }
});

test('API cũ: chat đội tách theo công ty', () => {
  assert.equal(legacyDenial('/booking-rooms/team:acme', member), null);
  assert.equal(legacyDenial('/booking-rooms/team%3Aacme/messages', member), null);
  assert.ok(legacyDenial('/booking-rooms/team:globex', member));
  assert.ok(legacyDenial('/Booking-Rooms/team:general/messages', member));
  assert.ok(legacyDenial('/booking-rooms/%E0%A4%A', member));
});

test('API cũ: công cụ dùng chung vẫn mở cho thành viên', () => {
  assert.equal(legacyDenial('/booking-copilot', member), null);
  assert.equal(legacyDenial('/kalodata/resolve-creator', member), null);
});
