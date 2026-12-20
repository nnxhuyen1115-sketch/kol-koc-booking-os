import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createBrowserChatChannel, pickReplies, tiktokHandle } from '../../../plugins/browser-chat';
import { createGmailChannel, encodeHeader, stripQuoted, type FetchLike } from '../../../plugins/gmail';
import { mergeTenantConfig } from '../../framework/core/config/tenantConfig';
import { RecipientUnavailableError, SessionExpiredError } from '../../framework/core/plugins/types';
import { openFrameworkDb } from '../../framework/storage/db';
import { createPluginContext, createSecretStore } from '../../framework/storage/pluginContext';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { createPlatformStore } from '../../framework/storage/tenantStore';
import { assertChannelAdapterContract } from '../../framework/testing/contracts';

const setup = () => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  const keyring = createTenantKeyring(db, crypto.randomBytes(32));
  const deps = { db, keyring, secrets: createSecretStore(db, keyring), logSink: () => {} };
  return { db, ctx: (t: string, plugin: string) => createPluginContext(deps, t, plugin, mergeTenantConfig({})) };
};

/** Google giả: refresh token → access token riêng; ghi lại token dùng cho từng lời gọi API. */
const fakeGoogle = (opts: { invalidGrant?: boolean; sendStatus?: number } = {}) => {
  const used: string[] = [];
  const sent: string[] = [];
  const f: FetchLike = async (url, init) => {
    if (url.includes('oauth2.googleapis.com/token')) {
      const b = new URLSearchParams(String(init?.body));
      if (opts.invalidGrant) return { ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) };
      if (b.get('grant_type') === 'authorization_code') return { ok: true, status: 200, json: async () => ({ access_token: `at-${b.get('code')}`, refresh_token: `rt-${b.get('code')}`, expires_in: 3600 }) };
      return { ok: true, status: 200, json: async () => ({ access_token: `at-of-${b.get('refresh_token')}`, expires_in: 3600 }) };
    }
    used.push(String(init?.headers?.Authorization));
    if (url.endsWith('/profile')) return { ok: true, status: 200, json: async () => ({ emailAddress: 'booking@acme.test' }) };
    if (url.endsWith('messages/send')) {
      if (opts.sendStatus) return { ok: false, status: opts.sendStatus, json: async () => ({}) };
      sent.push(Buffer.from(JSON.parse(String(init?.body)).raw, 'base64url').toString('utf8'));
      return { ok: true, status: 200, json: async () => ({ id: `m${sent.length}`, threadId: `t${sent.length}` }) };
    }
    if (url.includes('/threads/')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          messages: [
            { id: 'a', labelIds: ['SENT'], internalDate: String(Date.parse('2026-12-01T01:00:00Z')), payload: {} },
            { id: 'b', labelIds: ['INBOX'], internalDate: String(Date.parse('2026-12-01T02:00:00Z')), payload: { mimeType: 'text/plain', body: { data: Buffer.from('Ok mình nhận nha\n> trích dẫn').toString('base64url') } } }
          ]
        })
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { f, used, sent };
};

