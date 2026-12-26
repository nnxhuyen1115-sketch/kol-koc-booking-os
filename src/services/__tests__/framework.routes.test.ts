import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import express from 'express';
import { createFrameworkAuth, SESSION_COOKIE } from '../../../server/framework/auth';
import { createFrameworkRuntime } from '../../../server/framework/bootstrap';
import { registerFrameworkRoutes } from '../../../server/framework/routes';
import { openFrameworkDb } from '../../framework/storage/db';
import { createWorker } from '../../framework/app/worker';
import { createOnboardingStore, slugify } from '../../framework/storage/onboardingStore';
import { channelRepo } from '../../framework/storage/channelStore';
import { createPlatformStore, tenantScope } from '../../framework/storage/tenantStore';

const CLIENT_ID = 'client-123.apps.googleusercontent.com';
const MOCK = {
  research: { providers: ['mock-research'] },
  channels: { priority: ['mock-chat'] },
  rateLimits: { 'mock-chat': { perHour: 5, perDay: 20, minDelaySec: 0, maxDelaySec: 0, batchSize: 5 } }
};
const ov = (o: Record<string, unknown>) => ({ ...MOCK, ...o });
const idToken = (claims: Record<string, unknown>) =>
  ['h', Buffer.from(JSON.stringify(claims)).toString('base64url'), 's'].join('.');

