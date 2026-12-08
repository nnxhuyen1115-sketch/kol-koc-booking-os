import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { DEFAULT_TENANT_CONFIG, resolveTenantConfig, validateTenantConfig } from '../../framework/core/config/tenantConfig';
import { assertCan, can, ForbiddenError } from '../../framework/core/tenancy/roles';
import { GLOBAL_IDENTITY_TABLES, openFrameworkDb } from '../../framework/storage/db';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { ConfigValidationError, createPlatformStore, redact, tenantScope } from '../../framework/storage/tenantStore';

const setup = () => {
  const db = openFrameworkDb(':memory:');
  const platform = createPlatformStore(db);
  platform.createTenant({ tenantId: 'acme', name: 'Acme' });
  platform.createTenant({ tenantId: 'globex', name: 'Globex' });
  const alice = platform.upsertUser('alice@acme.test');
  const bob = platform.upsertUser('bob@globex.test');
  tenantScope(db, 'acme').setMember(alice.userId, ['owner', 'approver'], null);
  tenantScope(db, 'globex').setMember(bob.userId, ['owner'], null);
  return { db, platform, alice, bob };
};

test('schema: mọi bảng (trừ bảng danh tính toàn cục) đều có cột tenant_id NOT NULL', () => {
  const { db } = setup();
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((t) => t.name);
  assert.ok(tables.length >= 6);
  for (const t of tables) {
    if ((GLOBAL_IDENTITY_TABLES as readonly string[]).includes(t)) continue;
    const cols = db.prepare(`PRAGMA table_info(${t})`).all() as { name: string; notnull: number; pk: number }[];
    const col = cols.find((c) => c.name === 'tenant_id');
    assert.ok(col, `bảng ${t} thiếu tenant_id`);
    assert.ok(col.notnull || col.pk, `tenant_id của ${t} phải NOT NULL`);
  }
});

test('cô lập: config, audit, thành viên của tenant này không thấy/sửa được từ tenant kia', () => {
  const { db, alice, bob } = setup();
  const acme = tenantScope(db, 'acme');
  const globex = tenantScope(db, 'globex');
  acme.setConfig({ trialSize: 5 }, alice.userId);
  assert.equal(acme.getConfig().config.trialSize, 5);
  assert.equal(globex.getConfig().config.trialSize, DEFAULT_TENANT_CONFIG.trialSize);
  assert.equal(globex.getConfig().version, 0);

  assert.ok(acme.listAudit().some((a) => a.action === 'config.update'));
  assert.ok(!globex.listAudit().some((a) => a.action === 'config.update'));
  assert.ok(globex.listAudit().every((a) => a.tenantId === 'globex'));

  assert.equal(globex.getMembership(alice.userId), null);
  assert.deepEqual(globex.listMembers().map((m) => m.email), ['bob@globex.test']);
  // Xóa "alice" qua scope globex không ảnh hưởng membership của alice ở acme.
  globex.removeMember(alice.userId, bob.userId);
  assert.deepEqual(acme.getMembership(alice.userId)?.roles, ['owner', 'approver']);
});

test('user chỉ thấy tenant mình là thành viên; tenant bị khóa không xuất hiện', () => {
  const { platform, alice, bob } = setup();
  assert.deepEqual(platform.tenantsOfUser(alice.userId).map((t) => t.tenantId), ['acme']);
  assert.deepEqual(platform.tenantsOfUser(bob.userId).map((t) => t.tenantId), ['globex']);
  platform.setTenantStatus('acme', 'suspended');
  assert.deepEqual(platform.tenantsOfUser(alice.userId), []);
});

test('phân quyền: chỉ approver duyệt checkpoint; owner không tự có quyền duyệt; viewer chỉ đọc', () => {
  assert.equal(can(['approver'], 'checkpoint.approve'), true);
  assert.equal(can(['owner'], 'checkpoint.approve'), false);
  assert.equal(can(['viewer'], 'checkpoint.approve'), false);
  assert.equal(can(['owner'], 'tenant.manage'), true);
  assert.equal(can(['approver'], 'tenant.manage'), false);
  assert.equal(can(['viewer'], 'tenant.read'), true);
  assert.equal(can(['viewer'], 'campaign.write'), false);
  assert.throws(() => assertCan({ roles: ['owner'] }, 'checkpoint.approve'), ForbiddenError);
});

