import type { TenantConfig } from '../core/config/tenantConfig';
import type { PluginContext, PluginLogger, ScopedSecrets, ScopedSessionStore } from '../core/plugins/types';
import { nowIso, type Db } from './db';
import type { TenantKeyring } from './tenantKeys';
import { redact } from './tenantStore';

const SECRET_NAME_RE = /^[a-z][a-z0-9-]{1,39}\.[a-zA-Z0-9_.-]{1,64}$/;

/**
 * Secret của tenant (API key Kalodata, OAuth token Gmail…). Lưu mã hóa bằng khóa riêng của tenant,
 * tên dạng "<pluginId>.<key>". Không có API đọc giá trị ra ngoài — chỉ plugin đọc qua ctx.secrets.
 */
export const createSecretStore = (db: Db, keyring: TenantKeyring) => ({
  forTenant(tenantId: string) {
    const purpose = (name: string) => `secret:${name}`;
    const read = (name: string): string | null => {
      const r = db.prepare('SELECT ciphertext FROM tenant_secrets WHERE tenant_id = ? AND name = ?').get(tenantId, name) as
        | { ciphertext: string }
        | undefined;
      if (!r) return null;
      try {
        return keyring.decrypt<string>(tenantId, purpose(name), r.ciphertext);
      } catch {
        return null;
      }
    };
    return {
      set(name: string, value: string, actorUserId: string | null) {
        if (!SECRET_NAME_RE.test(name)) throw new Error('Tên secret phải có dạng <plugin>.<khóa>.');
        if (typeof value !== 'string' || !value.trim()) throw new Error('Giá trị secret không được trống.');
        db.prepare(
          `INSERT INTO tenant_secrets (tenant_id, name, ciphertext, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (tenant_id, name) DO UPDATE SET ciphertext = excluded.ciphertext, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
        ).run(tenantId, name, keyring.encrypt(tenantId, purpose(name), value.trim()), nowIso(), actorUserId);
      },
      remove(name: string) {
        db.prepare('DELETE FROM tenant_secrets WHERE tenant_id = ? AND name = ?').run(tenantId, name);
      },
      /** Chỉ tên + thời điểm cập nhật, không bao giờ trả giá trị. */
      list(): Array<{ name: string; updatedAt: string }> {
        return (db.prepare('SELECT name, updated_at FROM tenant_secrets WHERE tenant_id = ? ORDER BY name').all(tenantId) as Array<{ name: string; updated_at: string }>).map(
          (r) => ({ name: r.name, updatedAt: r.updated_at })
        );
      },
      /** Góc nhìn cho một plugin: chỉ đọc được "<pluginId>.*". */
      scoped(pluginId: string): ScopedSecrets {
        return { get: (key: string) => read(`${pluginId}.${key}`) };
      }
    };
  }
});

export type SecretStore = ReturnType<typeof createSecretStore>;

/** Phiên đăng nhập kênh theo (tenant, kênh, tài khoản), mã hóa bằng khóa tenant + AAD gồm kênh và tài khoản. */
export const createSessionStore = (db: Db, keyring: TenantKeyring, tenantId: string, channel: string): ScopedSessionStore => {
  const purpose = (accountId: string) => `session:${channel}:${accountId}`;
  return {
    load<T>(accountId: string): T | null {
      const r = db.prepare('SELECT ciphertext FROM channel_sessions WHERE tenant_id = ? AND channel = ? AND account_id = ?').get(tenantId, channel, accountId) as
        | { ciphertext: string }
        | undefined;
      if (!r) return null;
      try {
        return keyring.decrypt<T>(tenantId, purpose(accountId), r.ciphertext);
      } catch {
        return null; // khóa sai/dữ liệu hỏng → coi như chưa đăng nhập
      }
    },
    save(accountId: string, state: unknown) {
      db.prepare(
        `INSERT INTO channel_sessions (tenant_id, channel, account_id, ciphertext, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (tenant_id, channel, account_id) DO UPDATE SET ciphertext = excluded.ciphertext, updated_at = excluded.updated_at`
      ).run(tenantId, channel, accountId, keyring.encrypt(tenantId, purpose(accountId), state), nowIso());
    },
    remove(accountId: string) {
      db.prepare('DELETE FROM channel_sessions WHERE tenant_id = ? AND channel = ? AND account_id = ?').run(tenantId, channel, accountId);
    }
  };
};

export type LogSink = (level: 'info' | 'warn' | 'error', line: string, data?: unknown) => void;
const consoleSink: LogSink = (level, line, data) => console[level](line, data ?? '');

/** Logger gắn tenant + plugin, che secret trong data trước khi ghi. */
export const createPluginLogger = (tenantId: string, pluginId: string, sink: LogSink = consoleSink): PluginLogger => {
  const write = (level: 'info' | 'warn' | 'error') => (message: string, data?: Record<string, unknown>) =>
    sink(level, `[${tenantId}][${pluginId}] ${message}`, data ? redact(data) : undefined);
  return { info: write('info'), warn: write('warn'), error: write('error') };
};

export interface PluginContextDeps {
  db: Db;
  keyring: TenantKeyring;
  secrets: SecretStore;
  logSink?: LogSink;
  now?: () => Date;
}

/** Tạo ngữ cảnh cho một lời gọi plugin: mọi thứ plugin chạm vào đều đã bị khóa theo tenant + plugin. */
export const createPluginContext = (
  deps: PluginContextDeps,
  tenantId: string,
  pluginId: string,
  config: TenantConfig,
  signal?: AbortSignal
): PluginContext => ({
  tenantId,
  config,
  secrets: deps.secrets.forTenant(tenantId).scoped(pluginId),
  sessions: createSessionStore(deps.db, deps.keyring, tenantId, pluginId),
  log: createPluginLogger(tenantId, pluginId, deps.logSink),
  now: deps.now ?? (() => new Date()),
  signal
});