const start = async (fakeFetch?: typeof fetch) => {
  const db = openFrameworkDb(':memory:');
  const platform = createPlatformStore(db);
  platform.createTenant({ tenantId: 'acme', name: 'Acme' });
  platform.createTenant({ tenantId: 'globex', name: 'Globex' });
  const users = {
    owner: platform.upsertUser('owner@acme.test'),
    approver: platform.upsertUser('approver@acme.test'),
    viewer: platform.upsertUser('viewer@acme.test'),
    other: platform.upsertUser('owner@globex.test'),
    newbie: platform.upsertUser('newbie@nowhere.test')
  };
  tenantScope(db, 'acme').setMember(users.owner.userId, ['owner'], null);
  tenantScope(db, 'acme').setMember(users.approver.userId, ['approver'], null);
  tenantScope(db, 'acme').setMember(users.viewer.userId, ['viewer'], null);
  tenantScope(db, 'globex').setMember(users.other.userId, ['owner'], null);
  const auth = createFrameworkAuth(db, { clientId: CLIENT_ID, clientSecret: 's', redirectUri: 'http://localhost/cb' }, { fetch: fakeFetch });
  const app = express();
  app.use(express.json());
  const runtime = createFrameworkRuntime(db, { FRAMEWORK_MOCK_PLUGINS: '1', FRAMEWORK_MASTER_KEY: 'a'.repeat(64) });
  const fw = registerFrameworkRoutes(app, runtime, auth);
  app.get('/cb', (req, res) => (fw.isChannelOAuthState(String(req.query.state)) ? fw.handleChannelOAuthCallback(req, res) : res.status(400).send('state lạ')));
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const cookieOf = (who: keyof typeof users) => `${SESSION_COOKIE}=${auth.createSession(users[who].userId).token}`;
  const call = (who: keyof typeof users | null, method: string, url: string, body?: unknown) =>
    fetch(base + url, {
      method,
      redirect: 'manual',
      headers: { ...(who ? { cookie: cookieOf(who) } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
  return { db, auth, users, call, base, runtime, close: () => new Promise((r) => server.close(r)) };
};

test('HTTP: chưa đăng nhập → 401; người ngoài tenant → 404 (không lộ tenant tồn tại)', async () => {
  const s = await start();
  try {
    assert.equal((await s.call(null, 'GET', '/api/fw/me')).status, 401);
    assert.equal((await s.call('other', 'GET', '/api/fw/tenants/acme/config')).status, 404);
    assert.equal((await s.call('other', 'GET', '/api/fw/tenants/khong-co/config')).status, 404);
    const me = await (await s.call('owner', 'GET', '/api/fw/me')).json();
    assert.deepEqual(me.tenants.map((t: { tenantId: string }) => t.tenantId), ['acme']);
  } finally {
    await s.close();
  }
});

test('HTTP: chỉ owner sửa config/thành viên; viewer & approver bị 403; config sai → 400 kèm lỗi', async () => {
  const s = await start();
  try {
    assert.equal((await s.call('viewer', 'PUT', '/api/fw/tenants/acme/config', { override: ov({ trialSize: 3 }) })).status, 403);
    assert.equal((await s.call('approver', 'PUT', '/api/fw/tenants/acme/config', { override: ov({ trialSize: 3 }) })).status, 403);
    const bad = await s.call('owner', 'PUT', '/api/fw/tenants/acme/config', { override: ov({ trialSize: 0 }) });
    assert.equal(bad.status, 400);
    assert.ok((await bad.json()).errors.some((e: string) => e.startsWith('trialSize')));
    assert.equal((await s.call('owner', 'PUT', '/api/fw/tenants/acme/config', { override: ov({ trialSize: 3 }) })).status, 200);
    const cfg = await (await s.call('viewer', 'GET', '/api/fw/tenants/acme/config')).json();
    assert.equal(cfg.config.trialSize, 3);
    assert.equal((await s.call('viewer', 'PUT', '/api/fw/tenants/acme/members', { email: 'x@acme.test', roles: ['approver'] })).status, 403);
    assert.equal((await s.call('owner', 'PUT', '/api/fw/tenants/acme/members', { email: 'x@acme.test', roles: ['approver'] })).status, 200);
    // Owner của globex không sửa được acme.
    assert.equal((await s.call('other', 'PUT', '/api/fw/tenants/acme/config', { override: ov({ trialSize: 9 }) })).status, 404);
  } finally {
    await s.close();
  }
});

test('HTTP: audit chỉ owner/approver đọc, chỉ chứa sự kiện của tenant mình', async () => {
  const s = await start();
  try {
    await s.call('owner', 'PUT', '/api/fw/tenants/acme/config', { override: ov({ trialSize: 4 }) });
    assert.equal((await s.call('viewer', 'GET', '/api/fw/tenants/acme/audit')).status, 403);
    const acme = await (await s.call('approver', 'GET', '/api/fw/tenants/acme/audit')).json();
    assert.ok(acme.some((a: { action: string }) => a.action === 'config.update'));
    const globex = await (await s.call('other', 'GET', '/api/fw/tenants/globex/audit')).json();
    assert.ok(globex.every((a: { tenantId: string }) => a.tenantId === 'globex'));
    assert.ok(!globex.some((a: { action: string }) => a.action === 'config.update'));
  } finally {
    await s.close();
  }
});

test('HTTP: mutation không phải JSON bị từ chối (chống CSRF qua form)', async () => {
  const s = await start();
  try {
    const res = await fetch(`${s.base}/api/fw/tenants/acme/config`, {
      method: 'PUT',
      headers: { cookie: `${SESSION_COOKIE}=${s.auth.createSession(s.users.owner.userId).token}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'override=1'
    });
    assert.equal(res.status, 415);
  } finally {
    await s.close();
  }
});

test('đăng nhập Google: người được mời vào được; người lạ vào được nhưng không thấy công ty nào; sai aud, email chưa xác minh, state lạ bị từ chối', async () => {
  let claims: Record<string, unknown> = {};
  const fakeFetch = (async () => new Response(JSON.stringify({ id_token: idToken(claims) }), { status: 200 })) as typeof fetch;
  const s = await start(fakeFetch);
  try {
    const base = { iss: 'https://accounts.google.com', aud: CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 600, email_verified: true };
    const stateOf = () => new URL(s.auth.loginUrl()).searchParams.get('state')!;
    assert.ok(new URL(s.auth.loginUrl()).searchParams.get('scope') === 'openid email profile');

    claims = { ...base, email: 'APPROVER@acme.test', name: 'Approver' };
    const ok = await s.auth.finishLogin('code', stateOf());
    assert.equal(ok.user.userId, s.users.approver.userId);
    assert.equal(s.auth.resolveSession(ok.token)?.email, 'approver@acme.test');
    s.auth.logout(ok.token);
    assert.equal(s.auth.resolveSession(ok.token), null);

    claims = { ...base, email: 'stranger@x.test' };
    const stranger = await s.auth.finishLogin('code', stateOf());
    const me = await (await fetch(`${s.base}/api/fw/me`, { headers: { cookie: `${SESSION_COOKIE}=${stranger.token}` } })).json();
    assert.deepEqual(me.tenants, []);
    assert.equal(me.isPlatformAdmin, false);
    assert.equal((await fetch(`${s.base}/api/fw/tenants/acme/config`, { headers: { cookie: `${SESSION_COOKIE}=${stranger.token}` } })).status, 404);
    claims = { ...base, aud: 'other-client', email: 'owner@acme.test' };
    await assert.rejects(s.auth.finishLogin('code', stateOf()), { code: 'bad_id_token' });
    claims = { ...base, email_verified: false, email: 'owner@acme.test' };
    await assert.rejects(s.auth.finishLogin('code', stateOf()), { code: 'email_unverified' });
    claims = { ...base, email: 'owner@acme.test' };
    await assert.rejects(s.auth.finishLogin('code', 'state-gia'), { code: 'bad_state' });
    const st = stateOf();
    await s.auth.finishLogin('code', st);
    await assert.rejects(s.auth.finishLogin('code', st), { code: 'bad_state' }); // state dùng 1 lần
  } finally {
    await s.close();
  }
});

test('phiên đăng nhập hết hạn thì bị xóa', async () => {
  const db = openFrameworkDb(':memory:');
  const u = createPlatformStore(db).upsertUser('a@b.test');
  let t = Date.now();
  const auth = createFrameworkAuth(db, {}, { now: () => new Date(t) });
  const { token } = auth.createSession(u.userId);
  assert.equal(auth.resolveSession(token)?.userId, u.userId);
  t += 8 * 24 * 3_600_000;
  assert.equal(auth.resolveSession(token), null);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM login_sessions').get() as { n: number }).n, 0);
});

test('HTTP: config trỏ tới plugin chưa cài bị từ chối 409; secret chỉ owner ghi và không bao giờ đọc ra giá trị', async () => {
  const s = await start();
  try {
    const missing = await s.call('owner', 'PUT', '/api/fw/tenants/acme/config', { override: { research: { providers: ['fastmoss'] } } });
    assert.equal(missing.status, 409);
    assert.ok((await missing.json()).missing.includes('research/fastmoss'));

    const plugins = await (await s.call('viewer', 'GET', '/api/fw/plugins')).json();
    assert.ok(plugins.some((p: { id: string }) => p.id === 'mock-research'));

    assert.equal((await s.call('approver', 'PUT', '/api/fw/tenants/acme/secrets/mock-research.apiKey', { value: 'k-123' })).status, 403);
    assert.equal((await s.call('owner', 'PUT', '/api/fw/tenants/acme/secrets/mock-research.apiKey', { value: 'k-123' })).status, 200);
    const listRes = await s.call('owner', 'GET', '/api/fw/tenants/acme/secrets');
    const text = await listRes.text();
    assert.ok(text.includes('mock-research.apiKey') && !text.includes('k-123'));
    const audit = await (await s.call('owner', 'GET', '/api/fw/tenants/acme/audit')).text();
    assert.ok(audit.includes('secret.set') && !audit.includes('k-123'));
    assert.equal((await s.call('other', 'GET', '/api/fw/tenants/acme/secrets')).status, 404);
  } finally {
    await s.close();
  }
});

test('HTTP: luồng campaign → duyệt (chỉ approver) → brief, lỗi brief trả theo câu hỏi', async () => {
  const s = await start();
  try {
    assert.equal((await s.call('viewer', 'POST', '/api/fw/tenants/acme/campaigns', { templateId: 'double-day-sale', name: 'Sale' })).status, 403);
    const created = await (await s.call('owner', 'POST', '/api/fw/tenants/acme/campaigns', { templateId: 'double-day-sale', name: 'Sale 12.12' })).json();
    assert.equal(created.status, 'SUGGESTED');
    assert.equal((await s.call('owner', 'POST', `/api/fw/tenants/acme/campaigns/${created.id}/approve`, {})).status, 403);
    assert.equal((await s.call('other', 'POST', `/api/fw/tenants/acme/campaigns/${created.id}/approve`, {})).status, 404);
    assert.equal((await (await s.call('approver', 'POST', `/api/fw/tenants/acme/campaigns/${created.id}/approve`, {})).json()).status, 'BRIEFING');
    const qs = await (await s.call('viewer', 'GET', `/api/fw/tenants/acme/campaigns/${created.id}/brief-questions`)).json();
    assert.equal(qs.generatedBy, 'rules');
    const bad = await s.call('owner', 'PUT', `/api/fw/tenants/acme/campaigns/${created.id}/brief`, { answers: { gmvMin: 'nhiều' } });
    assert.equal(bad.status, 400);
    assert.ok((await bad.json()).errors.gmvMin);
    assert.equal((await s.call('owner', 'POST', `/api/fw/tenants/acme/campaigns/${created.id}/approve`, {})).status, 403);
    assert.equal((await s.call('approver', 'POST', `/api/fw/tenants/acme/campaigns/${created.id}/approve`, {})).status, 409);
    assert.equal((await (await s.call('other', 'GET', '/api/fw/tenants/globex/campaigns')).json()).length, 0);
  } finally {
    await s.close();
  }
});

test('HTTP: booking — không duyệt thì không gửi; approver duyệt → tick → worker gửi; viewer không điều khiển được; tenant khác không thấy', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    assert.equal((await s.call('owner', 'PUT', `${A}/config`, { override: ov({ trialSize: 2, channels: { priority: ['mock-chat', 'mock-mail'], fallback: true }, rateLimits: { 'mock-chat': MOCK.rateLimits['mock-chat'], 'mock-mail': MOCK.rateLimits['mock-chat'] } }) })).status, 200);
    const c = await (await s.call('owner', 'POST', `${A}/campaigns`, { templateId: 'seasonal-gifting', name: 'Hè' })).json();
    await s.call('approver', 'POST', `${A}/campaigns/${c.id}/approve`, {});
    const brief = await s.call('owner', 'PUT', `${A}/campaigns/${c.id}/brief`, { answers: { ageRange: '18-30', gmvMin: '60tr', gmvWindowDays: '30', category: 'balo du lịch', budgetPerKolMax: '3tr', collaborationTypes: 'hoa hồng', products: 'Balo 25L', airDeadline: 'trước 20/12' } });
    assert.equal(brief.status, 200, await brief.clone().text());
    assert.equal((await s.call('owner', 'POST', `${A}/campaigns/${c.id}/research`, {})).status, 200);

    // Chưa duyệt danh sách: tick bị từ chối, worker không gửi gì.
    assert.notEqual((await s.call('owner', 'POST', `${A}/campaigns/${c.id}/booking/tick`, {})).status, 200);
    const worker = createWorker(s.runtime.app);
    await worker.drain(20);
    const chat = s.runtime.registry.get('channel', 'mock-chat') as unknown as { sent: unknown[] };
    assert.equal(chat.sent.length, 0);

    assert.equal((await s.call('approver', 'POST', `${A}/campaigns/${c.id}/approve-list`, {})).status, 200);
    assert.equal((await s.call('viewer', 'POST', `${A}/campaigns/${c.id}/booking/tick`, {})).status, 403);
    assert.equal((await s.call('other', 'POST', `${A}/campaigns/${c.id}/booking/tick`, {})).status, 404);
    assert.equal((await s.call('owner', 'POST', `${A}/campaigns/${c.id}/booking/tick`, {})).status, 200);
    await worker.drain(20);
    assert.equal(chat.sent.length, 2, 'chạy thử đúng trialSize');

    const st = await (await s.call('viewer', 'GET', `${A}/campaigns/${c.id}/booking`)).json();
    assert.equal(st.campaign.status, 'BOOKING');
    assert.ok(st.approvedBy);
    assert.equal(st.candidates.filter((x: { attempts: unknown[] }) => x.attempts.length > 0).length, 2);
    assert.ok(st.candidates.every((x: { attempts: Array<Record<string, unknown>> }) => x.attempts.every((a) => !('body' in a))));
    assert.equal((await s.call('other', 'GET', `${A}/campaigns/${c.id}/booking`)).status, 404);

    // Bật tự chạy: viewer 403, owner OK.
    assert.equal((await s.call('viewer', 'POST', `${A}/campaigns/${c.id}/booking/auto`, { autoRun: true })).status, 403);
    assert.equal((await (await s.call('owner', 'POST', `${A}/campaigns/${c.id}/booking/auto`, { autoRun: true })).json()).booking.autoRun, true);

    // Chốt thủ công một ứng viên.
    const cand = st.candidates.find((x: { attempts: unknown[] }) => x.attempts.length > 0);
    assert.equal((await s.call('owner', 'POST', `${A}/campaigns/${c.id}/candidates/${cand.id}/resolve`, { status: 'xxx' })).status, 400);
    assert.equal((await s.call('viewer', 'POST', `${A}/campaigns/${c.id}/candidates/${cand.id}/resolve`, { status: 'confirmed' })).status, 403);
    assert.equal((await (await s.call('approver', 'POST', `${A}/campaigns/${c.id}/candidates/${cand.id}/resolve`, { status: 'confirmed' })).json()).status, 'confirmed');
    assert.equal((await s.call('other', 'POST', `/api/fw/tenants/globex/campaigns/${c.id}/candidates/${cand.id}/resolve`, { status: 'declined' })).status, 409, 'campaign của acme không tồn tại trong globex');
  } finally {
    await s.close();
  }
});

test('HTTP: kênh — chỉ owner đăng nhập/mở lại; mở lại khi phiên còn hỏng bị từ chối; thông báo chỉ của tenant mình', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    await s.call('owner', 'PUT', `${A}/config`, { override: ov({}) });
    const list = await (await s.call('viewer', 'GET', `${A}/channels`)).json();
    assert.deepEqual(list.map((x: { channel: string }) => x.channel), ['mock-chat']);
    assert.equal(list[0].installed, true);
    assert.equal((await (await s.call('viewer', 'GET', `${A}/channels/mock-chat/session`)).json()).state, 'ok');
    assert.equal((await s.call('approver', 'POST', `${A}/channels/mock-chat/login/start`, { accountId: 'main' })).status, 403, 'không quản lý được tài khoản chung/của người khác');
    assert.equal((await s.call('approver', 'POST', `${A}/channels/mock-chat/login/start`, {})).status, 409, 'tài khoản của chính mình thì được thử (kênh giả lập không cần đăng nhập)');
    assert.equal(list[0].mine.accountId.length > 3 && list[0].mine.hasSession === false, true, 'mỗi người có tài khoản kênh riêng');
    assert.equal((await s.call('owner', 'POST', `${A}/channels/mock-chat/login/start`, {})).status, 409, 'kênh giả lập không cần đăng nhập');
    assert.equal((await s.call('owner', 'POST', `${A}/channels/khong-co/resume`, {})).status, 409);

    // Phiên của acme hỏng → tạm dừng + thông báo; mở lại bị từ chối tới khi phiên ổn.
    channelRepo(s.db, 'acme').pause('mock-chat', 'main', 'paused_session', 'Phiên hết hạn, hãy đăng nhập lại.');
    const chat = s.runtime.registry.get('channel', 'mock-chat') as unknown as { setSession(st: string, t?: string): void };
    chat.setSession('expired', 'acme');
    assert.equal((await s.call('owner', 'POST', `${A}/channels/mock-chat/resume`, { accountId: 'main' })).status, 409);
    const notes = await (await s.call('viewer', 'GET', `${A}/notifications`)).json();
    assert.equal(notes.length, 1);
    assert.equal((await (await s.call('other', 'GET', '/api/fw/tenants/globex/notifications')).json()).length, 0);
    chat.setSession('ok', 'acme');
    const resumed = await (await s.call('owner', 'POST', `${A}/channels/mock-chat/resume`, { accountId: 'main' })).json();
    assert.equal(resumed.status, 'active');
    assert.equal((await s.call('viewer', 'POST', `${A}/notifications/${notes[0].id}/resolve`, {})).status, 403);
    assert.equal((await s.call('approver', 'POST', `${A}/notifications/${notes[0].id}/resolve`, {})).status, 200);
  } finally {
    await s.close();
  }
});

test('HTTP: OAuth kênh — state gắn với (tenant, người bắt đầu), dùng một lần; người khác cầm state không gắn được tài khoản', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  const completed: Array<{ tenantId: string; code: string }> = [];
  s.runtime.registry.register({
    id: 'oauth-mail', kind: 'channel', displayName: 'OAuth giả', addressKind: 'email',
    checkSession: async () => ({ state: 'ok' }), send: async () => { throw new Error('không dùng'); }, readReplies: async () => [],
    login: {
      start: async (_ctx, _acc, opts) => ({ instructions: 'Mở link', authUrl: `https://auth.example.test/?state=${opts?.oauthState}` }),
      completeOAuth: async (ctx, _acc, params) => (completed.push({ tenantId: ctx.tenantId, code: params.code }), { state: 'ok' as const }),
      finish: async () => ({ state: 'not_logged_in' as const }), cancel: async () => {}
    }
  });
  try {
    await s.call('owner', 'PUT', `${A}/config`, { override: ov({ channels: { priority: ['mock-chat', 'oauth-mail'] }, rateLimits: { ...MOCK.rateLimits, 'oauth-mail': MOCK.rateLimits['mock-chat'] } }) });
    const { authUrl } = await (await s.call('owner', 'POST', `${A}/channels/oauth-mail/login/start`, {})).json();
    const state = new URL(authUrl).searchParams.get('state')!;
    // Người khác (owner globex) cầm được state cũng không hoàn tất được, và state bị hủy.
    assert.equal((await s.call('other', 'GET', `/cb?state=${state}&code=x`)).status, 403);
    assert.equal((await s.call('owner', 'GET', `/cb?state=${state}&code=x`)).status, 400, 'state chỉ dùng một lần');
    assert.equal(completed.length, 0);
    const { authUrl: u2 } = await (await s.call('owner', 'POST', `${A}/channels/oauth-mail/login/start`, {})).json();
    const r = await s.call('owner', 'GET', `/cb?state=${new URL(u2).searchParams.get('state')}&code=abc`);
    assert.equal(r.status, 302);
    assert.deepEqual(completed, [{ tenantId: 'acme', code: 'abc' }]);
  } finally {
    await s.close();
  }
});

test('đăng ký công ty: người mới gửi yêu cầu → chỉ quản trị nền tảng duyệt → thành owner+approver của công ty mới; công ty cũ không bị ảnh hưởng', async () => {
  const s = await start();
  const platformAdmin = createOnboardingStore(s.db).grantAdmin('admin@platform.test');
  const newbie = createPlatformStore(s.db).upsertUser('boss@newco.test');
  const cookie = (userId: string) => `${SESSION_COOKIE}=${s.auth.createSession(userId).token}`;
  const req = (userId: string, method: string, url: string, body?: unknown) =>
    fetch(s.base + url, { method, headers: { cookie: cookie(userId), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  try {
    assert.equal(slugify('Công ty Đông Á!'), 'cong-ty-dong-a');
    assert.equal((await req(newbie.userId, 'POST', '/api/fw/tenant-requests', { companyName: 'x' })).status, 409, 'tên quá ngắn');
    const r = await (await req(newbie.userId, 'POST', '/api/fw/tenant-requests', { companyName: 'Công ty Đông Á', note: 'bán balo' })).json();
    assert.equal(r.status, 'pending');
    assert.equal((await req(newbie.userId, 'POST', '/api/fw/tenant-requests', { companyName: 'Công ty khác' })).status, 409, 'một yêu cầu chờ mỗi người');

    // Người thường và owner tenant khác KHÔNG xem/duyệt được.
    for (const u of [newbie.userId, s.users.owner.userId]) {
      assert.equal((await req(u, 'GET', '/api/fw/admin/tenant-requests')).status, 403);
      assert.equal((await req(u, 'POST', `/api/fw/admin/tenant-requests/${r.id}/approve`, {})).status, 403);
      assert.equal((await req(u, 'GET', '/api/fw/admin/tenants')).status, 403);
    }
    const pending = await (await req(platformAdmin.userId, 'GET', '/api/fw/admin/tenant-requests?status=pending')).json();
    assert.deepEqual(pending.map((x: { id: string }) => x.id), [r.id]);
    assert.equal((await req(platformAdmin.userId, 'POST', `/api/fw/admin/tenant-requests/${r.id}/reject`, {})).status, 409, 'từ chối cần lý do');
    const ok = await (await req(platformAdmin.userId, 'POST', `/api/fw/admin/tenant-requests/${r.id}/approve`, {})).json();
    assert.equal(ok.tenant.tenantId, 'cong-ty-dong-a');
    assert.equal((await req(platformAdmin.userId, 'POST', `/api/fw/admin/tenant-requests/${r.id}/approve`, {})).status, 409, 'không duyệt lại');

    const me = await (await req(newbie.userId, 'GET', '/api/fw/me')).json();
    assert.deepEqual(me.tenants.map((t: { tenantId: string; roles: string[] }) => [t.tenantId, t.roles.sort().join(',')]), [['cong-ty-dong-a', 'approver,owner']]);
    // Công ty mới dùng được ngay (config mặc định), không thấy dữ liệu công ty cũ.
    assert.equal((await req(newbie.userId, 'GET', '/api/fw/tenants/cong-ty-dong-a/config')).status, 200);
    assert.equal((await req(newbie.userId, 'GET', '/api/fw/tenants/acme/campaigns')).status, 404);
    // Quản trị nền tảng không phải thành viên → không đọc được dữ liệu bên trong công ty.
    assert.equal((await req(platformAdmin.userId, 'GET', '/api/fw/tenants/cong-ty-dong-a/campaigns')).status, 404);

    // Tạm khóa: công ty biến khỏi /me của thành viên; mở lại thì quay lại.
    assert.equal((await req(platformAdmin.userId, 'POST', '/api/fw/admin/tenants/cong-ty-dong-a/status', { status: 'suspended' })).status, 200);
    assert.deepEqual((await (await req(newbie.userId, 'GET', '/api/fw/me')).json()).tenants, []);
    await req(platformAdmin.userId, 'POST', '/api/fw/admin/tenants/cong-ty-dong-a/status', { status: 'active' });
    const list = await (await req(platformAdmin.userId, 'GET', '/api/fw/admin/tenants')).json();
    assert.equal(list.find((t: { tenantId: string }) => t.tenantId === 'cong-ty-dong-a').members, 1);

    // Tên trùng → mã công ty tự thêm hậu tố.
    const other = createPlatformStore(s.db).upsertUser('x@dong-a2.test');
    const r2 = await (await req(other.userId, 'POST', '/api/fw/tenant-requests', { companyName: 'Công ty Đông Á' })).json();
    assert.equal((await (await req(platformAdmin.userId, 'POST', `/api/fw/admin/tenant-requests/${r2.id}/approve`, {})).json()).tenant.tenantId, 'cong-ty-dong-a-2');
  } finally {
    await s.close();
  }
});

test('không cần API key: công ty tự nhập danh sách KOC → research mặc định dùng danh sách đó; công ty khác không thấy', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    // Config mặc định (không đặt research.providers) → internal-list, không đòi secret nào.
    await s.call('owner', 'PUT', `${A}/config`, { override: { channels: MOCK.channels, rateLimits: MOCK.rateLimits, trialSize: 2 } });
    assert.deepEqual((await (await s.call('viewer', 'GET', `${A}/config`)).json()).config.research.providers, ['internal-list']);
    const rows = Array.from({ length: 8 }, (_, i) => ({ name: `KOC Nội Bộ ${i}`, handle: `@noibo${i}`, category: 'balo du lịch', followers: `${20 + i}k`, gmv: i % 2 ? '80tr' : '', engagementRate: '4%', phone: `+8490000000${i}` }));
    assert.equal((await s.call('viewer', 'POST', `${A}/creator-list/import`, { rows })).status, 403);
    const imp = await (await s.call('owner', 'POST', `${A}/creator-list/import`, { rows: [...rows, { name: '' }] })).json();
    assert.deepEqual([imp.added, imp.updated, imp.errors.length], [8, 0, 1]);
    const again = await (await s.call('approver', 'POST', `${A}/creator-list/import`, { rows: rows.slice(0, 2) })).json();
    assert.deepEqual([again.added, again.updated], [0, 2], 'nhập lại cùng handle thì cập nhật, không nhân đôi');
    const list = await (await s.call('viewer', 'GET', `${A}/creator-list`)).json();
    assert.equal(list.count, 8);
    const c0 = list.creators.find((c: { externalId: string }) => c.externalId === 'noibo0');
    assert.deepEqual([c0.metrics.followers, c0.metrics.gmv, c0.metrics.engagementRate], [20_000, null, 0.04]);
    assert.deepEqual(c0.contacts.map((x: { channel: string; address: string }) => `${x.channel}:${x.address}`), ['zalo:0900000000', 'tiktok:https://www.tiktok.com/@noibo0']);
    assert.equal((await (await s.call('other', 'GET', '/api/fw/tenants/globex/creator-list')).json()).count, 0);

    // Research chạy được không cần key: GMV tối thiểu 0 = không lọc GMV.
    const c = await (await s.call('owner', 'POST', `${A}/campaigns`, { templateId: 'seasonal-gifting', name: 'Hè' })).json();
    await s.call('approver', 'POST', `${A}/campaigns/${c.id}/approve`, {});
    const brief = await s.call('owner', 'PUT', `${A}/campaigns/${c.id}/brief`, { answers: { ageRange: '18-30', gmvMin: '0', gmvWindowDays: '30', category: 'balo du lịch', budgetPerKolMax: '3tr', collaborationTypes: 'hoa hồng', products: 'Balo', airDeadline: '20/12' } });
    assert.equal(brief.status, 200, await brief.clone().text());
    const out = await (await s.call('owner', 'POST', `${A}/campaigns/${c.id}/research`, {})).json();
    assert.equal(out.added.length, 8);
    assert.ok(out.added.every((x: { creator: { source: string } }) => x.creator.source === 'internal-list'));
    assert.equal((await s.call('approver', 'DELETE', `${A}/creator-list`, {})).status, 403, 'chỉ owner xóa cả danh sách');
    assert.equal((await s.call('owner', 'DELETE', `${A}/creator-list`, {})).status, 200);
  } finally {
    await s.close();
  }
});

test('quản trị lần đầu: nhận quyền bằng mã in ở console (không cần email), mã dùng một lần; admin tạo công ty cho mình được duyệt ngay', async () => {
  const logs: string[] = [];
  const orig = console.log;
  console.log = (...a: unknown[]) => void logs.push(a.join(' '));
  let s: Awaited<ReturnType<typeof start>>;
  try {
    s = await start();
  } finally {
    console.log = orig;
  }
  try {
    const token = logs.join('\n').match(/setup-admin\?token=([\w-]+)/)?.[1];
    assert.ok(token, 'server in mã cài đặt khi chưa có quản trị');
    assert.equal((await s.call('owner', 'GET', '/api/fw/setup-admin?token=sai')).status, 403);
    assert.equal((await s.call(null, 'GET', `/api/fw/setup-admin?token=${token}`)).status, 401);
    assert.equal((await s.call('viewer', 'GET', `/api/fw/setup-admin?token=${token}`)).status, 302);
    assert.equal((await s.call('owner', 'GET', `/api/fw/setup-admin?token=${token}`)).status, 403, 'mã chỉ dùng một lần');
    assert.equal((await (await s.call('viewer', 'GET', '/api/fw/me')).json()).isPlatformAdmin, true);
    const r = await (await s.call('viewer', 'POST', '/api/fw/tenant-requests', { companyName: 'Công ty Của Tôi' })).json();
    assert.equal(r.status, 'approved');
    const me = await (await s.call('viewer', 'GET', '/api/fw/me')).json();
    assert.ok(me.tenants.some((t: { tenantId: string; roles: string[] }) => t.tenantId === 'cong-ty-cua-toi' && t.roles.includes('owner')));
  } finally {
    await s!.close();
  }
});

test('vào công ty bằng tên + mã mời: đúng → vẫn chờ duyệt; sai tên/mã cùng một lỗi; 5 lần sai bị khóa; đổi mã thì mã cũ hết hiệu lực', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    // Chỉ owner tạo mã; mã hiện một lần, server chỉ giữ băm.
    assert.equal((await s.call('approver', 'POST', `${A}/join-code`, {})).status, 403);
    const { code } = await (await s.call('owner', 'POST', `${A}/join-code`, {})).json();
    assert.match(code, /^ACME-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.ok(!JSON.stringify(s.db.prepare('SELECT * FROM tenant_join_codes').all()).includes(code));
    assert.deepEqual(Object.keys(await (await s.call('owner', 'GET', `${A}/join-code`)).json()).sort(), ['active', 'createdAt']);

    const wrongName = await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'Không Có', code });
    const wrongCode = await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'acme', code: 'ACME-AAAA-AAAA' });
    assert.equal(wrongName.status, 400);
    assert.equal((await wrongName.json()).message, (await wrongCode.json()).message, 'không lộ công ty nào tồn tại qua mã');
    assert.equal((await s.call('newbie', 'GET', `${A}/records/bookings`)).status, 404);

    // Tên không phân biệt hoa/thường; mã không phân biệt hoa/thường, gạch nối.
    const ok = await (await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'ACME', code: code.toLowerCase().replace(/-/g, ' ') })).json();
    assert.equal(ok.joined, false, 'có mã vẫn phải chờ duyệt');
    assert.equal((await s.call('newbie', 'GET', `${A}/records/bookings`)).status, 404);
    assert.equal((await s.call('owner', 'POST', `${A}/join-requests/${ok.request.id}/approve`, { roles: ['viewer'] })).status, 200);
    const me = await (await s.call('newbie', 'GET', '/api/fw/me')).json();
    assert.deepEqual(me.tenants.map((t: { tenantId: string; roles: string[] }) => [t.tenantId, t.roles]), [['acme', ['viewer']]]);
    // Viewer đọc được dữ liệu, không ghi được.
    assert.equal((await s.call('newbie', 'GET', `${A}/records/bookings`)).status, 200);
    assert.equal((await s.call('newbie', 'POST', `${A}/records/bookings`, { records: [{ bookingRecordId: 'x' }] })).status, 403);

    // Đổi mã: mã cũ không còn vào được (thử bằng người khác).
    await s.call('owner', 'POST', `${A}/join-code`, {});
    assert.equal((await s.call('other', 'POST', '/api/fw/join', { companyName: 'acme', code })).status, 400);
    // Giới hạn đoán mã.
    for (let i = 0; i < 4; i++) await s.call('other', 'POST', '/api/fw/join', { companyName: 'acme', code: `ACME-BBBB-BBB${i}` });
    const locked = await (await s.call('other', 'POST', '/api/fw/join', { companyName: 'acme', code: 'ACME-CCCC-CCCC' })).json();
    assert.match(locked.message, /sai quá nhiều lần/);
    // Thu hồi mã: không còn ai vào bằng mã được.
    assert.equal((await s.call('owner', 'DELETE', `${A}/join-code`, {})).status, 200);
    assert.equal((await (await s.call('owner', 'GET', `${A}/join-code`)).json()).active, false);
  } finally {
    await s.close();
  }
});

