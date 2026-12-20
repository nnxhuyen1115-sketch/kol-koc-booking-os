// Kiểu, gọi API và định dạng dùng chung cho các màn Campaign Agent.
import type { Campaign, CampaignBrief, CampaignStatus, StatusEvent } from '../../framework/core/campaign/model';
import type { DropStats } from '../../framework/core/campaign/dropMath';
import type { Role } from '../../framework/core/tenancy/roles';
import type { Candidate } from '../../framework/core/schema';
import type { ChannelAccountState, Notification } from '../../framework/storage/channelStore';
import { lazyMap, locale, tt } from '../../i18n';

export interface Me {
  user: { userId: string; email: string; displayName?: string | null };
  tenants: Array<{ tenantId: string; name: string; roles: Role[] }>;
  isPlatformAdmin: boolean;
  requests: TenantRequest[];
}
export interface TenantRequest {
  id: string;
  email: string;
  companyName: string;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  tenantId: string | null;
  reason: string | null;
  createdAt: string;
}
export interface CampaignDetail { campaign: Campaign; history: StatusEvent[]; brief: CampaignBrief | null }
export interface ChannelInfo {
  channel: string;
  installed: boolean;
  displayName: string;
  loginKind: 'oauth' | 'browser' | 'none';
  /** Tài khoản kênh của CHÍNH người đang đăng nhập (mỗi người tự kết nối). */
  mine?: (ChannelAccountState & { hasSession: boolean }) | null;
  accounts: Array<ChannelAccountState & { hasSession: boolean }>;
}
export interface AttemptView { id: string; candidateId: string; channel: string; sequence: number; status: string; sentAt: string | null; error: string | null }
export interface BookingStatus {
  campaign: Campaign;
  approvedBy: { userId: string; at: string } | null;
  candidates: Array<Candidate & { attempts: AttemptView[] }>;
  dropStats: DropStats;
  jobs: { queued: number; running: number; failed: number };
  notifications: Notification[];
}

type Step = { key: string; label: string; statuses: CampaignStatus[] };
const stepsNow = (): Step[] => [
  { key: 'suggest', label: tt('Gợi ý', 'Suggestion'), statuses: ['SUGGESTED'] },
  { key: 'brief', label: 'Brief', statuses: ['APPROVED', 'BRIEFING'] },
  { key: 'list', label: tt('Danh sách', 'List'), statuses: ['RESEARCHING', 'LIST_REVIEW'] },
  { key: 'booking', label: 'Booking', statuses: ['BOOKING'] }
];
/** Đọc lại theo ngôn ngữ hiện tại mỗi lần dùng (map/find/index đều chạy bình thường). */
export const STEPS: Step[] = new Proxy([] as Step[], {
  get: (_t, k) => Reflect.get(stepsNow(), k),
  has: (_t, k) => k in stepsNow(),
  ownKeys: () => Reflect.ownKeys(stepsNow()),
  getOwnPropertyDescriptor: (_t, k) => Reflect.getOwnPropertyDescriptor(stepsNow(), k)
});
export const ORDER: CampaignStatus[] = ['SUGGESTED', 'APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW', 'BOOKING', 'DONE'];
export const STATUS_VI: Record<string, string> = lazyMap(() => ({
  pending: tt('Chờ liên hệ', 'To contact'), contacted: tt('Đã nhắn', 'Messaged'), replied: tt('Đã trả lời', 'Replied'), confirmed: tt('Đồng ý', 'Agreed'), no_response: tt('Không phản hồi', 'No response'), over_budget: tt('Vượt ngân sách', 'Over budget'), declined: tt('Từ chối', 'Declined')
}));

export const CAND_CLS: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-600', contacted: 'bg-sky-50 text-sky-700', replied: 'bg-amber-50 text-amber-700', confirmed: 'bg-emerald-50 text-emerald-700',
  no_response: 'bg-slate-100 text-slate-500', over_budget: 'bg-rose-50 text-rose-700', declined: 'bg-rose-50 text-rose-700'
};

