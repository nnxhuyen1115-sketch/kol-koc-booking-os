import crypto from 'node:crypto';
import { nowIso, tx, type Db } from './db';
import { createPlatformStore, tenantScope, type Tenant } from './tenantStore';

/**
 * Công ty tự đăng ký: ai đăng nhập Google cũng gửi được yêu cầu tạo công ty;
 * quản trị nền tảng duyệt thì công ty (tenant) mới được tạo và người gửi thành owner + approver.
 * Quản trị nền tảng KHÔNG tự có quyền đọc dữ liệu bên trong tenant nào (không phải thành viên).
 */

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface TenantRequest {
  id: string;
  userId: string;
  email: string;
  companyName: string;
  note: string | null;
  status: RequestStatus;
  tenantId: string | null;
  decidedAt: string | null;
  reason: string | null;
  createdAt: string;
}

export class OnboardingError extends Error {}
export class NotPlatformAdminError extends Error {
  constructor() {
    super('Chỉ quản trị nền tảng mới làm được việc này.');
  }
}

const toRequest = (r: Record<string, unknown>): TenantRequest => ({
  id: String(r.id),
  userId: String(r.user_id),
  email: String(r.email),
  companyName: String(r.company_name),
  note: (r.note as string | null) ?? null,
  status: r.status as RequestStatus,
  tenantId: (r.tenant_id as string | null) ?? null,
  decidedAt: (r.decided_at as string | null) ?? null,
  reason: (r.reason as string | null) ?? null,
  createdAt: String(r.created_at)
});

/** "Công ty Đông Á" → "cong-ty-dong-a" (dùng làm tenantId; không đổi được sau khi tạo). */
export const slugify = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');

const SELECT = 'SELECT r.*, u.email FROM tenant_requests r JOIN users u ON u.user_id = r.user_id';