test('Gmail: kết nối OAuth lưu refresh token mã hóa theo tenant; gửi/đọc dùng đúng token của tenant', async () => {
  const { db, ctx } = setup();
  const g = fakeGoogle();
  const gmail = createGmailChannel({ clientId: 'cid', clientSecret: 'cs', redirectUri: 'http://x/cb', fetch: g.f });
  const acc = { channel: 'gmail', accountId: 'main' };
  assert.equal((await gmail.checkSession(ctx('acme', 'gmail'), acc)).state, 'not_logged_in');
  const start = await gmail.login!.start(ctx('acme', 'gmail'), acc, { oauthState: 'st-1' });
  assert.match(start.authUrl!, /gmail\.send/);
  assert.equal(new URL(start.authUrl!).searchParams.get('state'), 'st-1');
  assert.equal(new URL(start.authUrl!).searchParams.get('login_hint'), null);
  const hinted = await gmail.login!.start(ctx('acme', 'gmail'), acc, { oauthState: 'st-2', loginHint: 'nv@acme.test' });
  assert.equal(new URL(hinted.authUrl!).searchParams.get('login_hint'), 'nv@acme.test', 'Gmail mặc định gợi ý email người đăng nhập hệ thống');
  assert.equal((await gmail.login!.completeOAuth!(ctx('acme', 'gmail'), acc, { code: 'acme' })).state, 'ok');
  await gmail.login!.completeOAuth!(ctx('globex', 'gmail'), acc, { code: 'globex' });
  assert.ok(!JSON.stringify(db.prepare('SELECT ciphertext FROM channel_sessions').all()).includes('rt-acme'));

  await assertChannelAdapterContract(gmail, ctx('acme', 'gmail'), acc, 'koc@example.test');
  await gmail.send(ctx('globex', 'gmail'), acc, { idempotencyKey: 'k', kind: 'invitation', recipient: { address: 'b@x.test', displayName: 'B' }, subject: 'Mời hợp tác', body: 'Chào' });
  assert.ok(g.used.includes('Bearer at-acme') && g.used.includes('Bearer at-globex'));
  assert.ok(g.sent[0].includes(`Subject: ${encodeHeader('Mời hợp tác')}`) || g.sent.some((m) => m.includes(encodeHeader('Mời hợp tác'))));

  const replies = await gmail.readReplies(ctx('acme', 'gmail'), acc, [{ threadKey: 't1', recipient: { address: 'koc@example.test', displayName: '' }, lastOutboundAt: '2026-12-01T01:30:00Z' }]);
  assert.deepEqual(replies.map((r) => [r.externalId, r.text]), [['b', 'Ok mình nhận nha']]);
  await assert.rejects(gmail.send(ctx('acme', 'gmail'), acc, { idempotencyKey: 'k2', kind: 'invitation', recipient: { address: 'khong-phai-email', displayName: 'x' }, body: 'x' }), RecipientUnavailableError);
  assert.equal(stripQuoted('Ok\nOn Mon, X wrote:\n> cũ'), 'Ok');
  // Gmail tiếng Việt ngắt dòng trước "đã viết:", có dòng trống ở giữa.
  assert.equal(stripQuoted('OK\r\n\r\nVào Thứ 3, 8 thg 12, 2026 vào lúc 16:08 Team <a@b.vn>\r\nđã viết:\r\n> Chào bạn'), 'OK');
  assert.equal(stripQuoted('Ok nha\n\nOn Tue, Dec 8, 2026 at 4:08 PM Team <a@b.vn>\nwrote:\n> hi'), 'Ok nha');
  assert.equal(stripQuoted('Giá 5tr/video\nVào thứ 3 mình đã viết xong kịch bản'), 'Giá 5tr/video\nVào thứ 3 mình đã viết xong kịch bản');
});

test('Gmail: quyền bị thu hồi → SessionExpiredError (engine dừng tài khoản, không thử vượt)', async () => {
  const { ctx } = setup();
  const ok = fakeGoogle();
  const acc = { channel: 'gmail', accountId: 'main' };
  await createGmailChannel({ clientId: 'c', clientSecret: 's', redirectUri: 'r', fetch: ok.f }).login!.completeOAuth!(ctx('acme', 'gmail'), acc, { code: 'acme' });
  const revoked = createGmailChannel({ clientId: 'c', clientSecret: 's', redirectUri: 'r', fetch: fakeGoogle({ invalidGrant: true }).f });
  await assert.rejects(revoked.send(ctx('acme', 'gmail'), acc, { idempotencyKey: 'k', kind: 'invitation', recipient: { address: 'a@b.test', displayName: 'A' }, body: 'x' }), SessionExpiredError);
  assert.equal((await revoked.checkSession(ctx('acme', 'gmail'), acc)).state, 'expired');
});

/** Trình duyệt giả đủ để chạy luồng Zalo: ghi lại storageState mỗi context nhận và nội dung đã gõ. */
const fakeBrowser = (log: { contexts: unknown[]; typed: string[]; launches: number }, opts: { loggedOut?: boolean } = {}) => {
  log.launches++;
  const locator = { first: () => locator, isVisible: async () => true, innerText: async () => '', count: async () => 0, click: async () => {}, fill: async () => {}, type: async () => {}, allInnerTexts: async () => [] };
  const page = {
    url: () => (opts.loggedOut ? 'https://id.zalo.me/account' : 'https://chat.zalo.me/'),
    goto: async () => {},
    locator: () => locator,
    keyboard: { type: async (t: string) => void log.typed.push(t), press: async () => {} },
    waitForTimeout: async () => {},
    isClosed: () => false
  };
  return {
    newContext: async (o: { storageState?: unknown }) => {
      log.contexts.push(o.storageState);
      return { newPage: async () => page, storageState: async () => o.storageState ?? { cookies: [{ name: 'new' }] } };
    },
    close: async () => {}
  } as never;
};

