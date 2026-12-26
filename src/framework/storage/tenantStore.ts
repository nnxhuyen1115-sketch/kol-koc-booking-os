import crypto from 'node:crypto';
import { resolveTenantConfig, type TenantConfig, type TenantConfigOverride } from '../core/config/tenantConfig';
import { isRole, type Role } from '../core/tenancy/roles';
import { nowIso, tx, type Db } from './db';

export interface Tenant {
  tenantId: string;
  name: string;
  companyId: string | null;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface User {
  userId: string;
  email: string;
  name: string | null;
}

export interface Member extends User {
  roles: Role[];
}

export interface AuditEntry {
  id: number;
  tenantId: string;
  actorUserId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: Record<string, unknown> | null;
  at: string;
}

export interface AuditInput {
  actorUserId: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  detail?: Record<string, unknown>;
}

export class ConfigValidationError extends Error {
  constructor(public readonly errors: string[]) {
    super(`Config không hợp lệ: ${errors.join('; ')}`);
    this.name = 'ConfigValidationError';
  }
}

const SECRET_KEY_RE = /token|secret|password|passwd|cookie|api[-_]?key|authorization|session|otp/i;

/** Che giá trị nhạy cảm trước khi ghi audit — log không bao giờ chứa credential. */
export const redact = (value: unknown, depth = 0): unknown => {
  if (depth > 6) return '[…]';
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_KEY_RE.test(k) ? '[ẩn]' : redact(v, depth + 1)]));
  }
  return value;
};

const parseRoles = (raw: string): Role[] => {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(isRole) : [];
  } catch {
    return [];
  }
};

const toTenant = (r: Record<string, unknown>): Tenant => ({
  tenantId: String(r.tenant_id),
  name: String(r.name),
  companyId: (r.company_id as string | null) ?? null,
  status: r.status as Tenant['status'],
  createdAt: String(r.created_at)
});

/**
 * Thao tác ở mức nền tảng (không thuộc tenant nào): tạo tenant, người dùng, tra membership của CHÍNH người dùng.
 * Route HTTP chỉ dùng phần đọc membership của user đang đăng nhập; tạo tenant đi qua script quản trị.
 */
export const createPlatformStore = (db: Db) => ({
  createTenant(input: { tenantId?: string; name: string; companyId?: string | null }): Tenant {
    const tenantId = input.tenantId ?? crypto.randomUUID();
    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(tenantId)) throw new Error('tenantId chỉ gồm chữ, số, - và _ (2–64 ký tự).');
    if (!input.name.trim()) throw new Error('Tên tenant không được trống.');
    db.prepare('INSERT INTO tenants (tenant_id, name, company_id, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
      tenantId,
      input.name.trim(),
      input.companyId ?? null,
      'active',
      nowIso()
    );
    return this.getTenant(tenantId)!;
  },
  getTenant(tenantId: string): Tenant | null {
    const r = db.prepare('SELECT * FROM tenants WHERE tenant_id = ?').get(tenantId) as Record<string, unknown> | undefined;
    return r ? toTenant(r) : null;
  },
  listTenants(): Tenant[] {
    return (db.prepare('SELECT * FROM tenants ORDER BY created_at').all() as Record<string, unknown>[]).map(toTenant);
  },
  setTenantStatus(tenantId: string, status: Tenant['status']) {
    db.prepare('UPDATE tenants SET status = ? WHERE tenant_id = ?').run(status, tenantId);
  },
  upsertUser(email: string, name?: string | null): User {
    const normalized = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error('Email không hợp lệ.');
    const existing = this.findUserByEmail(normalized);
    if (existing) {
      if (name && name !== existing.name) db.prepare('UPDATE users SET name = ? WHERE user_id = ?').run(name, existing.userId);
      return { ...existing, name: name ?? existing.name };
    }
    const userId = crypto.randomUUID();
    db.prepare('INSERT INTO users (user_id, email, name, created_at) VALUES (?, ?, ?, ?)').run(userId, normalized, name ?? null, nowIso());
    return { userId, email: normalized, name: name ?? null };
  },
  findUserByEmail(email: string): User | null {
    const r = db.prepare('SELECT user_id, email, name FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
      | Record<string, unknown>
      | undefined;
    return r ? { userId: String(r.user_id), email: String(r.email), name: (r.name as string | null) ?? null } : null;
  },
  /** Đặt tên tài khoản để đăng nhập bằng mật khẩu (3–32 ký tự a-z, 0-9, . _ -; không trùng). */
  setUsername(userId: string, username: string) {
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(u)) throw new Error('Tên tài khoản gồm 3–32 ký tự a-z, 0-9, dấu chấm, gạch dưới hoặc gạch ngang.');
    const taken = db.prepare('SELECT user_id FROM users WHERE username = ? AND user_id <> ?').get(u, userId);
    if (taken) throw new Error('Tên tài khoản này đã có người dùng.');
    db.prepare('UPDATE users SET username = ? WHERE user_id = ?').run(u, userId);
    return u;
  },
  isBlocked(userId: string): boolean {
    return Boolean((db.prepare('SELECT blocked_at FROM users WHERE user_id = ?').get(userId) as { blocked_at: string | null } | undefined)?.blocked_at);
  },
  getUser(userId: string): User | null {
    const r = db.prepare('SELECT user_id, email, name FROM users WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
    return r ? { userId: String(r.user_id), email: String(r.email), name: (r.name as string | null) ?? null } : null;
  },
  /** Các tenant mà user này là thành viên (chỉ tenant đang hoạt động). */
  tenantsOfUser(userId: string): Array<Tenant & { roles: Role[] }> {
    const rows = db
      .prepare(
        `SELECT t.*, m.roles FROM memberships m JOIN tenants t ON t.tenant_id = m.tenant_id
         WHERE m.user_id = ? AND t.status = 'active' ORDER BY t.name`
      )
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({ ...toTenant(r), roles: parseRoles(String(r.roles)) }));
  }
});

