import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchMe, pickTenant, setActiveTenantId, workspaceApi, wsCall, wsPost, type WorkspaceMe, type WorkspaceRole, type WorkspaceTenant } from '../services/workspace';
import { resetServerRepositories } from '../services/storage/ServerRepositories';
import { UserAccount, AccessRequest, UserRole, AccountStatus, PermissionModule } from '../types';

interface AuthContextType {
  currentUser: UserAccount;
  allUsers: UserAccount[];
  accessRequests: AccessRequest[];
  pendingRequestsCount: number;
  isOwner: boolean;
  isAdmin: boolean;
  isApproved: boolean;
  isPending: boolean;
  isRejected: boolean;
  isSuspended: boolean;
  hasPermission: (module: PermissionModule) => boolean;
  switchUser: (userId: string) => void;
  simulateGoogleLogin: (name: string, email: string, workspaceName?: string) => UserAccount;
  inviteUser: (name: string, email: string, workspaceName?: string) => UserAccount;
  approveAccessRequest: (
    requestId: string,
    role: UserRole,
    permissions: Record<PermissionModule, boolean>,
    note?: string
  ) => void;
  rejectAccessRequest: (requestId: string, reason?: string) => void;
  suspendUser: (userId: string) => void;
  unsuspendUser: (userId: string) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  updateUserPermissions: (userId: string, permissions: Record<PermissionModule, boolean>) => void;
  removeUser: (userId: string) => void;
  resetToOwner: () => void;
  logout: () => void;
}

export const ALL_PERMISSION_MODULES: { id: PermissionModule; label: string; description: string }[] = [
  { id: 'creators', label: 'Creators', description: 'Quản lý hồ sơ KOC/KOL, thông tin liên hệ, GMV' },
  { id: 'campaigns', label: 'Campaigns', description: 'Tạo và cấu hình chiến dịch, ngân sách' },
  { id: 'outreach', label: 'Outreach', description: 'Gửi tin nhắn, kịch bản mẫu và kết nối Zalo/TikTok' },
  { id: 'kanban', label: 'Kanban Pipeline', description: 'Theo dõi tiến độ từ tiếp cận đến Air clip' },
  { id: 'analytics', label: 'Analytics', description: 'Xem biểu đồ doanh thu, GMV và ROI' },
  { id: 'data-hub', label: 'Data Hub', description: 'Import file Excel/CSV, mapping cột và đồng bộ Sheet' },
  { id: 'companies', label: 'Companies', description: 'Quản lý thương hiệu con và nhãn hàng' },
  { id: 'products', label: 'Products', description: 'Danh mục sản phẩm trải nghiệm và mẫu gửi' },
  { id: 'agents', label: 'AI Agents', description: 'Vận hành các trợ lý AI tự động hóa booking' },
  { id: 'settings', label: 'Settings', description: 'Cài đặt workspace, phân quyền và kết nối kênh' },
  { id: 'booking-operations', label: 'Booking Operations', description: 'Theo dõi hợp tác và đồng bộ Google Sheet' }
];

export const DEFAULT_PERMISSIONS: Record<UserRole, Record<PermissionModule, boolean>> = {
  OWNER: {
    creators: true,
    campaigns: true,
    outreach: true,
    kanban: true,
    analytics: true,
    'data-hub': true,
    companies: true,
    products: true,
    agents: true,
    settings: true,
    'booking-operations': true
  },
  ADMIN: {
    creators: true,
    campaigns: true,
    outreach: true,
    kanban: true,
    analytics: true,
    'data-hub': true,
    companies: true,
    products: true,
    agents: true,
    settings: true,
    'booking-operations': true
  },
  MEMBER: {
    creators: true,
    campaigns: true,
    outreach: true,
    kanban: true,
    analytics: false,
    'data-hub': false,
    companies: false,
    products: true,
    agents: false,
    settings: false,
    'booking-operations': true
  },
  VIEWER: {
    creators: false,
    campaigns: false,
    outreach: false,
    kanban: false,
    analytics: false,
    'data-hub': false,
    companies: false,
    products: false,
    agents: false,
    settings: false,
    'booking-operations': false
  }
};

