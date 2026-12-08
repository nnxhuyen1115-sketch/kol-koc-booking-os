/**
 * Phân quyền trong một tenant. Một thành viên có thể giữ nhiều vai trò (vd owner + approver).
 * Duyệt checkpoint CHỈ dành cho approver — owner không tự động có quyền duyệt.
 */
export const ROLES = ['owner', 'approver', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = {
  /** Xem dữ liệu của tenant. */
  'tenant.read': ['owner', 'approver', 'viewer'],
  /** Quản lý thành viên, config, tài khoản kênh. */
  'tenant.manage': ['owner'],
  /** Tạo/sửa campaign, brief, chạy research. */
  'campaign.write': ['owner', 'approver'],
  /** Duyệt checkpoint: danh sách ứng viên, chạy thử → chạy hết. */
  'checkpoint.approve': ['approver'],
  'audit.read': ['owner', 'approver']
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export interface TenantContext {
  tenantId: string;
  userId: string;
  roles: Role[];
}

export class ForbiddenError extends Error {
  constructor(public readonly permission: Permission) {
    super(`Bạn không có quyền thực hiện thao tác này (${permission}).`);
    this.name = 'ForbiddenError';
  }
}

export const isRole = (r: unknown): r is Role => typeof r === 'string' && (ROLES as readonly string[]).includes(r);

export const can = (roles: readonly Role[], permission: Permission) =>
  roles.some((r) => (PERMISSIONS[permission] as readonly Role[]).includes(r));

export const assertCan = (ctx: Pick<TenantContext, 'roles'>, permission: Permission) => {
  if (!can(ctx.roles, permission)) throw new ForbiddenError(permission);
};
