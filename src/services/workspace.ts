/**
 * Client của framework nhiều công ty: tài khoản đang đăng nhập, công ty đang chọn,
 * và kho dữ liệu vận hành (booking, creator…) lưu trên server theo từng công ty.
 * Không lưu dữ liệu công ty trong trình duyệt: đổi tài khoản/công ty là dữ liệu đổi theo.
 */

export type WorkspaceRole = 'owner' | 'approver' | 'viewer';
export interface WorkspaceTenant { tenantId: string; name: string; roles: WorkspaceRole[] }
export interface WorkspaceJoinRequest { id: string; tenantId: string; tenantName: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled'; createdAt: string; reason: string | null }
export interface WorkspaceCompanyRequest { id: string; companyName: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled'; tenantId: string | null; reason: string | null; createdAt: string }
export interface WorkspaceMe {
  user: { userId: string; email: string; name: string | null };
  tenants: WorkspaceTenant[];
  isPlatformAdmin: boolean;
  requests: WorkspaceCompanyRequest[];
  joinRequests: WorkspaceJoinRequest[];
}

export class WorkspaceHttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function wsCall<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new WorkspaceHttpError(body.message || `Lỗi HTTP ${res.status}`, res.status);
  return body as T;
}
export const wsPost = <T,>(url: string, body: unknown = {}) => wsCall<T>(url, { method: 'POST', body: JSON.stringify(body) });

/** null = chưa đăng nhập. */
export const fetchMe = async (): Promise<WorkspaceMe | null> => {
  try {
    return await wsCall<WorkspaceMe>('/api/fw/me');
  } catch (e) {
    if (e instanceof WorkspaceHttpError && e.status === 401) return null;
    throw e;
  }
};

const TENANT_KEY = 'fw.tenant';
let activeTenantId: string | null = null;
export const getActiveTenantId = () => activeTenantId;
export const setActiveTenantId = (id: string | null) => {
  activeTenantId = id;
  if (id) localStorage.setItem(TENANT_KEY, id);
};
/** Công ty chọn lần trước (nếu người này còn là thành viên), không thì công ty đầu tiên. */
export const pickTenant = (me: WorkspaceMe): WorkspaceTenant | null => {
  const saved = localStorage.getItem(TENANT_KEY);
  return me.tenants.find((t) => t.tenantId === saved) ?? me.tenants[0] ?? null;
};

export type RecordCollection = 'bookings' | 'creators' | 'campaigns' | 'products' | 'imports';
const base = (tenantId = activeTenantId) => {
  if (!tenantId) throw new Error('Chưa chọn công ty.');
  return `/api/fw/tenants/${encodeURIComponent(tenantId)}/records`;
};
export const records = {
  list: <T,>(c: RecordCollection, tenantId?: string) => wsCall<T[]>(`${base(tenantId)}/${c}`),
  put: (c: RecordCollection, items: unknown[], opts: { replace?: boolean; tenantId?: string } = {}) =>
    wsPost<{ saved: number }>(`${base(opts.tenantId)}/${c}`, { records: items, replace: Boolean(opts.replace) }),
  remove: (c: RecordCollection, id: string) => wsCall(`${base()}/${c}/${encodeURIComponent(id)}`, { method: 'DELETE', body: '{}' })
};

export const workspaceApi = {
  join: (companyName: string, code?: string) =>
    wsPost<{ joined: true; tenant: { tenantId: string; name: string } } | { joined: false; request: WorkspaceJoinRequest }>('/api/fw/join', { companyName, code: code || undefined }),
  cancelJoin: (id: string) => wsPost(`/api/fw/join-requests/${id}/cancel`),
  requestCompany: (companyName: string, note?: string) => wsPost<WorkspaceCompanyRequest>('/api/fw/tenant-requests', { companyName, note }),
  cancelCompanyRequest: (id: string) => wsPost(`/api/fw/tenant-requests/${id}/cancel`),
  logout: () => wsPost('/api/fw/auth/logout')
};

/** Đọc toàn bộ collection, gửi lên theo lô để không vượt giới hạn body. */
export const replaceCollection = async (c: RecordCollection, items: unknown[], tenantId?: string) => {
  const CHUNK = 2000;
  if (!items.length) return records.put(c, [], { replace: true, tenantId });
  for (let i = 0; i < items.length; i += CHUNK) await records.put(c, items.slice(i, i + CHUNK), { replace: i === 0, tenantId });
  return { saved: items.length };
};
