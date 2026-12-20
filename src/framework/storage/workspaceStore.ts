import crypto from 'node:crypto';
import { nowIso, tx, type Db } from './db';
import { createPlatformStore, tenantScope, type Tenant } from './tenantStore';
import { channelRepo } from './channelStore';
import { slugify } from './onboardingStore';

/**
 * Vào một công ty đã có:
 *  - gõ tên công ty + mã mời đúng → thành viên (viewer) ngay;
 *  - chỉ gõ tên → yêu cầu tham gia, owner duyệt mới được xem.
 * Chỉ biết tên thì KHÔNG xem được gì. Mã mời chỉ lưu dạng băm, owner đổi/thu hồi được.
 *
 * Kèm kho dữ liệu vận hành theo công ty (booking, creator, campaign, sản phẩm…): mọi truy vấn khóa theo tenant_id.
 */

export class JoinError extends Error {}

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export interface JoinRequest {
  id: string;
  tenantId: string;
  tenantName: string;
  userId: string;
  email: string;
  status: JoinRequestStatus;
  createdAt: string;
  decidedAt: string | null;
  reason: string | null;
}

/** Bỏ ký tự dễ nhầm (0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const normCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashCode = (tenantId: string, code: string) => crypto.createHash('sha256').update(`${tenantId}:${normCode(code)}`).digest('hex');

export const generateJoinCode = (prefix: string) => {
  const bytes = crypto.randomBytes(8);
  const body = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  const head = slugify(prefix).replace(/-/g, '').toUpperCase().slice(0, 6) || 'CTY';
  return `${head}-${body.slice(0, 4)}-${body.slice(4)}`;
};

const toJoin = (r: Record<string, unknown>): JoinRequest => ({
  id: String(r.id),
  tenantId: String(r.tenant_id),
  tenantName: String(r.tenant_name ?? r.tenant_id),
  userId: String(r.user_id),
  email: String(r.email),
  status: r.status as JoinRequestStatus,
  createdAt: String(r.created_at),
  decidedAt: (r.decided_at as string | null) ?? null,
  reason: (r.reason as string | null) ?? null
});
const SELECT_JOIN = 'SELECT j.*, u.email, t.name AS tenant_name FROM tenant_join_requests j JOIN users u ON u.user_id = j.user_id JOIN tenants t ON t.tenant_id = j.tenant_id';

/** Giới hạn đoán mã: 5 lần sai / 15 phút cho mỗi người dùng. */
const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 15 * 60_000;