/**
 * Đăng nhập & phân quyền dựa trên framework nhiều công ty:
 *  - tài khoản = Google (phiên do server giữ);
 *  - quyền = vai trò của người đó trong CÔNG TY ĐANG CHỌN (owner / approver / viewer);
 *  - không còn danh sách user giả lập hay công ty mặc định.
 * Giữ nguyên dạng useAuth() cũ để các màn hình hiện có không phải sửa nhiều.
 */

const ROLE_MAP: Record<WorkspaceRole, UserRole> = { owner: 'OWNER', approver: 'ADMIN', viewer: 'VIEWER' };
const TO_FW: Record<UserRole, WorkspaceRole[]> = { OWNER: ['owner', 'approver'], ADMIN: ['approver'], MEMBER: ['approver'], VIEWER: ['viewer'] };
const topRole = (roles: WorkspaceRole[]): UserRole => (roles.includes('owner') ? 'OWNER' : roles.includes('approver') ? 'ADMIN' : 'VIEWER');
const initialsOf = (nameOrEmail: string) =>
  nameOrEmail
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

interface Member { userId: string; email: string; name: string | null; roles: WorkspaceRole[]; createdAt?: string }
interface JoinReq { id: string; userId: string; email: string; createdAt: string; status: string }

const toAccount = (m: { userId: string; email: string; name: string | null; roles: WorkspaceRole[] }, tenant: WorkspaceTenant | null): UserAccount => {
  const role = topRole(m.roles);
  return {
    id: m.userId,
    name: m.name || m.email.split('@')[0],
    email: m.email,
    initials: initialsOf(m.name || m.email),
    role,
    status: 'APPROVED',
    workspaceMembership: tenant?.name ?? '',
    requestedAt: '',
    permissions: { ...DEFAULT_PERMISSIONS[role] },
    isOwner: m.roles.includes('owner')
  };
};

interface AuthContextType2 extends AuthContextType {
  /** undefined = đang tải; null = chưa đăng nhập. */
  me: WorkspaceMe | null | undefined;
  activeTenant: WorkspaceTenant | null;
  switchTenant: (tenantId: string) => void;
  reloadMe: () => Promise<WorkspaceMe | null>;
  canWrite: boolean;
}