test('vào công ty chỉ bằng tên: tạo yêu cầu, chưa được xem gì; chỉ owner công ty đó duyệt; owner công ty khác không duyệt được', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    const r = await (await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'Acme' })).json();
    assert.equal(r.joined, false);
    assert.equal(r.request.status, 'pending');
    // Gửi lại không tạo trùng.
    assert.equal((await (await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'acme' })).json()).request.id, r.request.id);
    assert.equal((await s.call('newbie', 'GET', `${A}/records/creators`)).status, 404, 'chờ duyệt thì chưa xem được');
    assert.equal((await (await s.call('newbie', 'GET', '/api/fw/me')).json()).joinRequests[0].status, 'pending');
    // Owner thấy thông báo + danh sách chờ.
    assert.ok(channelRepo(s.db, 'acme').notifications().some((n) => n.kind === 'member.join_request'));
    assert.equal((await s.call('viewer', 'GET', `${A}/join-requests`)).status, 403);
    assert.equal((await (await s.call('owner', 'GET', `${A}/join-requests`)).json()).length, 1);
    // Owner Globex không duyệt hộ được (khác tenant → 404/400).
    assert.notEqual((await s.call('other', 'POST', `/api/fw/tenants/globex/join-requests/${r.request.id}/approve`, {})).status, 200);
    const ok = await s.call('owner', 'POST', `${A}/join-requests/${r.request.id}/approve`, { roles: ['viewer'] });
    assert.equal(ok.status, 200);
    assert.equal((await s.call('newbie', 'GET', `${A}/records/creators`)).status, 200);
    // Tên không tồn tại → báo không tìm thấy.
    assert.equal((await s.call('other', 'POST', '/api/fw/join', { companyName: 'Không Có Thật' })).status, 400);
  } finally {
    await s.close();
  }
});