export type PlatformStore = ReturnType<typeof createPlatformStore>;

/**
 * Repository bắt buộc theo tenant. tenantId được khóa trong closure: không hàm nào nhận tenantId từ ngoài,
 * nên code dùng scope của tenant A không thể đọc/ghi dữ liệu tenant B.
 */
export const tenantScope = (db: Db, tenantId: string) => {
  if (!tenantId) throw new Error('Thiếu tenantId.');

  const audit = (e: AuditInput) => {
    db.prepare(
      'INSERT INTO audit_log (tenant_id, actor_user_id, action, target_type, target_id, detail, at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(tenantId, e.actorUserId, e.action, e.targetType ?? null, e.targetId ?? null, e.detail ? JSON.stringify(redact(e.detail)) : null, nowIso());
  };

  const getMembership = (userId: string): Member | null => {
    const r = db
      .prepare(
        `SELECT u.user_id, u.email, u.name, m.roles FROM memberships m JOIN users u ON u.user_id = m.user_id
         WHERE m.tenant_id = ? AND m.user_id = ?`
      )
      .get(tenantId, userId) as Record<string, unknown> | undefined;
    return r ? { userId: String(r.user_id), email: String(r.email), name: (r.name as string | null) ?? null, roles: parseRoles(String(r.roles)) } : null;
  };

  const listMembers = (): Member[] =>
    (
      db
        .prepare(
          `SELECT u.user_id, u.email, u.name, m.roles FROM memberships m JOIN users u ON u.user_id = m.user_id
           WHERE m.tenant_id = ? ORDER BY u.email`
        )
        .all(tenantId) as Record<string, unknown>[]
    ).map((r) => ({ userId: String(r.user_id), email: String(r.email), name: (r.name as string | null) ?? null, roles: parseRoles(String(r.roles)) }));

  const ownerCount = (excludeUserId?: string) => listMembers().filter((m) => m.userId !== excludeUserId && m.roles.includes('owner')).length;

  return {
    tenantId,
    audit,
    getTenant(): Tenant | null {
      const r = db.prepare('SELECT * FROM tenants WHERE tenant_id = ?').get(tenantId) as Record<string, unknown> | undefined;
      return r ? toTenant(r) : null;
    },
    getMembership,
    listMembers,
    setMember(userId: string, roles: Role[], actorUserId: string | null) {
      const clean = [...new Set(roles.filter(isRole))];
      if (!clean.length) throw new Error('Thành viên phải có ít nhất 1 vai trò.');
      tx(db, () => {
        if (!clean.includes('owner') && getMembership(userId)?.roles.includes('owner') && ownerCount(userId) === 0) {
          throw new Error('Tenant phải còn ít nhất 1 owner.');
        }
        db.prepare(
          `INSERT INTO memberships (tenant_id, user_id, roles, created_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (tenant_id, user_id) DO UPDATE SET roles = excluded.roles`
        ).run(tenantId, userId, JSON.stringify(clean), nowIso());
        audit({ actorUserId, action: 'member.set', targetType: 'user', targetId: userId, detail: { roles: clean } });
      });
    },
    removeMember(userId: string, actorUserId: string | null) {
      tx(db, () => {
        if (getMembership(userId)?.roles.includes('owner') && ownerCount(userId) === 0) throw new Error('Tenant phải còn ít nhất 1 owner.');
        db.prepare('DELETE FROM memberships WHERE tenant_id = ? AND user_id = ?').run(tenantId, userId);
        audit({ actorUserId, action: 'member.remove', targetType: 'user', targetId: userId });
      });
    },
    /** Phần ghi đè đã lưu (thô) + config hiệu lực đã gộp mặc định và validate. */
    getConfig(): { override: TenantConfigOverride; version: number; config: TenantConfig } {
      const r = db.prepare('SELECT override, version FROM tenant_configs WHERE tenant_id = ?').get(tenantId) as
        | { override: string; version: number }
        | undefined;
      const override = r ? (JSON.parse(r.override) as TenantConfigOverride) : {};
      const res = resolveTenantConfig(override);
      if (!res.ok) throw new ConfigValidationError(res.errors);
      return { override, version: r?.version ?? 0, config: res.config };
    },
    /** Lưu override mới sau khi validate; expectedVersion chống ghi đè lẫn nhau. */
    setConfig(override: unknown, actorUserId: string | null, expectedVersion?: number) {
      const res = resolveTenantConfig(override);
      if (!res.ok) throw new ConfigValidationError(res.errors);
      return tx(db, () => {
        const cur = db.prepare('SELECT version FROM tenant_configs WHERE tenant_id = ?').get(tenantId) as { version: number } | undefined;
        const version = cur?.version ?? 0;
        if (expectedVersion !== undefined && expectedVersion !== version) {
          throw new Error(`Config đã được người khác sửa (phiên bản ${version}). Tải lại rồi thử lại.`);
        }
        db.prepare(
          `INSERT INTO tenant_configs (tenant_id, override, version, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (tenant_id) DO UPDATE SET override = excluded.override, version = excluded.version,
             updated_at = excluded.updated_at, updated_by = excluded.updated_by`
        ).run(tenantId, JSON.stringify(override), version + 1, nowIso(), actorUserId);
        audit({ actorUserId, action: 'config.update', targetType: 'tenant_config', targetId: tenantId, detail: { version: version + 1, keys: Object.keys(override as object) } });
        return { version: version + 1, config: res.config };
      });
    },
    listAudit(opts: { limit?: number; action?: string } = {}): AuditEntry[] {
      const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500);
      const rows = (
        opts.action
          ? db.prepare('SELECT * FROM audit_log WHERE tenant_id = ? AND action = ? ORDER BY id DESC LIMIT ?').all(tenantId, opts.action, limit)
          : db.prepare('SELECT * FROM audit_log WHERE tenant_id = ? ORDER BY id DESC LIMIT ?').all(tenantId, limit)
      ) as Record<string, unknown>[];
      return rows.map((r) => ({
        id: Number(r.id),
        tenantId: String(r.tenant_id),
        actorUserId: (r.actor_user_id as string | null) ?? null,
        action: String(r.action),
        targetType: (r.target_type as string | null) ?? null,
        targetId: (r.target_id as string | null) ?? null,
        detail: r.detail ? JSON.parse(String(r.detail)) : null,
        at: String(r.at)
      }));
    }
  };
};

export type TenantScope = ReturnType<typeof tenantScope>;