test('Zalo/TikTok: mỗi (tenant, tài khoản) một trình duyệt + phiên riêng; chưa đăng nhập → SessionExpiredError, không mở trình duyệt', async () => {
  const { ctx } = setup();
  const log = { contexts: [] as unknown[], typed: [] as string[], launches: 0 };
  const zalo = createBrowserChatChannel('zalo', { launch: async () => fakeBrowser(log), idleMs: 50 });
  const acc = { channel: 'zalo', accountId: 'main' };
  await assert.rejects(zalo.send(ctx('acme', 'zalo'), acc, { idempotencyKey: 'k', kind: 'invitation', recipient: { address: '0900000001', displayName: 'A' }, body: 'Chào' }), SessionExpiredError);
  assert.equal(log.launches, 0);
  assert.equal((await zalo.checkSession(ctx('acme', 'zalo'), acc)).state, 'not_logged_in');

  ctx('acme', 'zalo').sessions.save('main', { cookies: [{ name: 'zpw', value: 'acme' }], origins: [] });
  ctx('globex', 'zalo').sessions.save('main', { cookies: [{ name: 'zpw', value: 'globex' }], origins: [] });
  const r1 = await zalo.send(ctx('acme', 'zalo'), acc, { idempotencyKey: 'k1', kind: 'invitation', recipient: { address: '0900 000 001', displayName: 'A' }, body: 'Chào A' });
  await zalo.send(ctx('globex', 'zalo'), acc, { idempotencyKey: 'k2', kind: 'invitation', recipient: { address: '0900000002', displayName: 'B' }, body: 'Chào B' });
  assert.equal(log.launches, 2);
  assert.deepEqual(log.contexts.map((s) => (s as { cookies: Array<{ value: string }> }).cookies[0].value), ['acme', 'globex']);
  assert.deepEqual(log.typed, ['Chào A', 'Chào B']);
  assert.equal(r1.threadKey, 'zalo:0900 000 001');
  await zalo.release!(ctx('acme', 'zalo'), acc);
  await zalo.release!(ctx('globex', 'zalo'), acc);

  const out = createBrowserChatChannel('zalo', { launch: async () => fakeBrowser(log, { loggedOut: true }) });
  await assert.rejects(out.send(ctx('acme', 'zalo'), acc, { idempotencyKey: 'k3', kind: 'invitation', recipient: { address: '0900000003', displayName: 'C' }, body: 'x' }), SessionExpiredError);
  await out.release!(ctx('acme', 'zalo'), acc);
  assert.deepEqual([tiktokHandle('https://www.tiktok.com/@koc.1?lang=vi'), tiktokHandle('@abc')], ['koc.1', 'abc']);
});

test('đọc phản hồi: chỉ lấy tin của người kia SAU tin cuối mình gửi; không đoán khi không xác định được', () => {
  const me = (text: string) => ({ text, mine: true });
  const them = (text: string) => ({ text, mine: false });
  // Zalo có cờ "mine": tin cũ của KOC trước lời mời không bị tính; tin của mình không bao giờ là phản hồi.
  assert.deepEqual(pickReplies([them('chào shop'), me('Mời hợp tác…'), them('Ok mình đồng ý'), them('giá 2tr nhé')]), ['Ok mình đồng ý', 'giá 2tr nhé']);
  assert.deepEqual(pickReplies([them('cũ'), me('Mời hợp tác, đồng ý thì phản hồi nhé')]), [], 'chỉ có tin của mình → không có phản hồi');
  assert.deepEqual(pickReplies([]), []);
  // Không có cờ (TikTok): cần thấy đúng tin mình gửi (bỏ qua khác biệt khoảng trắng/xuống dòng).
  const n = (text: string) => ({ text, mine: null });
  assert.deepEqual(pickReplies([n('a'), n('Xin chào\nMời hợp tác'), n('ok')], 'Xin chào Mời hợp tác'), ['ok']);
  assert.deepEqual(pickReplies([n('Mời hợp tác (đã sửa)'), n('ok')], 'Mời hợp tác'), [], 'không thấy tin mình gửi → không đoán');
  assert.deepEqual(pickReplies([n('ok')]), [], 'không biết mình gửi gì → không đoán');
});

test('Gmail: chọn khác email đăng nhập hệ thống → từ chối, không lưu phiên', async () => {
  const { ctx } = setup();
  const g = fakeGoogle();
  const gmail = createGmailChannel({ clientId: 'cid', clientSecret: 'cs', redirectUri: 'http://x/cb', fetch: g.f });
  const acc = { channel: 'gmail', accountId: 'u1' };
  const bad = await gmail.login!.completeOAuth!(ctx('acme', 'gmail'), acc, { code: 'acme', expectEmail: 'khac@nowhere.test' });
  assert.equal(bad.state, 'not_logged_in');
  assert.match(bad.detail ?? '', /khac@nowhere\.test/);
  assert.equal((await gmail.checkSession(ctx('acme', 'gmail'), acc)).state, 'not_logged_in');
});