test('tenant luôn còn ít nhất 1 owner', () => {
  const { db, alice } = setup();
  const acme = tenantScope(db, 'acme');
  assert.throws(() => acme.setMember(alice.userId, ['approver'], alice.userId), /ít nhất 1 owner/);
  assert.throws(() => acme.removeMember(alice.userId, alice.userId), /ít nhất 1 owner/);
});

test('config: mặc định hợp lệ; lỗi được báo theo trường; config sai không được lưu', () => {
  assert.deepEqual(validateTenantConfig(DEFAULT_TENANT_CONFIG), []);
  assert.equal(DEFAULT_TENANT_CONFIG.negotiation.enabled, false);
  const bad = resolveTenantConfig({ dropRate: { min: 0.9, max: 0.5 }, channels: { priority: ['zalo', 'fax'] }, foo: 1 });
  assert.equal(bad.ok, false);
  const errors = bad.ok ? [] : bad.errors;
  assert.ok(errors.some((e) => e.startsWith('dropRate')));
  assert.ok(errors.some((e) => e.includes('"fax" chưa có rateLimits')));
  assert.ok(errors.some((e) => e.startsWith('foo')));
  // Kênh mới (plugin) dùng được chỉ bằng config, không phải sửa core.
  const ok = resolveTenantConfig({ rateLimits: { ...DEFAULT_TENANT_CONFIG.rateLimits, messenger: { perHour: 5, perDay: 20, minDelaySec: 30, maxDelaySec: 90, batchSize: 3 } }, channels: { priority: ['messenger', 'gmail'] } });
  assert.equal(ok.ok, true);
  assert.equal(ok.ok && ok.config.channels.fallback, true);

  const { db, alice } = setup();
  const acme = tenantScope(db, 'acme');
  assert.throws(() => acme.setConfig({ trialSize: 0 }, alice.userId), ConfigValidationError);
  assert.equal(acme.getConfig().version, 0);
  acme.setConfig({ trialSize: 7 }, alice.userId);
  assert.throws(() => acme.setConfig({ trialSize: 8 }, alice.userId, 0), /người khác sửa/);
});

test('audit log không chứa secret', () => {
  assert.deepEqual(redact({ apiKey: 'k', nested: { refresh_token: 't', ok: 1 }, list: [{ password: 'p' }] }), {
    apiKey: '[ẩn]',
    nested: { refresh_token: '[ẩn]', ok: 1 },
    list: [{ password: '[ẩn]' }]
  });
  const { db } = setup();
  tenantScope(db, 'acme').audit({ actorUserId: null, action: 'channel.login', detail: { cookie: 'zpw_sek=abc' } });
  const raw = JSON.stringify(db.prepare('SELECT detail FROM audit_log').all());
  assert.ok(!raw.includes('zpw_sek=abc'));
});

test('khóa theo tenant: dữ liệu mã hóa của tenant A không giải mã được bằng khóa B; sai khóa chủ cũng không', () => {
  const { db } = setup();
  const master = crypto.randomBytes(32);
  const ring = createTenantKeyring(db, master);
  const blob = ring.encrypt('acme', 'session:zalo:main', { cookie: 'secret' });
  assert.ok(!blob.includes('secret'));
  assert.deepEqual(ring.decrypt('acme', 'session:zalo:main', blob), { cookie: 'secret' });
  assert.throws(() => ring.decrypt('globex', 'session:zalo:main', blob));
  assert.throws(() => ring.decrypt('acme', 'session:zalo:other', blob));
  // Khởi động lại với cùng khóa chủ: đọc lại được (DEK đã lưu dạng bọc).
  assert.deepEqual(createTenantKeyring(db, master).decrypt('acme', 'session:zalo:main', blob), { cookie: 'secret' });
  assert.throws(() => createTenantKeyring(db, crypto.randomBytes(32)).decrypt('acme', 'session:zalo:main', blob));
  assert.throws(() => createTenantKeyring(db, null).encrypt('acme', 'x', 1), /FRAMEWORK_MASTER_KEY/);
});