test('dữ liệu app theo công ty: Acme ghi booking/creator, Globex không thấy; replace thay cả danh sách; loại dữ liệu lạ bị chặn', async () => {
  const s = await start();
  try {
    const put = (who: 'owner' | 'other', t: string, c: string, records: unknown[], replace = false) => s.call(who, 'POST', `/api/fw/tenants/${t}/records/${c}`, { records, replace });
    assert.equal((await put('owner', 'acme', 'bookings', [{ bookingRecordId: 'BK-1', creatorName: 'A' }, { bookingRecordId: 'BK-2' }])).status, 200);
    assert.equal((await put('owner', 'acme', 'creators', [{ id: 'c1', username: '@a' }])).status, 200);
    assert.equal((await (await s.call('owner', 'GET', '/api/fw/tenants/acme/records/bookings')).json()).length, 2);
    assert.equal((await (await s.call('other', 'GET', '/api/fw/tenants/globex/records/bookings')).json()).length, 0);
    assert.equal((await s.call('other', 'GET', '/api/fw/tenants/acme/records/bookings')).status, 404);
    assert.equal((await put('other', 'acme', 'bookings', [{ bookingRecordId: 'hack' }])).status, 404);
    await put('owner', 'acme', 'bookings', [{ bookingRecordId: 'BK-3' }], true);
    assert.deepEqual((await (await s.call('owner', 'GET', '/api/fw/tenants/acme/records/bookings')).json()).map((b: { bookingRecordId: string }) => b.bookingRecordId), ['BK-3']);
    assert.equal((await put('owner', 'acme', 'secrets', [{ id: 'x' }])).status, 400);
    assert.equal((await put('owner', 'acme', 'bookings', [{ khongCoId: 1 }])).status, 400);
    assert.equal((await s.call('owner', 'DELETE', '/api/fw/tenants/acme/records/bookings/BK-3', {})).status, 200);
  } finally {
    await s.close();
  }
});

