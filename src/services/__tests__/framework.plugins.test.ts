import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createMockChannelAdapter, createMockLlmProvider, createMockResearchProvider } from '../../../plugins/mock';
import { DEFAULT_TENANT_CONFIG, mergeTenantConfig } from '../../framework/core/config/tenantConfig';
import { createPluginRegistry, PluginNotAvailableError, PluginRegistrationError } from '../../framework/core/plugins/registry';
import { RecipientUnavailableError, SessionExpiredError, TransientPluginError } from '../../framework/core/plugins/types';
import { openFrameworkDb } from '../../framework/storage/db';
import { createPluginContext, createPluginLogger, createSecretStore, createSessionStore } from '../../framework/storage/pluginContext';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { createPlatformStore } from '../../framework/storage/tenantStore';
import { assertChannelAdapterContract, assertResearchProviderContract } from '../../framework/testing/contracts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const env = () => {
  const db = openFrameworkDb(':memory:');
  const platform = createPlatformStore(db);
  platform.createTenant({ tenantId: 'acme', name: 'Acme' });
  platform.createTenant({ tenantId: 'globex', name: 'Globex' });
  const keyring = createTenantKeyring(db, crypto.randomBytes(32));
  const secrets = createSecretStore(db, keyring);
  const logs: string[] = [];
  const deps = { db, keyring, secrets, logSink: (_l: string, line: string, data?: unknown) => logs.push(line + JSON.stringify(data ?? '')) };
  const cfg = mergeTenantConfig({
    research: { providers: ['mock-research'] },
    channels: { priority: ['mock-chat', 'mock-mail'] },
    rateLimits: {
      'mock-chat': { perHour: 5, perDay: 20, minDelaySec: 0, maxDelaySec: 0, batchSize: 5 },
      'mock-mail': { perHour: 5, perDay: 20, minDelaySec: 0, maxDelaySec: 0, batchSize: 5 }
    },
    llm: { provider: 'mock-llm' }
  });
  return { db, keyring, secrets, deps, logs, cfg, ctx: (tenantId: string, pluginId: string) => createPluginContext(deps, tenantId, pluginId, cfg) };
};

const listFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []));

test('ranh giới: core/storage/testing của framework không import plugin cụ thể hay SDK của nền tảng', () => {
  const files = listFiles(path.join(ROOT, 'src/framework'));
  assert.ok(files.length >= 8);
  const forbiddenName = /kalodata|zalo|gmail|tiktok|fastmoss|@google\/genai|playwright/i;
  const frameworkDir = path.join(ROOT, 'src/framework') + path.sep;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:import|export)[^'"]*from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      const spec = m[1] ?? m[2];
      const where = `${path.relative(ROOT, f)} import "${spec}"`;
      assert.ok(!forbiddenName.test(spec), `${where} — core chỉ được dùng interface`);
      // Import tương đối chỉ được trỏ vào bên trong src/framework (không vào plugins/ hay server/).
      if (spec.startsWith('.')) assert.ok(path.resolve(path.dirname(f), spec).startsWith(frameworkDir), `${where} — ra ngoài framework`);
      else assert.ok(spec.startsWith('node:'), `${where} — core chỉ dùng thư viện chuẩn của Node`);
    }
  }
});

test('registry: đăng ký, lấy theo loại, từ chối plugin sai hình dạng hoặc trùng id', () => {
  const reg = createPluginRegistry();
  reg.register(createMockResearchProvider()).register(createMockChannelAdapter()).register(createMockLlmProvider());
  assert.equal(reg.get('research', 'mock-research')?.displayName, 'Nguồn giả lập');
  assert.equal(reg.get('channel', 'khong-co'), null);
  assert.equal(reg.list('channel').length, 1);
  assert.throws(() => reg.register(createMockChannelAdapter()), PluginRegistrationError);
  assert.throws(() => reg.register({ id: 'Bad Id', kind: 'llm', displayName: 'x', generate: async () => '' }), /id plugin/);
  assert.throws(() => reg.register({ id: 'half', kind: 'channel', displayName: 'x' } as never), /thiếu hàm checkSession/);
});

test('registry: resolve theo config tenant, đúng thứ tự kênh ưu tiên; thiếu plugin thì báo rõ', () => {
  const reg = createPluginRegistry();
  reg.register(createMockResearchProvider()).register(createMockChannelAdapter({ id: 'mock-chat' }));
  reg.register(createMockChannelAdapter({ id: 'mock-mail', addressKind: 'email' })).register(createMockLlmProvider());
  const { cfg } = env();
  const p = reg.resolveForTenant(cfg);
  assert.deepEqual(p.channels.map((c) => c.id), ['mock-chat', 'mock-mail']);
  assert.equal(p.llm?.id, 'mock-llm');
  assert.equal(reg.resolveForTenant({ ...cfg, llm: { provider: null } }).llm, null);
  assert.throws(() => reg.resolveForTenant(DEFAULT_TENANT_CONFIG), (e: unknown) => e instanceof PluginNotAvailableError && e.missing.includes('research/internal-list') && e.missing.includes('channel/zalo'));
});