export const createWorkspaceStore = (db: Db, now: () => number = Date.now) => {
  const platform = createPlatformStore(db);
  const fails = new Map<string, number[]>();
  const recentFails = (userId: string) => (fails.get(userId) ?? []).filter((t) => now() - t < FAIL_WINDOW_MS);

  /** Tìm công ty theo tên (không phân biệt hoa thường, dấu) hoặc mã công ty. Chỉ công ty đang hoạt động. */
  const findByName = (name: string): Tenant | null => {
    const key = slugify(name);
    if (!key) return null;
    return platform.listTenants().find((t) => t.status === 'active' && (slugify(t.name) === key || t.tenantId === key)) ?? null;
  };

  const store = {
    findByName,

    // ---------- mã mời (owner) ----------
    rotateCode(tenantId: string, actorUserId: string): string {
      const t = platform.getTenant(tenantId);
      if (!t) throw new JoinError('Không có công ty này.');
      const code = generateJoinCode(t.name);
      db.prepare(
        'INSERT INTO tenant_join_codes (tenant_id, code_hash, created_by, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (tenant_id) DO UPDATE SET code_hash = excluded.code_hash, created_by = excluded.created_by, created_at = excluded.created_at'
      ).run(tenantId, hashCode(tenantId, code), actorUserId, nowIso());
      tenantScope(db, tenantId).audit({ actorUserId, action: 'join_code.rotate', targetType: 'tenant', targetId: tenantId });
      return code;
    },
    revokeCode(tenantId: string, actorUserId: string) {
      db.prepare('DELETE FROM tenant_join_codes WHERE tenant_id = ?').run(tenantId);
      tenantScope(db, tenantId).audit({ actorUserId, action: 'join_code.revoke', targetType: 'tenant', targetId: tenantId });
    },
    codeInfo(tenantId: string): { active: boolean; createdAt: string | null } {
      const r = db.prepare('SELECT created_at FROM tenant_join_codes WHERE tenant_id = ?').get(tenantId) as { created_at: string } | undefined;
      return { active: Boolean(r), createdAt: r?.created_at ?? null };
    },

    // ---------- người muốn vào ----------
    /**
     * Có mã → kiểm tra và vào ngay (viewer). Không mã → tạo yêu cầu chờ owner duyệt.
     * Sai tên hoặc sai mã đều trả cùng một thông báo để không lộ công ty nào tồn tại qua mã.
     */
    join(userId: string, input: { companyName?: unknown; code?: unknown }): { joined: true; tenant: Tenant } | { joined: false; request: JoinRequest } {
      const name = typeof input.companyName === 'string' ? input.companyName.trim() : '';
      const code = typeof input.code === 'string' ? normCode(input.code) : '';
      if (name.length < 2) throw new JoinError('Nhập tên công ty.');
      if (code) {
        const f = recentFails(userId);
        if (f.length >= MAX_FAILS) throw new JoinError('Bạn nhập sai quá nhiều lần. Thử lại sau 15 phút.');
        const t = findByName(name);
        const row = t ? (db.prepare('SELECT code_hash FROM tenant_join_codes WHERE tenant_id = ?').get(t.tenantId) as { code_hash: string } | undefined) : undefined;
        const ok = Boolean(t && row && crypto.timingSafeEqual(Buffer.from(row.code_hash, 'hex'), Buffer.from(hashCode(t.tenantId, code), 'hex')));
        if (!ok || !t) {
          fails.set(userId, [...f, now()]);
          throw new JoinError('Tên công ty hoặc mã mời không đúng.');
        }
        fails.delete(userId);
        const scope = tenantScope(db, t.tenantId);
        if (!scope.getMembership(userId)) {
          tx(db, () => {
            scope.setMember(userId, ['viewer'], userId);
            db.prepare("UPDATE tenant_join_requests SET status = 'approved', decided_at = ?, reason = 'mã mời' WHERE tenant_id = ? AND user_id = ? AND status = 'pending'").run(nowIso(), t.tenantId, userId);
            scope.audit({ actorUserId: userId, action: 'member.join_with_code', targetType: 'user', targetId: userId });
          });
        }
        return { joined: true, tenant: t };
      }
      const t = findByName(name);
      if (!t) throw new JoinError('Không tìm thấy công ty có tên này. Kiểm tra lại tên, hoặc nhờ chủ công ty gửi mã mời.');
      const scope = tenantScope(db, t.tenantId);
      if (scope.getMembership(userId)) throw new JoinError('Bạn đã là thành viên công ty này.');
      const existing = store.mine(userId).find((r) => r.tenantId === t.tenantId && r.status === 'pending');
      if (existing) return { joined: false, request: existing };
      const id = crypto.randomUUID();
      const email = platform.getUser(userId)?.email ?? '';
      tx(db, () => {
        db.prepare("INSERT INTO tenant_join_requests (id, tenant_id, user_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)").run(id, t.tenantId, userId, nowIso());
        channelRepo(db, t.tenantId).notify({ level: 'warning', kind: 'member.join_request', message: `${email} xin tham gia công ty. Chủ công ty duyệt ở mục Thành viên.` });
        scope.audit({ actorUserId: userId, action: 'member.join_request', targetType: 'user', targetId: userId });
      });
      return { joined: false, request: store.get(id)! };
    },
    get(id: string): JoinRequest | null {
      const r = db.prepare(`${SELECT_JOIN} WHERE j.id = ?`).get(id) as Record<string, unknown> | undefined;
      return r ? toJoin(r) : null;
    },
    mine(userId: string): JoinRequest[] {
      return (db.prepare(`${SELECT_JOIN} WHERE j.user_id = ? ORDER BY j.created_at DESC LIMIT 20`).all(userId) as Record<string, unknown>[]).map(toJoin);
    },
    cancel(userId: string, id: string) {
      const r = store.get(id);
      if (!r || r.userId !== userId || r.status !== 'pending') throw new JoinError('Không hủy được yêu cầu này.');
      db.prepare("UPDATE tenant_join_requests SET status = 'cancelled', decided_at = ? WHERE id = ?").run(nowIso(), id);
    },

    // ---------- owner duyệt ----------
    pending(tenantId: string): JoinRequest[] {
      return (db.prepare(`${SELECT_JOIN} WHERE j.tenant_id = ? AND j.status = 'pending' ORDER BY j.created_at`).all(tenantId) as Record<string, unknown>[]).map(toJoin);
    },
    /** Mọi yêu cầu vào công ty đang chờ, dành cho quản trị nền tảng. */
    pendingAll(): JoinRequest[] {
      return (db.prepare(`${SELECT_JOIN} WHERE j.status = 'pending' ORDER BY j.created_at`).all() as Record<string, unknown>[]).map(toJoin);
    },
    decide(tenantId: string, id: string, actorUserId: string, decision: { approve: boolean; roles?: string[]; reason?: unknown }) {
      const r = store.get(id);
      // Khóa theo tenant: owner công ty A không duyệt được yêu cầu vào công ty B.
      if (!r || r.tenantId !== tenantId) throw new JoinError('Không có yêu cầu này.');
      if (r.status !== 'pending') throw new JoinError('Yêu cầu này đã được xử lý.');
      const scope = tenantScope(db, tenantId);
      tx(db, () => {
        if (decision.approve) {
          const roles = (decision.roles?.length ? decision.roles : ['viewer']) as Parameters<typeof scope.setMember>[1];
          scope.setMember(r.userId, roles, actorUserId);
        }
        db.prepare('UPDATE tenant_join_requests SET status = ?, decided_by = ?, decided_at = ?, reason = ? WHERE id = ?').run(
          decision.approve ? 'approved' : 'rejected',
          actorUserId,
          nowIso(),
          typeof decision.reason === 'string' ? decision.reason.trim().slice(0, 300) || null : null,
          id
        );
        scope.audit({ actorUserId, action: decision.approve ? 'member.join_approve' : 'member.join_reject', targetType: 'user', targetId: r.userId });
      });
      return store.get(id)!;
    }
  };
  return store;
};

