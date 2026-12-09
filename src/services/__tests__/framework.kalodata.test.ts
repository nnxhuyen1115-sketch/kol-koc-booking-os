import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createKalodataProvider, dateRangeFor, normalizeKalodataRow, type FetchLike } from '../../../plugins/kalodata';
import { mergeTenantConfig } from '../../framework/core/config/tenantConfig';
import { PluginConfigError, PluginError, TransientPluginError, type ResearchQuery } from '../../framework/core/plugins/types';
import { openFrameworkDb } from '../../framework/storage/db';
import { createPluginContext, createSecretStore } from '../../framework/storage/pluginContext';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { createPlatformStore } from '../../framework/storage/tenantStore';
import { assertResearchProviderContract } from '../../framework/testing/contracts';

const row = (i: number, over: Record<string, unknown> = {}) => ({
  creator: { creator_id: `id${i}`, creator_handle: `@koc${i}`, creator_nickname: `KOC ${i}`, creator_followers: String(10_000 * i), category: 'Balo' },
  revenue: 200_000_000 - i * 1_000_000,
  engagement_rate: i % 2 ? 4.5 : 0.045,
  ...over
});

/** Kalodata giả: trả các trang từ danh sách, ghi lại header + body từng lời gọi. */
const fakeKalodata = (rows: unknown[], status = 200, code = 0) => {
  const calls: Array<{ key: string; body: Record<string, unknown> }> = [];
  const f: FetchLike = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ key: init.headers['secret-key'], body });
    const size = body.page_size as number;
    const page = rows.slice((body.page_number - 1) * size, body.page_number * size);
    return { ok: status < 400, status, json: async () => ({ code, message: code ? 'quota exceeded' : 'ok', data: { list: page } }) };
  };
  return { f, calls };
};

const query = (over: Partial<ResearchQuery> = {}): ResearchQuery => ({
  category: 'Balo',
  keywords: [],
  followersMin: null,
  gmvMin: null,
  gmvWindowDays: 30,
  engagementMin: null,
  ageRange: '18-30',
  excludeExternalIds: [],
  limit: 10,
  ...over
});

const setup = () => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  const keyring = createTenantKeyring(db, crypto.randomBytes(32));
  const secrets = createSecretStore(db, keyring);
  const logs: string[] = [];
  const deps = { db, keyring, secrets, logSink: (_l: string, line: string, data?: unknown) => logs.push(line + JSON.stringify(data ?? '')) };
  const cfg = mergeTenantConfig({ research: { providers: ['kalodata'] } });
  return { secrets, logs, ctx: (t: string) => createPluginContext(deps, t, 'kalodata', cfg) };
};

test('chuẩn hóa dòng Kalodata: số dạng chuỗi, tỷ lệ % → 0–1, thiếu số liệu thì null, không handle thì bỏ', () => {
  const c = normalizeKalodataRow(row(3), 30, '2026-12-01T00:00:00.000Z', null)!;
  assert.deepEqual([c.source, c.externalId, c.handle, c.displayName, c.metrics.followers, c.metrics.engagementRate, c.metrics.gmvWindowDays], ['kalodata', 'id3', 'koc3', 'KOC 3', 30_000, 0.045, 30]);
  assert.equal(c.metrics.avgViews, null);
  assert.equal(c.metrics.ageRange, null);
  assert.deepEqual(c.contacts, [{ channel: 'tiktok', address: 'https://www.tiktok.com/@koc3', source: 'kalodata' }]);
  assert.equal(normalizeKalodataRow(row(2, { engagement_rate: 450 }), 30, '2026-12-01T00:00:00.000Z', null)!.metrics.engagementRate, null);
  assert.equal(normalizeKalodataRow({ creator: { creator_nickname: 'không handle' } }, 30, '2026-12-01T00:00:00.000Z', null), null);
  assert.deepEqual([dateRangeFor(7).range, dateRangeFor(30).range, dateRangeFor(60).range, dateRangeFor(null).days], ['last7Day', 'last30Day', 'last90Day', 30]);
});

test('Kalodata qua bộ kiểm tra hợp đồng ResearchProvider', async () => {
  const { secrets, ctx } = setup();
  secrets.forTenant('acme').set('kalodata.apiKey', 'acme-secret', null);
  const { f } = fakeKalodata(Array.from({ length: 20 }, (_, i) => row(i + 1)));
  await assertResearchProviderContract(createKalodataProvider({ fetch: f, pageSize: 5 }), ctx('acme'));
});