const AuthContext = createContext<AuthContextType2 | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [me, setMe] = useState<WorkspaceMe | null | undefined>(undefined);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinReq[]>([]);

  const reloadMe = useCallback(async () => {
    const m = await fetchMe().catch(() => null);
    setMe(m);
    const t = m ? pickTenant(m) : null;
    setTenantId((cur) => (m && cur && m.tenants.some((x) => x.tenantId === cur) ? cur : t?.tenantId ?? null));
    return m;
  }, []);
  useEffect(() => {
    reloadMe();
  }, [reloadMe]);

  const activeTenant = useMemo(() => (me && tenantId ? me.tenants.find((t) => t.tenantId === tenantId) ?? null : null), [me, tenantId]);
  // Đặt công ty đang chọn cho lớp dữ liệu TRƯỚC khi con render và đọc dữ liệu.
  if (activeTenant) setActiveTenantId(activeTenant.tenantId);

  const T = activeTenant ? `/api/fw/tenants/${encodeURIComponent(activeTenant.tenantId)}` : '';
  const isOwnerRole = Boolean(activeTenant?.roles.includes('owner'));
  const reloadTeam = useCallback(async () => {
    if (!T) return (setMembers([]), setJoinRequests([]));
    setMembers(await wsCall<Member[]>(`${T}/members`).catch(() => []));
    setJoinRequests(isOwnerRole ? await wsCall<JoinReq[]>(`${T}/join-requests`).catch(() => []) : []);
  }, [T, isOwnerRole]);
  useEffect(() => {
    reloadTeam();
  }, [reloadTeam]);

  const switchTenant = useCallback((id: string) => {
    resetServerRepositories();
    setActiveTenantId(id);
    setTenantId(id);
  }, []);

  const currentUser: UserAccount = me
    ? (() => {
        const a = toAccount({ userId: me.user.userId, email: me.user.email, name: me.user.name, roles: activeTenant?.roles ?? [] }, activeTenant);
        // Admin hệ thống (quản trị nền tảng) có quyền như chủ công ty ở mọi nơi.
        return me.isPlatformAdmin ? { ...a, isOwner: true, isSystemOwner: true, role: 'OWNER' as const, permissions: { ...DEFAULT_PERMISSIONS.OWNER } } : a;
      })()
    : { id: '', name: '', email: '', initials: '?', role: null, status: 'PENDING', workspaceMembership: '', requestedAt: '', permissions: { ...DEFAULT_PERMISSIONS.VIEWER } };
  const roles = activeTenant?.roles ?? [];
  const isOwner = roles.includes('owner') || Boolean(me?.isPlatformAdmin);
  const isAdmin = isOwner || roles.includes('approver');
  const isApproved = Boolean(activeTenant);
  const canWrite = isAdmin;

  const allUsers = members.map((m) => toAccount(m, activeTenant));
  const accessRequests: AccessRequest[] = joinRequests.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: r.email.split('@')[0],
    email: r.email,
    initials: initialsOf(r.email),
    workspaceName: activeTenant?.name ?? '',
    requestedAt: r.createdAt,
    status: 'PENDING'
  }));

  const act = (p: Promise<unknown>) => p.then(reloadTeam).catch((e) => window.alert(e instanceof Error ? e.message : String(e)));
  const memberById = (id: string) => members.find((m) => m.userId === id);
  const unsupported = (what: string) => () => window.alert(`${what} chưa hỗ trợ. Dùng "Đổi vai trò" hoặc "Xóa khỏi công ty".`);

  const value: AuthContextType2 = {
    me,
    activeTenant,
    switchTenant,
    reloadMe,
    canWrite,
    currentUser,
    allUsers,
    accessRequests,
    pendingRequestsCount: accessRequests.length,
    isOwner,
    isAdmin,
    isApproved,
    isPending: false,
    isRejected: false,
    isSuspended: false,
    // Owner/approver làm được mọi mô-đun; viewer chỉ xem.
    hasPermission: () => isAdmin,
    switchUser: () => undefined,
    simulateGoogleLogin: () => currentUser,
    inviteUser: (_name, email) => {
      if (T) act(wsCall(`${T}/members`, { method: 'PUT', body: JSON.stringify({ email, roles: ['viewer'] }) }));
      return currentUser;
    },
    approveAccessRequest: (requestId, role) => {
      if (T) act(wsPost(`${T}/join-requests/${requestId}/approve`, { roles: TO_FW[role] }));
    },
    rejectAccessRequest: (requestId, reason) => {
      if (T) act(wsPost(`${T}/join-requests/${requestId}/reject`, { reason }));
    },
    suspendUser: unsupported('Tạm khóa thành viên'),
    unsuspendUser: unsupported('Mở khóa thành viên'),
    updateUserRole: (userId, role) => {
      const m = memberById(userId);
      if (T && m) act(wsCall(`${T}/members`, { method: 'PUT', body: JSON.stringify({ email: m.email, roles: TO_FW[role] }) }));
    },
    updateUserPermissions: unsupported('Phân quyền theo từng mô-đun'),
    removeUser: (userId) => {
      if (T) act(wsCall(`${T}/members/${encodeURIComponent(userId)}`, { method: 'DELETE', body: '{}' }));
    },
    resetToOwner: () => undefined,
    logout: () => {
      workspaceApi.logout().finally(() => {
        resetServerRepositories();
        setMe(null);
        setTenantId(null);
      });
    }
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