test('HTTP: tiến độ campaign cho màn chính — chỉ đếm người đã duyệt, thành viên đọc được, người ngoài không thấy', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    const c = await (await s.call('owner', 'POST', `${A}/campaigns`, { templateId: 'seasonal-gifting', name: 'Hè' })).json();
    const r = await s.call('viewer', 'GET', `${A}/campaign-progress`);
    assert.equal(r.status, 200);
    const p = (await r.json())[c.id];
    assert.deepEqual(p, { approved: 0, contacted: 0, replied: 0, confirmed: 0, noResponse: 0, overBudget: 0, declined: 0, needsHuman: 0 });
    assert.equal((await s.call('other', 'GET', `${A}/campaign-progress`)).status, 404);
  } finally {
    await s.close();
  }
});

test('HTTP: gợi ý hướng booking → tạo từ hướng (server tự tính số) → chỉ approver duyệt → không có gì được gửi', async () => {
  const s = await start();
  const A = '/api/fw/tenants/acme';
  const product = { id: 'p1', name: 'Balo Senda', category: 'balo du lịch', price: 450000 };
  try {
    const r = await s.call('viewer', 'POST', `${A}/directions`, { month: '2027-06', product });
    assert.equal(r.status, 200);
    const list = await r.json();
    assert.ok(list.length >= 3);
    assert.equal((await s.call('other', 'POST', `${A}/directions`, { month: '2027-06', product })).status, 404);
    assert.equal((await s.call('owner', 'POST', `${A}/directions`, { month: 'xx', product })).status >= 400, true);

    // Viewer không tạo được; client không áp đặt được số liệu ngoài hai ô chỉnh nhanh.
    assert.equal((await s.call('viewer', 'POST', `${A}/campaigns/from-direction`, { month: '2027-06', product, directionId: list[0].id })).status, 403);
    const made = await s.call('owner', 'POST', `${A}/campaigns/from-direction`, { month: '2027-06', product, directionId: list[0].id, targetConfirmed: 12, budgetPerKolVnd: 800000, plannedContactCount: 1 });
    assert.equal(made.status, 200);
    const c = await made.json();
    assert.equal(c.status, 'SUGGESTED');
    assert.equal(c.targetConfirmed, 12);
    assert.ok(c.plannedContactCount > 12);
    assert.equal(c.product.name, 'Balo Senda');
    assert.equal(c.direction.budgetPerKolVnd, 800000);
    // Trùng hướng + sản phẩm + tháng bị chặn.
    assert.equal((await s.call('owner', 'POST', `${A}/campaigns/from-direction`, { month: '2027-06', product, directionId: list[0].id })).status, 409);
    // Chỉ approver duyệt; chưa duyệt thì chưa có lượt gửi nào.
    assert.equal((await s.call('owner', 'POST', `${A}/campaigns/${c.id}/approve`, {})).status, 403);
    assert.equal((await s.call('approver', 'POST', `${A}/campaigns/${c.id}/approve`, {})).status, 200);
    const after = await (await s.call('owner', 'GET', `${A}/campaigns`)).json();
    assert.equal(after[0].status, 'BRIEFING');
    assert.equal(after[0].booking, null);
    assert.equal((await s.call('other', 'POST', `${A}/campaigns/from-direction`, { month: '2027-06', product, directionId: list[0].id })).status, 404);
  } finally {
    await s.close();
  }
});