test('Kalodata: phân trang tới đủ limit, bỏ người đã loại, lọc GMV/follower, báo filter không hỗ trợ', async () => {
  const { secrets, ctx } = setup();
  secrets.forTenant('acme').set('kalodata.apiKey', 'acme-secret', null);
  const { f, calls } = fakeKalodata(Array.from({ length: 30 }, (_, i) => row(i + 1)));
  const res = await createKalodataProvider({ fetch: f, pageSize: 5 }).search(ctx('acme'), query({ limit: 8, excludeExternalIds: ['id1', 'id2'], followersMin: 30_000 }));
  assert.equal(res.creators.length, 8);
  assert.equal(res.creators[0].externalId, 'id3');
  assert.ok(res.creators.every((c) => (c.metrics.followers ?? 0) >= 30_000));
  assert.deepEqual(res.unsupportedFilters, ['ageRange', 'engagementMin']);
  assert.deepEqual(calls.map((c) => c.body.page_number), [1, 2]);
  assert.deepEqual([calls[0].body.keyword, calls[0].body.date_range, calls[0].body.region], ['Balo', 'last30Day', 'VN']);
});

test('Kalodata dùng đúng API key của tenant đang chạy; không có key thì báo cấu hình; key không lọt vào log', async () => {
  const { secrets, ctx, logs } = setup();
  secrets.forTenant('acme').set('kalodata.apiKey', 'acme-secret', null);
  secrets.forTenant('globex').set('kalodata.apiKey', 'globex-secret', null);
  const { f, calls } = fakeKalodata([row(1)]);
  const p = createKalodataProvider({ fetch: f });
  await p.search(ctx('acme'), query());
  await p.search(ctx('globex'), query());
  assert.deepEqual(calls.map((c) => c.key), ['acme-secret', 'globex-secret']);
  assert.ok(!logs.join('\n').includes('secret'));

  const fresh = setup();
  await assert.rejects(createKalodataProvider({ fetch: f }).search(fresh.ctx('acme'), query()), PluginConfigError);
  // Khóa dùng chung chỉ dùng khi tenant chưa có khóa riêng.
  const shared = fakeKalodata([row(1)]);
  await createKalodataProvider({ fetch: shared.f, sharedApiKey: 'server-key' }).search(fresh.ctx('acme'), query());
  fresh.secrets.forTenant('acme').set('kalodata.apiKey', 'own-key', null);
  await createKalodataProvider({ fetch: shared.f, sharedApiKey: 'server-key' }).search(fresh.ctx('acme'), query());
  assert.deepEqual(shared.calls.map((c) => c.key), ['server-key', 'own-key']);
});

test('Kalodata: lỗi được phân loại đúng (key sai, quá tải/5xx/mạng thử lại được, lỗi nghiệp vụ)', async () => {
  const { secrets, ctx } = setup();
  secrets.forTenant('acme').set('kalodata.apiKey', 'k', null);
  const run = (f: FetchLike) => createKalodataProvider({ fetch: f }).search(ctx('acme'), query());
  await assert.rejects(run(fakeKalodata([], 401).f), PluginConfigError);
  await assert.rejects(run(fakeKalodata([], 429).f), (e: unknown) => e instanceof TransientPluginError && e.retryable);
  await assert.rejects(run(fakeKalodata([], 503).f), TransientPluginError);
  await assert.rejects(run(async () => { throw new Error('ECONNRESET'); }), TransientPluginError);
  await assert.rejects(run(fakeKalodata([], 200, 40001).f), (e: unknown) => e instanceof PluginError && !(e as PluginError).retryable && /quota exceeded/.test((e as Error).message));
});

test('Kalodata: đọc tỷ lệ chuyển đổi (% hoặc tỷ lệ); điểm cộng khi có, không coi là thiếu khi không có', async () => {
  const { normalizeKalodataRow } = await import('../../../plugins/kalodata');
  const { scoreCreator } = await import('../../framework/core/campaign/research');
  const at = '2026-12-08T00:00:00Z';
  const a = normalizeKalodataRow({ creator_handle: 'a', conversion_rate: 4 }, 30, at, 'balo')!;
  const b = normalizeKalodataRow({ creator_handle: 'b', cvr: 0.02 }, 30, at, 'balo')!;
  const c = normalizeKalodataRow({ creator_handle: 'c' }, 30, at, 'balo')!;
  assert.equal(a.metrics.conversionRate, 0.04);
  assert.equal(b.metrics.conversionRate, 0.02);
  assert.equal(c.metrics.conversionRate, null);
  const crit = { category: 'balo' } as never;
  assert.ok(scoreCreator(a, crit).reasons.includes('Chuyển đổi tốt'));
  assert.deepEqual(scoreCreator(c, crit).reasons.filter((r) => r.includes('Thiếu')), scoreCreator({ ...c, metrics: { ...c.metrics, conversionRate: undefined } }, crit).reasons.filter((r) => r.includes('Thiếu')));
});
