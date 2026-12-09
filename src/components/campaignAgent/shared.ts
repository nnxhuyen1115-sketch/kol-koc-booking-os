// Kiểu, gọi API và định dạng dùng chung cho các màn Campaign Agent.
import type { Campaign, CampaignBrief, CampaignStatus, StatusEvent } from '../../framework/core/campaign/model';
import type { DropStats } from '../../framework/core/campaign/dropMath';
import type { Role } from '../../framework/core/tenancy/roles';
import type { Candidate } from '../../framework/core/schema';
import type { ChannelAccountState, Notification } from '../../framework/storage/channelStore';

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

export const STEPS: Array<{ key: string; label: string; statuses: CampaignStatus[] }> = [
  { key: 'suggest', label: 'Gợi ý', statuses: ['SUGGESTED'] },
  { key: 'brief', label: 'Brief', statuses: ['APPROVED', 'BRIEFING'] },
  { key: 'list', label: 'Danh sách', statuses: ['RESEARCHING', 'LIST_REVIEW'] },
  { key: 'booking', label: 'Booking', statuses: ['BOOKING'] }
];
export const ORDER: CampaignStatus[] = ['SUGGESTED', 'APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW', 'BOOKING', 'DONE'];
export const STATUS_VI: Record<string, string> = {
  pending: 'Chờ liên hệ', contacted: 'Đã nhắn', replied: 'Đã trả lời', confirmed: 'Đồng ý', no_response: 'Không phản hồi', over_budget: 'Vượt ngân sách', declined: 'Từ chối'
};

export const CAND_CLS: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-600', contacted: 'bg-sky-50 text-sky-700', replied: 'bg-amber-50 text-amber-700', confirmed: 'bg-emerald-50 text-emerald-700',
  no_response: 'bg-slate-100 text-slate-500', over_budget: 'bg-rose-50 text-rose-700', declined: 'bg-rose-50 text-rose-700'
};

export const fmtMoney = (n: number | null | undefined) =>
  n == null ? '—' : n >= 1e9 ? `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr` : n.toLocaleString('vi-VN');
export const fmtNum = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('vi-VN'));
export const pct = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n * 100)}%`);

export class HttpError extends Error {
  constructor(message: string, public status: number, public errors?: Record<string, string> | string[]) {
    super(message);
  }
}
export async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(body.message || `Lỗi HTTP ${res.status}`, res.status, body.errors);
  return body as T;
}
export const get = <T,>(url: string) => call<T>(url);
export const post = <T,>(url: string, body: unknown = {}) => call<T>(url, { method: 'POST', body: JSON.stringify(body) });

export const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const primary = `${btn} bg-rose-600 text-white hover:bg-rose-700`;
export const secondary = `${btn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`;
export const card = 'bg-white rounded-2xl border border-slate-200 p-4';
export const label = 'text-[11px] font-semibold text-slate-400 uppercase tracking-wider';
export const ROLE_VI: Record<string, string> = { owner: 'Chủ công ty', approver: 'Người duyệt', viewer: 'Người xem' };

/** Nhãn trạng thái campaign: màu theo việc cần làm (vàng = chờ người, xanh dương = agent đang chạy, xanh lá = xong). */
export const statusBadge = (s: CampaignStatus): { text: string; cls: string } => {
  const text = s === 'DONE' ? 'Hoàn tất' : (STEPS.find((x) => x.statuses.includes(s))?.label ?? s);
  if (s === 'SUGGESTED' || s === 'LIST_REVIEW') return { text: `Chờ duyệt${s === 'LIST_REVIEW' ? ' DS' : ''}`, cls: 'bg-amber-50 text-amber-700' };
  if (s === 'APPROVED' || s === 'BRIEFING') return { text, cls: 'bg-violet-50 text-violet-700' };
  if (s === 'RESEARCHING' || s === 'BOOKING') return { text, cls: 'bg-sky-50 text-sky-700' };
  return { text, cls: 'bg-emerald-50 text-emerald-700' };
};

export type Toast = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
export const input = 'rounded-xl border border-slate-200 px-3 py-2 text-sm';
export const REQ_VI: Record<TenantRequest['status'], string> = { pending: 'Đang chờ duyệt', approved: 'Đã duyệt', rejected: 'Bị từ chối', cancelled: 'Đã hủy' };
export type Run = <R>(label: string, fn: () => Promise<R>, ok?: string) => Promise<R | undefined>;

export const channelState = (ch: ChannelInfo) => {
  const acc = ch.accounts.find((a) => a.accountId === 'main') ?? ch.accounts[0];
  const paused = Boolean(acc && acc.status !== 'active');
  const ready = !paused && ch.installed && (acc?.hasSession || ch.loginKind === 'none');
  return { acc, paused, ready };
};


/** Tên các nguồn research công ty đang bật (để người dùng biết KOC tìm từ đâu). */
export const SOURCE_VI: Record<string, string> = { 'internal-list': 'Danh sách công ty', kalodata: 'Kalodata', mock: 'Dữ liệu mẫu' };
export const CHANNEL_VI: Record<string, string> = { zalo: 'Zalo', gmail: 'Gmail', tiktok: 'TikTok' };