test('đăng nhập bằng email + mật khẩu: chỉ quản trị nền tảng cấp tài khoản; sai thì báo chung; khóa tạm sau 5 lần sai', async () => {
  const s = await start();
  try {
    const body = { email: 'newbie@nowhere.test', password: 'matkhau-dai-1', name: 'Newbie' };
    assert.equal((await s.call('owner', 'POST', '/api/fw/admin/users/password', body)).status, 403, 'người thường không cấp tài khoản được');
    assert.equal((await s.call(null, 'POST', '/api/fw/admin/users/password', body)).status, 401);
    // Biến owner@acme thành quản trị nền tảng để cấp tài khoản.
    s.db.prepare('INSERT INTO platform_admins (user_id, created_at) VALUES (?, ?)').run(s.users.owner.userId, new Date().toISOString());
    assert.equal((await s.call('owner', 'POST', '/api/fw/admin/users/password', { ...body, password: 'ngan' })).status, 400, 'mật khẩu < 8 ký tự bị từ chối');
    assert.equal((await s.call('owner', 'POST', '/api/fw/admin/users/password', { ...body, email: 'khong-phai-email' })).status, 400);
    assert.equal((await s.call('owner', 'POST', '/api/fw/admin/users/password', body)).status, 200);

    const login = (email: string, password: string) => fetch(s.base + '/api/fw/auth/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const ok = await login('NEWBIE@nowhere.test', 'matkhau-dai-1');
    assert.equal(ok.status, 200);
    const cookie = ok.headers.get('set-cookie') ?? '';
    assert.match(cookie, /cf_session=/);
    assert.match(cookie, /HttpOnly/);
    const me = await fetch(s.base + '/api/fw/me', { headers: { cookie: cookie.split(';')[0] } });
    assert.equal((await me.json()).user.email, 'newbie@nowhere.test');
    assert.equal((await fetch(s.base + '/api/fw/auth/password', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })).status, 415);

    const wrong = await login('newbie@nowhere.test', 'sai-mat-khau');
    const nouser = await login('khong-co@nowhere.test', 'sai-mat-khau');
    assert.deepEqual([wrong.status, nouser.status], [401, 401]);
    assert.equal((await wrong.json()).message, (await nouser.json()).message, 'không lộ email có tồn tại hay không');
    for (let i = 0; i < 4; i++) await login('newbie@nowhere.test', 'sai');
    assert.equal((await login('newbie@nowhere.test', 'matkhau-dai-1')).status, 429, 'bị khóa tạm dù nhập đúng');
  } finally {
    await s.close();
  }
});