export const createOnboardingStore = (db: Db) => {
  const platform = createPlatformStore(db);
  const getRequest = (id: string) => {
    const r = db.prepare(`${SELECT} WHERE r.id = ?`).get(id) as Record<string, unknown> | undefined;
    return r ? toRequest(r) : null;
  };
  const uniqueTenantId = (base: string) => {
    const root = base.length >= 2 ? base : `cty-${base || crypto.randomBytes(3).toString('hex')}`;
    for (let i = 1; i < 1000; i++) {
      const id = i === 1 ? root : `${root}-${i}`;
      if (!platform.getTenant(id)) return id;
    }
    return `${root}-${crypto.randomBytes(3).toString('hex')}`;
  };
  const decide = (id: string, adminUserId: string): TenantRequest => {
    const r = getRequest(id);
    if (!r) throw new OnboardingError('Không có yêu cầu này.');
    if (r.status !== 'pending') throw new OnboardingError('Yêu cầu này đã được xử lý.');
    if (!store.isAdmin(adminUserId)) throw new NotPlatformAdminError();
    return r;
  };

  const store = {
    isAdmin(userId: string) {
      return Boolean(db.prepare('SELECT 1 FROM platform_admins WHERE user_id = ?').get(userId));
    },
    grantAdmin(email: string) {
      const u = platform.upsertUser(email);
      db.prepare('INSERT INTO platform_admins (user_id, created_at) VALUES (?, ?) ON CONFLICT (user_id) DO NOTHING').run(u.userId, nowIso());
      return u;
    },
    revokeAdmin(email: string) {
      const u = platform.findUserByEmail(email);
      if (u) db.prepare('DELETE FROM platform_admins WHERE user_id = ?').run(u.userId);
    },
    adminCount(): number {
      return Number((db.prepare('SELECT COUNT(*) AS n FROM platform_admins').get() as { n: number }).n);
    },
    /** Lần chạy đầu (chưa có quản trị nào): người đang đăng nhập nhận quyền bằng mã cài đặt in ở console server. */
    claimFirstAdmin(userId: string, token: string, expected: string | null): boolean {
      if (!expected || store.adminCount() > 0) return false;
      const a = Buffer.from(token);
      const b = Buffer.from(expected);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
      db.prepare('INSERT INTO platform_admins (user_id, created_at) VALUES (?, ?) ON CONFLICT (user_id) DO NOTHING').run(userId, nowIso());
      return true;
    },
    listAdmins(): string[] {
      return (db.prepare('SELECT u.email FROM platform_admins a JOIN users u ON u.user_id = a.user_id ORDER BY u.email').all() as Array<{ email: string }>).map((r) => r.email);
    },

    /** Người dùng gửi yêu cầu tạo công ty. Mỗi người chỉ có 1 yêu cầu đang chờ. */
    submit(userId: string, input: { companyName: unknown; note?: unknown }): TenantRequest {
      const name = typeof input.companyName === 'string' ? input.companyName.trim() : '';
      const note = typeof input.note === 'string' ? input.note.trim().slice(0, 500) : '';
      if (name.length < 2 || name.length > 100) throw new OnboardingError('Tên công ty cần từ 2 đến 100 ký tự.');
      if (store.mine(userId).some((r) => r.status === 'pending')) throw new OnboardingError('Bạn đã có một yêu cầu đang chờ duyệt.');
      const id = crypto.randomUUID();
      db.prepare('INSERT INTO tenant_requests (id, user_id, company_name, note, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, userId, name, note || null, 'pending', nowIso());
      // Quản trị nền tảng tự tạo công ty cho mình: duyệt luôn.
      if (store.isAdmin(userId)) return store.approve(userId, id).request;
      return getRequest(id)!;
    },
    cancel(userId: string, id: string) {
      const r = getRequest(id);
      if (!r || r.userId !== userId || r.status !== 'pending') throw new OnboardingError('Không hủy được yêu cầu này.');
      db.prepare("UPDATE tenant_requests SET status = 'cancelled', decided_at = ? WHERE id = ?").run(nowIso(), id);
    },
    mine(userId: string): TenantRequest[] {
      return (db.prepare(`${SELECT} WHERE r.user_id = ? ORDER BY r.created_at DESC`).all(userId) as Record<string, unknown>[]).map(toRequest);
    },
    list(adminUserId: string, status?: RequestStatus): TenantRequest[] {
      if (!store.isAdmin(adminUserId)) throw new NotPlatformAdminError();
      const rows = status
        ? db.prepare(`${SELECT} WHERE r.status = ? ORDER BY r.created_at`).all(status)
        : db.prepare(`${SELECT} ORDER BY r.created_at DESC LIMIT 200`).all();
      return (rows as Record<string, unknown>[]).map(toRequest);
    },

    /** Duyệt: tạo tenant + người gửi thành owner & approver (trong một transaction). */
    approve(adminUserId: string, id: string, opts: { tenantId?: string; name?: string } = {}): { request: TenantRequest; tenant: Tenant } {
      return tx(db, () => {
        const r = decide(id, adminUserId);
        const tenantId = opts.tenantId?.trim() || uniqueTenantId(slugify(r.companyName));
        if (platform.getTenant(tenantId)) throw new OnboardingError(`Mã công ty "${tenantId}" đã có.`);
        const tenant = platform.createTenant({ tenantId, name: opts.name?.trim() || r.companyName });
        const scope = tenantScope(db, tenant.tenantId);
        scope.audit({ actorUserId: adminUserId, action: 'tenant.create', targetType: 'tenant', targetId: tenant.tenantId, detail: { requestId: id } });
        scope.setMember(r.userId, ['owner', 'approver'], adminUserId);
        db.prepare("UPDATE tenant_requests SET status = 'approved', tenant_id = ?, decided_by = ?, decided_at = ? WHERE id = ?").run(tenant.tenantId, adminUserId, nowIso(), id);
        return { request: getRequest(id)!, tenant };
      });
    },
    reject(adminUserId: string, id: string, reason: unknown) {
      return tx(db, () => {
        decide(id, adminUserId);
        const why = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
        if (!why) throw new OnboardingError('Cần ghi lý do từ chối.');
        db.prepare("UPDATE tenant_requests SET status = 'rejected', decided_by = ?, decided_at = ?, reason = ? WHERE id = ?").run(adminUserId, nowIso(), why, id);
        return getRequest(id)!;
      });
    },

    /** Danh sách công ty cho quản trị nền tảng: chỉ thông tin chung, không dữ liệu bên trong. */
    tenants(adminUserId: string) {
      if (!store.isAdmin(adminUserId)) throw new NotPlatformAdminError();
      return platform.listTenants().map((t) => ({ ...t, members: tenantScope(db, t.tenantId).listMembers().length }));
    },
    setTenantStatus(adminUserId: string, tenantId: string, status: Tenant['status']) {
      if (!store.isAdmin(adminUserId)) throw new NotPlatformAdminError();
      if (!platform.getTenant(tenantId)) throw new OnboardingError('Không có công ty này.');
      platform.setTenantStatus(tenantId, status);
      tenantScope(db, tenantId).audit({ actorUserId: adminUserId, action: status === 'active' ? 'tenant.activate' : 'tenant.suspend', targetType: 'tenant', targetId: tenantId });
    }
  };
  return store;
};