// ---------- kho dữ liệu vận hành theo công ty ----------

export const RECORD_COLLECTIONS = ['bookings', 'creators', 'campaigns', 'products', 'imports'] as const;
export type RecordCollection = (typeof RECORD_COLLECTIONS)[number];
export const isCollection = (v: string): v is RecordCollection => (RECORD_COLLECTIONS as readonly string[]).includes(v);

const MAX_RECORD_BYTES = 256 * 1024;
const MAX_BATCH = 10_000;

export const tenantRecords = (db: Db, tenantId: string) => {
  const idOf = (r: unknown, key: string): string => {
    const v = r && typeof r === 'object' ? (r as Record<string, unknown>)[key] : undefined;
    if (typeof v !== 'string' && typeof v !== 'number') throw new JoinError(`Bản ghi thiếu "${key}".`);
    const s = String(v).trim();
    if (!s || s.length > 200) throw new JoinError(`"${key}" không hợp lệ.`);
    return s;
  };
  const encode = (r: unknown) => {
    const s = JSON.stringify(r);
    if (s.length > MAX_RECORD_BYTES) throw new JoinError('Một bản ghi quá lớn (tối đa 256KB).');
    return s;
  };
  const repo = {
    list(collection: RecordCollection): unknown[] {
      return (db.prepare('SELECT data FROM tenant_records WHERE tenant_id = ? AND collection = ? ORDER BY updated_at DESC, record_id').all(tenantId, collection) as Array<{ data: string }>).map((r) =>
        JSON.parse(r.data)
      );
    },
    count(collection: RecordCollection): number {
      return Number((db.prepare('SELECT COUNT(*) AS n FROM tenant_records WHERE tenant_id = ? AND collection = ?').get(tenantId, collection) as { n: number }).n);
    },
    /** Ghi nhiều bản ghi; replace = thay toàn bộ collection (đồng bộ cả danh sách từ app). */
    put(collection: RecordCollection, records: unknown[], idKey: string, actorUserId: string, replace = false) {
      if (records.length > MAX_BATCH) throw new JoinError(`Tối đa ${MAX_BATCH} bản ghi mỗi lần.`);
      const rows = records.map((r) => [idOf(r, idKey), encode(r)] as const);
      const t = nowIso();
      tx(db, () => {
        if (replace) db.prepare('DELETE FROM tenant_records WHERE tenant_id = ? AND collection = ?').run(tenantId, collection);
        const ins = db.prepare(
          'INSERT INTO tenant_records (tenant_id, collection, record_id, data, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (tenant_id, collection, record_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by'
        );
        for (const [id, data] of rows) ins.run(tenantId, collection, id, data, t, actorUserId);
      });
      return { saved: rows.length };
    },
    remove(collection: RecordCollection, id: string) {
      db.prepare('DELETE FROM tenant_records WHERE tenant_id = ? AND collection = ? AND record_id = ?').run(tenantId, collection, id);
    },
    clear(collection: RecordCollection) {
      db.prepare('DELETE FROM tenant_records WHERE tenant_id = ? AND collection = ?').run(tenantId, collection);
    }
  };
  return repo;
};