test('tự đăng ký bằng email + mật khẩu: email nào cũng tạo được nhưng chưa vào được công ty; email đã có thì từ chối', async () => {
  const s = await start();
  try {
    const reg = (email: string, password: string) => fetch(s.base + '/api/fw/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    assert.equal((await reg('khong-phai-email', 'matkhau-dai-1')).status, 400);
    assert.equal((await reg('moi@gmail.test', 'ngan')).status, 400);
    const ok = await reg('Moi@gmail.test', 'matkhau-dai-1');
    assert.equal(ok.status, 200);
    const cookie = (ok.headers.get('set-cookie') ?? '').split(';')[0];
    const me = await (await fetch(s.base + '/api/fw/me', { headers: { cookie } })).json();
    assert.equal(me.user.email, 'moi@gmail.test');
    assert.equal((me.tenants ?? []).length, 0, 'tài khoản mới chưa thuộc công ty nào');
    // Email đã có tài khoản (kể cả thành viên được mời sẵn) không đăng ký đè được.
    assert.equal((await reg('moi@gmail.test', 'mat-khau-khac-1')).status, 409);
    assert.equal((await reg('owner@acme.test', 'mat-khau-khac-1')).status, 409);
    const login = await fetch(s.base + '/api/fw/auth/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'moi@gmail.test', password: 'matkhau-dai-1' }) });
    assert.equal(login.status, 200);
  } finally {
    await s.close();
  }
});

test('quản trị nền tảng xem và duyệt yêu cầu vào công ty bất kỳ; người thường thì không', async () => {
  const logs: string[] = [];
  const orig = console.log;
  console.log = (...a: unknown[]) => void logs.push(a.join(' '));
  let s: Awaited<ReturnType<typeof start>>;
  try {
    s = await start();
  } finally {
    console.log = orig;
  }
  try {
    const token = logs.join('\n').match(/setup-admin\?token=([\w-]+)/)?.[1];
    assert.equal((await s.call('viewer', 'GET', `/api/fw/setup-admin?token=${token}`)).status, 302);
    // Chỉ gõ tên công ty, không mã: thành yêu cầu chờ duyệt.
    const sent = await (await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'acme' })).json();
    assert.equal(sent.joined, false);
    // Người thường không xem/duyệt được ở cấp nền tảng.
    assert.equal((await s.call('approver', 'GET', '/api/fw/admin/join-requests')).status, 403);
    assert.equal((await s.call('approver', 'POST', `/api/fw/admin/join-requests/${sent.request.id}/approve`, {})).status, 403);
    // Admin thấy yêu cầu (kèm tên công ty) và duyệt được dù không phải thành viên Acme.
    const list = await (await s.call('viewer', 'GET', '/api/fw/admin/join-requests')).json();
    assert.deepEqual(list.map((j: { email: string; tenantName: string }) => [j.email, j.tenantName]), [['newbie@nowhere.test', 'Acme']]);
    const ok = await s.call('viewer', 'POST', `/api/fw/admin/join-requests/${sent.request.id}/approve`, { roles: ['viewer'] });
    assert.equal(ok.status, 200);
    const me = await (await s.call('newbie', 'GET', '/api/fw/me')).json();
    assert.deepEqual(me.tenants.map((t: { tenantId: string; roles: string[] }) => [t.tenantId, t.roles]), [['acme', ['viewer']]]);
    assert.equal((await (await s.call('viewer', 'GET', '/api/fw/admin/join-requests')).json()).length, 0);
    // Duyệt lần hai báo đã xử lý.
    assert.equal((await s.call('viewer', 'POST', `/api/fw/admin/join-requests/${sent.request.id}/approve`, {})).status, 400);
  } finally {
    await s!.close();
  }
});

test('nhắc việc qua email: mỗi người tự bật cho mình; chỉ gửi tới email của chính họ, 1 thư/ngày, không gửi khi chưa kết nối Gmail', async () => {
  const { runDigests } = await import('../../../server/framework/digest');
  const { createPluginContext } = await import('../../framework/storage/pluginContext');
  const { tenantRecords } = await import('../../framework/storage/workspaceStore');
  const s = await start();
  const A = '/api/fw/tenants/acme';
  try {
    assert.deepEqual(await (await s.call('viewer', 'GET', `${A}/digest-prefs`)).json(), { daily: false, weekly: false });
    assert.deepEqual(await (await s.call('viewer', 'PUT', `${A}/digest-prefs`, { daily: true })).json(), { daily: true, weekly: false });
    assert.equal((await s.call('other', 'GET', `${A}/digest-prefs`)).status, 404);
    tenantRecords(s.db, 'acme').put('bookings', [{ bookingRecordId: 'B1', bookingStatus: 'Accepted', castingDate: '2026-12-01', creatorName: 'Mai Anh', ownerPic: 'H' }], 'bookingRecordId', s.users.owner.userId, true);

    const gmail = s.runtime.registry.get('channel', 'gmail') as unknown as { send: (...a: unknown[]) => Promise<unknown> };
    const sent: Array<{ to: string; subject: string; body: string }> = [];
    gmail.send = async (_c, _a, m) => (sent.push({ to: (m as { recipient: { address: string } }).recipient.address, subject: String((m as { subject?: string }).subject), body: (m as { body: string }).body }), { externalId: 'x', threadKey: 't', sentAt: '' });
    const NOW = new Date(2026, 11, 21, 9); // thứ 2
    assert.equal(await runDigests(s.runtime.app, NOW), 0, 'chưa kết nối Gmail thì không gửi');

    createPluginContext(s.runtime.app.plugin, 'acme', 'gmail', tenantScope(s.db, 'acme').getConfig().config).sessions.save(s.users.viewer.userId, { refreshToken: 'r', email: 'viewer@acme.test', connectedAt: '' });
    assert.equal(await runDigests(s.runtime.app, new Date(2026, 11, 21, 7)), 0, 'trước 8h không gửi');
    assert.equal(await runDigests(s.runtime.app, NOW), 1);
    assert.equal(sent[0].to, 'viewer@acme.test');
    assert.match(sent[0].body, /Mai Anh/);
    assert.equal(await runDigests(s.runtime.app, NOW), 0, 'một ngày một thư');
  } finally {
    await s.close();
  }
});