export const fmtMoney = (n: number | null | undefined) =>
  n == null ? '—' : n >= 1e9 ? `${(n / 1e9).toLocaleString(locale(), { maximumFractionDigits: 1 })}${tt(' tỷ', 'B')}` : n >= 1e6 ? `${(n / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 })}${tt('tr', 'M')}` : n.toLocaleString(locale());
export const fmtNum = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString(locale()));
export const pct = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n * 100)}%`);

export class HttpError extends Error {
  constructor(message: string, public status: number, public errors?: Record<string, string> | string[]) {
    super(message);
  }
}
export async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(body.message || tt(`Lỗi HTTP ${res.status}`, `HTTP error ${res.status}`), res.status, body.errors);
  return body as T;
}
export const get = <T,>(url: string) => call<T>(url);
export const post = <T,>(url: string, body: unknown = {}) => call<T>(url, { method: 'POST', body: JSON.stringify(body) });

export const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const primary = `${btn} bg-rose-600 text-white hover:bg-rose-700`;
export const secondary = `${btn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`;
export const card = 'bg-white rounded-2xl border border-slate-200 p-4';
export const label = 'text-[11px] font-semibold text-slate-400 uppercase tracking-wider';
export const ROLE_VI: Record<string, string> = lazyMap(() => ({ owner: tt('Chủ công ty', 'Company owner'), approver: tt('Người duyệt', 'Approver'), viewer: tt('Người xem', 'Viewer') }));

/** Nhãn trạng thái campaign: màu theo việc cần làm (vàng = chờ người, xanh dương = agent đang chạy, xanh lá = xong). */
export const statusBadge = (s: CampaignStatus): { text: string; cls: string } => {
  const text = s === 'DONE' ? tt('Hoàn tất', 'Done') : (STEPS.find((x) => x.statuses.includes(s))?.label ?? s);
  if (s === 'SUGGESTED' || s === 'LIST_REVIEW') return { text: s === 'LIST_REVIEW' ? tt('Chờ duyệt DS', 'List awaiting approval') : tt('Chờ duyệt', 'Awaiting approval'), cls: 'bg-amber-50 text-amber-700' };
  if (s === 'APPROVED' || s === 'BRIEFING') return { text, cls: 'bg-violet-50 text-violet-700' };
  if (s === 'RESEARCHING' || s === 'BOOKING') return { text, cls: 'bg-sky-50 text-sky-700' };
  return { text, cls: 'bg-emerald-50 text-emerald-700' };
};

export type Toast = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
export const input = 'rounded-xl border border-slate-200 px-3 py-2 text-sm';
export const REQ_VI: Record<TenantRequest['status'], string> = lazyMap(() => ({ pending: tt('Đang chờ duyệt', 'Awaiting approval'), approved: tt('Đã duyệt', 'Approved'), rejected: tt('Bị từ chối', 'Declined'), cancelled: tt('Đã hủy', 'Cancelled') })) as Record<TenantRequest['status'], string>;
export type Run = <R>(label: string, fn: () => Promise<R>, ok?: string) => Promise<R | undefined>;

export const channelState = (ch: ChannelInfo) => {
  const acc = ch.mine ?? undefined;
  const paused = Boolean(acc && acc.status !== 'active');
  const ready = !paused && ch.installed && (acc?.hasSession || ch.loginKind === 'none');
  return { acc, paused, ready };
};


/** Tên các nguồn research công ty đang bật (để người dùng biết KOC tìm từ đâu). */
export const SOURCE_VI: Record<string, string> = lazyMap(() => ({ 'internal-list': tt('Danh sách công ty', 'Company list'), kalodata: 'Kalodata', mock: tt('Dữ liệu mẫu', 'Sample data') }));
export const CHANNEL_VI: Record<string, string> = { zalo: 'Zalo', gmail: 'Gmail', tiktok: 'TikTok' };
