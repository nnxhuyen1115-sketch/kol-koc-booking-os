import crypto from 'node:crypto';
import { nowIso, type Db } from './db';

/**
 * Mã hóa theo tenant (envelope encryption):
 * - Mỗi tenant có một khóa dữ liệu (DEK) 32 byte ngẫu nhiên.
 * - DEK được bọc bằng khóa chủ (FRAMEWORK_MASTER_KEY, chỉ nằm trong env/secret store) rồi mới lưu DB.
 * - tenantId được gắn làm AAD ở cả hai tầng: chép DEK hay dữ liệu đã mã hóa của tenant A sang B đều không giải mã được.
 */
export const parseMasterKey = (raw: string | undefined): Buffer | null => {
  const v = raw?.trim();
  if (!v) return null;
  const buf = /^[0-9a-f]{64}$/i.test(v) ? Buffer.from(v, 'hex') : Buffer.from(v, 'base64');
  return buf.length === 32 ? buf : null;
};

const seal = (plain: Buffer, key: Buffer, aad: string) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad, 'utf8'));
  const data = Buffer.concat([c.update(plain), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') });
};

const open = (envelope: string, key: Buffer, aad: string) => {
  const e = JSON.parse(envelope);
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(e.iv, 'base64'));
  d.setAAD(Buffer.from(aad, 'utf8'));
  d.setAuthTag(Buffer.from(e.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(e.data, 'base64')), d.final()]);
};

export class KeyringUnavailableError extends Error {
  constructor() {
    super('Chưa cấu hình FRAMEWORK_MASTER_KEY (32 byte, hex hoặc base64) — không mã hóa/giải mã được dữ liệu của tenant.');
    this.name = 'KeyringUnavailableError';
  }
}

export const createTenantKeyring = (db: Db, masterKey: Buffer | null) => {
  const cache = new Map<string, Buffer>();
  const dekAad = (tenantId: string) => `dek:${tenantId}`;

  const tenantKey = (tenantId: string): Buffer => {
    if (!masterKey) throw new KeyringUnavailableError();
    const hit = cache.get(tenantId);
    if (hit) return hit;
    const row = db.prepare('SELECT wrapped_dek FROM tenant_keys WHERE tenant_id = ?').get(tenantId) as { wrapped_dek: string } | undefined;
    let dek: Buffer;
    if (row) dek = open(row.wrapped_dek, masterKey, dekAad(tenantId));
    else {
      dek = crypto.randomBytes(32);
      db.prepare('INSERT INTO tenant_keys (tenant_id, wrapped_dek, created_at) VALUES (?, ?, ?)').run(tenantId, seal(dek, masterKey, dekAad(tenantId)), nowIso());
    }
    cache.set(tenantId, dek);
    return dek;
  };

  return {
    configured: Boolean(masterKey),
    /** Mã hóa dữ liệu cho tenant; purpose (vd "session:zalo:acc1") cũng là AAD để không tráo được giữa các mục đích. */
    encrypt(tenantId: string, purpose: string, value: unknown): string {
      return seal(Buffer.from(JSON.stringify(value), 'utf8'), tenantKey(tenantId), `${tenantId}|${purpose}`);
    },
    decrypt<T>(tenantId: string, purpose: string, envelope: string): T {
      return JSON.parse(open(envelope, tenantKey(tenantId), `${tenantId}|${purpose}`).toString('utf8')) as T;
    }
  };
};

export type TenantKeyring = ReturnType<typeof createTenantKeyring>;