test('quản trị nền tảng kick người dùng: gỡ khỏi công ty, thu hồi phiên, chặn đăng nhập; không kick được mình/admin khác/chủ duy nhất; khôi phục được', async () => {
  const s = await start();
  const admin = createOnboardingStore(s.db).grantAdmin('boss@platform.test');
  const adminCookie = `${SESSION_COOKIE}=${s.auth.createSession(admin.userId).token}`;
  const call = (method: string, url: string) => fetch(s.base + url, { method, headers: { cookie: adminCookie, 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
  try {
    assert.equal((await s.call('owner', 'GET', '/api/fw/admin/users')).status, 403, 'chủ công ty không phải quản trị nền tảng');
    assert.equal((await s.call('viewer', 'POST', `/api/fw/admin/users/${s.users.approver.userId}/kick`, {})).status, 403);
    const list = await (await call('GET', '/api/fw/admin/users')).json();
    assert.ok(list.some((u: { email: string; tenants: unknown[] }) => u.email === 'viewer@acme.test' && u.tenants.length === 1));

    assert.equal((await call('POST', `/api/fw/admin/users/${admin.userId}/kick`)).status >= 400, true, 'không tự kick mình');
    assert.equal((await call('POST', `/api/fw/admin/users/${s.users.owner.userId}/kick`)).status >= 400, true, 'chủ duy nhất của công ty thì phải chọn chủ khác trước');

    assert.equal((await s.call('viewer', 'GET', '/api/fw/me')).status, 200);
    assert.equal((await call('POST', `/api/fw/admin/users/${s.users.viewer.userId}/kick`)).status, 200);
    assert.equal((await s.call('viewer', 'GET', '/api/fw/me')).status, 401, 'phiên bị thu hồi');
    assert.equal(tenantScope(s.db, 'acme').getMembership(s.users.viewer.userId), null);
    assert.equal(s.auth.resolveSession(s.auth.createSession(s.users.viewer.userId).token), null, 'bị chặn thì phiên mới cũng vô hiệu');

    assert.equal((await call('POST', `/api/fw/admin/users/${s.users.viewer.userId}/restore`)).status, 200);
    assert.equal((await s.call('viewer', 'GET', '/api/fw/me')).status, 200);
    assert.deepEqual((await (await s.call('viewer', 'GET', '/api/fw/me')).json()).tenants, [], 'khôi phục xong vẫn chưa thuộc công ty nào');
  } finally {
    await s.close();
  }
});

test('Admin hệ thống xin vào công ty thì vào thẳng, không cần duyệt', async () => {
  const s = await start();
  try {
    createOnboardingStore(s.db).grantAdmin(s.users.newbie.email);
    const r = await (await s.call('newbie', 'POST', '/api/fw/join', { companyName: 'Acme' })).json();
    assert.equal(r.joined, true);
    const me = await (await s.call('newbie', 'GET', '/api/fw/me')).json();
    assert.deepEqual(me.tenants[0].roles.sort(), ['approver', 'owner']);
  } finally {
    await s.close();
  }
});

test('tên tài khoản: đặt qua quản trị, đăng nhập bằng tên hoặc email (không phân biệt hoa thường), không trùng, sai định dạng bị từ chối', async () => {
  const s = await start();
  try {
    createOnboardingStore(s.db).grantAdmin(s.users.owner.email);
    const call = (who: 'owner' | 'viewer', body: Record<string, unknown>) => s.call(who, 'POST', '/api/fw/admin/users/password', body);
    assert.equal((await call('viewer', { email: 'demo@x.test', password: 'Abc123456', username: 'demo' })).status, 403);
    assert.equal((await call('owner', { email: 'demo@x.test', password: 'Abc123456', username: 'demo' })).status, 200);
    const login = (identifier: string, password: string) => fetch(s.base + '/api/fw/auth/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: identifier, password }) });
    assert.equal((await login('demo', 'Abc123456')).status, 200);
    assert.equal((await login('  DEMO ', 'Abc123456')).status, 200, 'không phân biệt hoa thường');
    assert.equal((await login('demo@x.test', 'Abc123456')).status, 200, 'vẫn đăng nhập bằng email được');
    assert.equal((await login('demo', 'sai-mat-khau')).status, 401);
    assert.equal((await login('khong-co', 'Abc123456')).status, 401);
    assert.equal((await call('owner', { email: 'other@x.test', password: 'Abc123456', username: 'demo' })).status, 400, 'trùng tên');
    assert.equal((await call('owner', { email: 'other@x.test', password: 'Abc123456', username: 'a b' })).status, 400, 'sai định dạng');
    assert.equal((await call('owner', { email: 'other@x.test', password: 'Abc123456', username: 'x@y' })).status, 400, 'không cho chứa @');
  } finally {
    await s.close();
  }
});

test('QR xem thử: mã đúng mở phiên chỉ-xem; mã sai/đã thu hồi/tài khoản bị nâng quyền hoặc là admin thì bị từ chối', async () => {
  const s = await start();
  try {
    const crypto = await import('node:crypto');
    const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');
    const token = 'demo-token-demo-token-demo-token-1234';
    const link = (t: string) => fetch(s.base + '/api/fw/demo/enter?t=' + encodeURIComponent(t), { redirect: 'manual' });
    s.db.prepare('INSERT INTO demo_links (token_hash, user_id, created_at) VALUES (?, ?, ?)').run(hash(token), s.users.viewer.userId, new Date().toISOString());
    const ok = await link(token);
    assert.equal(ok.status, 302);
    assert.match(ok.headers.get('location') ?? '', /hello=1/, 'sau khi quét phải hiện màn chào');
    const cookie = (ok.headers.get('set-cookie') ?? '').split(';')[0];
    const me = await (await fetch(s.base + '/api/fw/me', { headers: { cookie } })).json() as { user: { email: string } };
    assert.equal(me.user.email, s.users.viewer.email);
    assert.equal((await fetch(s.base + `/api/fw/tenants/acme/campaigns`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{}' })).status, 403, 'phiên QR không ghi được');
    assert.equal((await link('mã-sai-mã-sai-mã-sai-mã-sai-1234')).status, 403);
    assert.equal((await link('x')).status, 403);
    s.db.prepare('UPDATE memberships SET roles = ? WHERE user_id = ?').run(JSON.stringify(['viewer', 'approver']), s.users.viewer.userId);
    assert.equal((await link(token)).status, 403, 'bị nâng quyền thì mã không còn dùng được');
    s.db.prepare('UPDATE memberships SET roles = ? WHERE user_id = ?').run(JSON.stringify(['viewer']), s.users.viewer.userId);
    assert.equal((await link(token)).status, 302);
    s.db.prepare('UPDATE demo_links SET revoked_at = ?').run(new Date().toISOString());
    assert.equal((await link(token)).status, 403, 'đã thu hồi');
  } finally {
    await s.close();
  }
});