test('secret: plugin chỉ đọc được namespace của mình và chỉ của tenant đang chạy', () => {
  const { secrets, ctx } = env();
  secrets.forTenant('acme').set('mock-research.apiKey', 'acme-key', null);
  secrets.forTenant('globex').set('mock-research.apiKey', 'globex-key', null);
  secrets.forTenant('acme').set('mock-llm.apiKey', 'llm-key', null);
  assert.equal(ctx('acme', 'mock-research').secrets.get('apiKey'), 'acme-key');
  assert.equal(ctx('globex', 'mock-research').secrets.get('apiKey'), 'globex-key');
  assert.equal(ctx('acme', 'mock-chat').secrets.get('apiKey'), null);
  assert.equal(ctx('acme', 'mock-research').secrets.get('../mock-llm.apiKey'), null);
  assert.deepEqual(secrets.forTenant('acme').list().map((s) => s.name), ['mock-llm.apiKey', 'mock-research.apiKey']);
  assert.throws(() => secrets.forTenant('acme').set('khongcoplugin', 'x', null), /<plugin>.<khóa>/);
});

test('phiên đăng nhập kênh tách theo tenant, kênh và tài khoản; lưu mã hóa', () => {
  const { db, keyring } = env();
  const acmeZ = createSessionStore(db, keyring, 'acme', 'mock-chat');
  acmeZ.save('main', { cookie: 'acme-cookie' });
  assert.deepEqual(acmeZ.load('main'), { cookie: 'acme-cookie' });
  assert.equal(acmeZ.load('phu'), null);
  assert.equal(createSessionStore(db, keyring, 'globex', 'mock-chat').load('main'), null);
  assert.equal(createSessionStore(db, keyring, 'acme', 'mock-mail').load('main'), null);
  // Tráo bản mã sang tenant khác cũng không đọc được.
  const blob = (db.prepare('SELECT ciphertext FROM channel_sessions').get() as { ciphertext: string }).ciphertext;
  assert.ok(!blob.includes('acme-cookie'));
  db.prepare("INSERT INTO channel_sessions VALUES ('globex', 'mock-chat', 'main', ?, '')").run(blob);
  assert.equal(createSessionStore(db, keyring, 'globex', 'mock-chat').load('main'), null);
});

test('logger của plugin gắn tenant và che secret', () => {
  const lines: string[] = [];
  const log = createPluginLogger('acme', 'mock-chat', (_l, line, data) => lines.push(line + JSON.stringify(data)));
  log.warn('gửi lỗi', { recipient: '0900', cookie: 'abc', apiKey: 'k' });
  assert.match(lines[0], /^\[acme\]\[mock-chat\] gửi lỗi/);
  assert.ok(!lines[0].includes('abc') && !lines[0].includes('"k"'));
});

test('hợp đồng plugin: mock research và mock channel qua bộ kiểm tra chuẩn hóa', async () => {
  const { ctx } = env();
  await assertResearchProviderContract(createMockResearchProvider(), ctx('acme', 'mock-research'));
  await assertChannelAdapterContract(createMockChannelAdapter(), ctx('acme', 'mock-chat'), { channel: 'mock-chat', accountId: 'main' }, '0900000001');
});

test('mock: ghi nhận tenant của từng lời gọi, ném đúng loại lỗi chuẩn', async () => {
  const { ctx } = env();
  const research = createMockResearchProvider({ failTimes: 1 });
  const q = { category: 'balo', keywords: [], followersMin: null, gmvMin: null, gmvWindowDays: 30, engagementMin: null, ageRange: null, excludeExternalIds: [], limit: 3 };
  await assert.rejects(research.search(ctx('acme', research.id), q), TransientPluginError);
  assert.equal((await research.search(ctx('globex', research.id), q)).creators.length, 3);
  assert.deepEqual(research.calls.map((c) => c.tenantId), ['acme', 'globex']);

  const chat = createMockChannelAdapter({ failAt: { 2: 'recipient', 3: 'session' } });
  const acc = { channel: 'mock-chat', accountId: 'main' };
  const msg = (i: number) => ({ idempotencyKey: `k${i}`, kind: 'invitation' as const, recipient: { address: `0${i}`, displayName: 'A' }, body: 'hi' });
  const sent = await chat.send(ctx('acme', chat.id), acc, msg(1));
  await assert.rejects(chat.send(ctx('acme', chat.id), acc, msg(2)), RecipientUnavailableError);
  await assert.rejects(chat.send(ctx('acme', chat.id), acc, msg(3)), SessionExpiredError);
  assert.equal((await chat.checkSession(ctx('acme', chat.id), acc)).state, 'expired');
  assert.equal(chat.sent.length, 1);
  chat.addReply(sent.threadKey, 'Ok mình nhận nha');
  const replies = await chat.readReplies(ctx('acme', chat.id), acc, [{ threadKey: sent.threadKey, recipient: msg(1).recipient, lastOutboundAt: sent.sentAt }]);
  assert.equal(replies[0].text, 'Ok mình nhận nha');
});
