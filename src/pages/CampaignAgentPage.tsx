import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, MessageCircle, Building2, Check, ChevronRight, Loader2, LogIn, LogOut, Play, RefreshCw, Search, Shield, ThumbsDown, Trash2, Upload, UserPlus, X } from 'lucide-react';
// Chỉ import kiểu (bị xóa khi build) — giao diện nói chuyện với framework qua /api/fw.
import type { Campaign, CampaignBrief, CampaignStatus, ResearchRound, StatusEvent } from '../framework/core/campaign/model';
import type { CampaignSuggestion } from '../framework/core/campaign/suggest';
import type { DropStats } from '../framework/core/campaign/dropMath';
import type { BriefQuestionConfig } from '../framework/core/config/tenantConfig';
import type { Candidate } from '../framework/core/schema';
import type { Role } from '../framework/core/tenancy/roles';
import type { ChannelAccountState, Notification } from '../framework/storage/channelStore';

interface Props {
  onShowToast: (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}
interface Me {
  user: { userId: string; email: string; displayName?: string | null };
  tenants: Array<{ tenantId: string; name: string; roles: Role[] }>;
  isPlatformAdmin: boolean;
  requests: TenantRequest[];
}
interface TenantRequest {
  id: string;
  email: string;
  companyName: string;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  tenantId: string | null;
  reason: string | null;
  createdAt: string;
}
interface CampaignDetail { campaign: Campaign; history: StatusEvent[]; brief: CampaignBrief | null }
interface ChannelInfo {
  channel: string;
  installed: boolean;
  displayName: string;
  loginKind: 'oauth' | 'browser' | 'none';
  accounts: Array<ChannelAccountState & { hasSession: boolean }>;
}
interface AttemptView { id: string; candidateId: string; channel: string; sequence: number; status: string; sentAt: string | null; error: string | null }
interface BookingStatus {
  campaign: Campaign;
  approvedBy: { userId: string; at: string } | null;
  candidates: Array<Candidate & { attempts: AttemptView[] }>;
  dropStats: DropStats;
  jobs: { queued: number; running: number; failed: number };
  notifications: Notification[];
}

const STEPS: Array<{ key: CampaignStatus; label: string }> = [
  { key: 'SUGGESTED', label: 'Đề xuất' },
  { key: 'BRIEFING', label: 'Brief' },
  { key: 'RESEARCHING', label: 'Research' },
  { key: 'LIST_REVIEW', label: 'Duyệt danh sách' },
  { key: 'BOOKING', label: 'Booking' },
  { key: 'DONE', label: 'Xong' }
];
const ORDER: CampaignStatus[] = ['SUGGESTED', 'APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW', 'BOOKING', 'DONE'];
const STATUS_VI: Record<string, string> = {
  pending: 'Chờ liên hệ', contacted: 'Đã nhắn', replied: 'Đã trả lời', confirmed: 'Đồng ý', no_response: 'Không phản hồi', over_budget: 'Vượt ngân sách', declined: 'Từ chối'
};

const fmtMoney = (n: number | null | undefined) =>
  n == null ? '—' : n >= 1e9 ? `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr` : n.toLocaleString('vi-VN');
const fmtNum = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('vi-VN'));
const pct = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n * 100)}%`);

class HttpError extends Error {
  constructor(message: string, public status: number, public errors?: Record<string, string> | string[]) {
    super(message);
  }
}
async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(body.message || `Lỗi HTTP ${res.status}`, res.status, body.errors);
  return body as T;
}
const post = <T,>(url: string, body: unknown = {}) => call<T>(url, { method: 'POST', body: JSON.stringify(body) });

const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const primary = `${btn} bg-rose-600 text-white hover:bg-rose-700`;
const secondary = `${btn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`;
const card = 'bg-white rounded-2xl border border-slate-200 p-4';

export const CampaignAgentPage: React.FC<Props> = ({ onShowToast }) => {
  const toast = useRef(onShowToast);
  toast.current = onShowToast;
  const notify = useCallback<Toast>((t, m, k) => toast.current(t, m, k), []);
  const [me, setMe] = useState<Me | null | 'anon'>(null);
  const [tenantId, setTenantId] = useState<string | null>(() => localStorage.getItem('fw.tenant'));
  const [suggestions, setSuggestions] = useState<CampaignSuggestion[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [channels, setChannels] = useState<ChannelInfo[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CampaignDetail | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'campaign' | 'company' | 'admin'>('campaign');
  const [creating, setCreating] = useState(false);

  const tenant = me && me !== 'anon' ? me.tenants.find((t) => t.tenantId === tenantId) ?? null : null;
  const roles = tenant?.roles ?? [];
  const isOwner = roles.includes('owner');
  const isApprover = roles.includes('approver');
  const canWrite = isOwner || isApprover;
  const T = tenant ? `/api/fw/tenants/${encodeURIComponent(tenant.tenantId)}` : '';

  const reloadMe = useCallback(
    () =>
      call<Me>('/api/fw/me')
        .then((m) => {
          setMe(m);
          setTenantId((cur) => (m.tenants.some((t) => t.tenantId === cur) ? cur : m.tenants[0]?.tenantId ?? null));
        })
        .catch((e) => (e instanceof HttpError && e.status === 401 ? setMe('anon') : toast.current('Không tải được tài khoản', e.message, 'error'))),
    []
  );
  useEffect(() => {
    reloadMe();
    const q = new URLSearchParams(window.location.search);
    if (q.get('admin') === '1') toast.current('Bạn là quản trị nền tảng', 'Tạo công ty của bạn hoặc duyệt công ty đăng ký ở tab Quản trị nền tảng.', 'success');
    if (q.get('login') === 'expired') toast.current('Phiên đăng nhập Google đã hết hạn', 'Server vừa khởi động lại hoặc link đã dùng. Bấm "Đăng nhập Google" lần nữa.', 'warning');
    if (q.get('connected') === '1') toast.current('Đã kết nối kênh', q.get('channel') ?? '', 'success');
    if (q.get('connected') === '0') toast.current('Chưa kết nối được kênh', q.get('channel') ?? '', 'warning');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (tenantId) localStorage.setItem('fw.tenant', tenantId);
  }, [tenantId]);

  const loadLists = useCallback(async () => {
    if (!T) return;
    const [s, c, ch, n] = await Promise.all([
      call<CampaignSuggestion[]>(`${T}/suggestions`),
      call<Campaign[]>(`${T}/campaigns`),
      call<ChannelInfo[]>(`${T}/channels`),
      call<Notification[]>(`${T}/notifications`)
    ]);
    setSuggestions(s);
    setCampaigns(c);
    setChannels(ch);
    setNotifications(n);
  }, [T]);
  const loadDetail = useCallback(async () => {
    if (!T || !selectedId) return setDetail(null);
    setDetail(await call<CampaignDetail>(`${T}/campaigns/${selectedId}`));
  }, [T, selectedId]);

  useEffect(() => {
    setSelectedId(null);
    loadLists().catch((e) => toast.current('Không tải được dữ liệu', e.message, 'error'));
  }, [loadLists]);
  // Thông báo mới (KOC trả lời, kênh dừng…): hỏi lại mỗi 30 giây, bật toast cho phản hồi mới.
  const seenNotes = useRef<Set<number> | null>(null);
  useEffect(() => {
    seenNotes.current = null;
    if (!T) return;
    const poll = () =>
      call<Notification[]>(`${T}/notifications`)
        .then((list) => {
          const first = seenNotes.current == null;
          const seen = (seenNotes.current ??= new Set());
          const fresh = list.filter((n) => !seen.has(n.id));
          fresh.forEach((n) => seen.add(n.id));
          setNotifications(list);
          if (first) return;
          for (const n of fresh.filter((x) => x.kind === 'booking.reply')) toast.current('KOC vừa trả lời', n.message, 'success');
          if (fresh.some((x) => x.campaignId)) loadDetail().catch(() => undefined);
        })
        .catch(() => undefined);
    poll();
    const id = window.setInterval(poll, 30_000);
    return () => window.clearInterval(id);
  }, [T, loadDetail]);
  useEffect(() => {
    loadDetail().catch(() => setDetail(null));
  }, [loadDetail]);

  /** Chạy một thao tác, báo lỗi, rồi tải lại. Trả về kết quả (hoặc undefined khi lỗi). */
  const run = async <R,>(label: string, fn: () => Promise<R>, ok?: string): Promise<R | undefined> => {
    setBusy(label);
    try {
      const r = await fn();
      if (ok) toast.current(ok, '', 'success');
      return r;
    } catch (e) {
      const err = e as HttpError;
      toast.current('Agent báo lỗi', err.message, 'error');
      if (err.errors) throw err;
      return undefined;
    } finally {
      setBusy(null);
      await Promise.all([loadLists(), loadDetail()]).catch(() => undefined);
    }
  };

  if (me === null) return <div className="p-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>;
  if (me === 'anon')
    return (
      <div className={`${card} max-w-md mx-auto mt-10 text-center space-y-3`}>
        <Bot className="w-8 h-8 mx-auto text-rose-500" />
        <h1 className="text-lg font-bold text-slate-900">Campaign Agent</h1>
        <p className="text-sm text-slate-500">Đăng nhập bằng tài khoản Google đã được công ty mời để dùng agent.</p>
        <a className={primary} href="/api/fw/auth/login"><LogIn className="w-4 h-4" /> Đăng nhập Google</a>
      </div>
    );
  const logout = () => post('/api/fw/auth/logout').then(() => setMe('anon'));
  if (!tenant || creating)
    return (
      <div className="space-y-4 max-w-3xl mx-auto mt-6">
        {tenant && <button className={secondary} onClick={() => setCreating(false)}>← Quay lại {tenant.name}</button>}
        <Onboarding me={me} reload={async () => { await reloadMe(); }} onLogout={logout} toast={notify} onCreated={(id) => { setTenantId(id); setCreating(false); setTab('company'); }} />
        {me.isPlatformAdmin && <AdminPanel toast={notify} onChanged={reloadMe} />}
      </div>
    );

  const openNotes = notifications.filter((n) => !n.resolvedAt);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-rose-500 text-white flex items-center justify-center shrink-0"><Bot className="w-5 h-5" /></div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Campaign Agent</h1>
          <p className="text-xs text-slate-500">Agent đề xuất, hỏi brief, research và nhắn mời; không gửi gì khi approver chưa duyệt danh sách.</p>
        </div>
        <select className="text-xs border border-slate-200 rounded-xl px-2 py-1.5" value={tenant.tenantId} onChange={(e) => (e.target.value === '__new' ? setCreating(true) : setTenantId(e.target.value))}>
          {me.tenants.map((t) => <option key={t.tenantId} value={t.tenantId}>{t.name}</option>)}
          <option value="__new">+ {me.isPlatformAdmin ? 'Tạo công ty mới' : 'Đăng ký thêm công ty'}</option>
        </select>
        <span className="text-[11px] text-slate-500">{me.user.email} · {roles.join(', ')}</span>
        <button className={secondary} onClick={logout}><LogOut className="w-3.5 h-3.5" /> Thoát</button>
      </div>

      <nav className="flex gap-1 border-b border-slate-200">
        {([['campaign', 'Campaign', Bot], ['company', 'Công ty', Building2], ...(me.isPlatformAdmin ? [['admin', 'Quản trị nền tảng', Shield]] : [])] as Array<[typeof tab, string, typeof Bot]>).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 -mb-px ${tab === k ? 'border-rose-600 text-rose-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </nav>
      {tab === 'company' && <CompanyPanel key={T} T={T} isOwner={isOwner} myUserId={me.user.userId} toast={notify} />}
      {tab === 'admin' && me.isPlatformAdmin && <AdminPanel toast={notify} onChanged={reloadMe} />}
      {tab === 'campaign' && (<>

      {openNotes.length > 0 && (
        <div className="space-y-2">
          {openNotes.map((n) => (
            <div key={n.id} className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${n.level === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : n.level === 'info' ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
              {n.kind === 'booking.reply' ? <MessageCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span className="flex-1">
                {n.message}
                <span className="block text-[10px] opacity-60 mt-0.5">{new Date(n.createdAt).toLocaleString('vi-VN')}</span>
              </span>
              {n.campaignId && n.campaignId !== selectedId && <button className="underline" onClick={() => setSelectedId(n.campaignId)}>Xem campaign</button>}
              {canWrite && <button className="underline" onClick={() => run('note', () => post(`${T}/notifications/${n.id}/resolve`))}>{n.level === 'info' ? 'Đã xem' : 'Đã xử lý'}</button>}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-4">
        <aside className="space-y-4">
          <section className={card}>
            <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Agent đề xuất</h2>
            {suggestions.length === 0 && <p className="text-xs text-slate-400">Không có mốc nào trong 45 ngày tới.</p>}
            <div className="space-y-2">
              {suggestions.map((s) => (
                <div key={s.eventKey} className="rounded-xl border border-violet-100 bg-violet-50/50 p-2.5">
                  <div className="text-xs font-semibold text-slate-900">{s.name}</div>
                  <div className="text-[11px] text-slate-500">Liên hệ {s.plan.plannedContactCount} → {s.plan.expectedConfirmed.min}–{s.plan.expectedConfirmed.max} confirmed</div>
                  {canWrite && (
                    <button className={`${secondary} mt-2 w-full justify-center`} disabled={!!busy}
                      onClick={() => run('create', () => post<Campaign>(`${T}/campaigns`, { eventKey: s.eventKey })).then((c) => c && setSelectedId(c.id))}>
                      Tạo đề xuất <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
          <section className={card}>
            <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Campaign</h2>
            {campaigns.length === 0 && <p className="text-xs text-slate-400">Chưa có campaign.</p>}
            <div className="space-y-1">
              {campaigns.map((c) => (
                <button key={c.id} onClick={() => setSelectedId(c.id)} className={`w-full text-left rounded-xl px-2.5 py-2 text-xs ${c.id === selectedId ? 'bg-rose-50 text-rose-700' : 'hover:bg-slate-50 text-slate-700'}`}>
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-[11px] text-slate-400">{STEPS.find((x) => x.key === c.status)?.label ?? c.status}</div>
                </button>
              ))}
            </div>
          </section>
          <ChannelsPanel T={T} channels={channels} isOwner={isOwner} busy={busy} run={run} />
        </aside>

        <main>
          {!detail ? (
            <div className={`${card} text-sm text-slate-400`}>Chọn một campaign hoặc tạo từ đề xuất.</div>
          ) : (
            <CampaignView key={detail.campaign.id} T={T} detail={detail} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} />
          )}
        </main>
      </div>
      </>)}
    </div>
  );
};

type Toast = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
const input = 'rounded-xl border border-slate-200 px-3 py-2 text-sm';
const REQ_VI: Record<TenantRequest['status'], string> = { pending: 'Đang chờ duyệt', approved: 'Đã duyệt', rejected: 'Bị từ chối', cancelled: 'Đã hủy' };

/** Người chưa thuộc công ty nào: gửi yêu cầu tạo công ty, quản trị nền tảng duyệt. */
const Onboarding: React.FC<{ me: Me; reload: () => Promise<void>; onLogout: () => void; toast: Toast; onCreated: (tenantId: string) => void }> = ({ me, reload, onLogout, toast, onCreated }) => {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = me.requests.find((r) => r.status === 'pending');
  const last = me.requests[0];
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      const r = (await fn()) as Partial<TenantRequest> | undefined;
      toast(ok, '', 'success');
      await reload();
      if (r?.status === 'approved' && r.tenantId) onCreated(r.tenantId);
    } catch (e) {
      toast('Không thực hiện được', (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${card} space-y-4`}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-rose-500 text-white flex items-center justify-center shrink-0"><Building2 className="w-5 h-5" /></div>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-slate-900">{me.isPlatformAdmin ? 'Tạo công ty mới' : 'Đưa công ty của bạn lên Campaign Agent'}</h1>
          <p className="text-xs text-slate-500">Đăng nhập: {me.user.email}. {me.isPlatformAdmin ? 'Bạn là quản trị nền tảng nên công ty được tạo ngay, bạn là owner + approver.' : 'Nếu công ty bạn đã dùng hệ thống, nhờ owner công ty mời email này. Nếu chưa, gửi yêu cầu tạo công ty bên dưới.'}</p>
        </div>
        <button className={secondary} onClick={onLogout}><LogOut className="w-3.5 h-3.5" /> Thoát</button>
      </div>
      {pending ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 flex flex-wrap items-center gap-2">
          <span className="flex-1">Yêu cầu tạo <b>{pending.companyName}</b> đang chờ quản trị nền tảng duyệt.</span>
          <button className={secondary} disabled={busy} onClick={() => reload()}><RefreshCw className="w-3.5 h-3.5" /> Kiểm tra lại</button>
          <button className={secondary} disabled={busy} onClick={() => act(() => post(`/api/fw/tenant-requests/${pending.id}/cancel`), 'Đã hủy yêu cầu')}>Hủy yêu cầu</button>
        </div>
      ) : (
        <>
          {last?.status === 'rejected' && <p className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">Yêu cầu "{last.companyName}" bị từ chối: {last.reason}</p>}
          <div className="grid gap-2">
            <input className={input} placeholder="Tên công ty (vd: Công ty TNHH Balo Đông Á)" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
            <textarea className={input} rows={3} placeholder="Giới thiệu ngắn: ngành hàng, nhu cầu booking KOL/KOC… (không bắt buộc)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            <div><button className={primary} disabled={busy || name.trim().length < 2} onClick={() => act(() => post('/api/fw/tenant-requests', { companyName: name, note }), me.isPlatformAdmin ? 'Đã tạo công ty' : 'Đã gửi yêu cầu')}>{me.isPlatformAdmin ? 'Tạo công ty' : 'Gửi yêu cầu tạo công ty'}</button></div>
          </div>
          <p className="text-[11px] text-slate-400">Khi được duyệt, bạn thành owner + approver của công ty mới, tự mời thành viên và nhập danh sách KOC. Không cần API key. Dữ liệu các công ty tách biệt hoàn toàn.</p>
        </>
      )}
    </div>
  );
};

/** Quản trị nền tảng: duyệt công ty đăng ký, tạm khóa/mở lại. Không xem được dữ liệu bên trong công ty. */
const AdminPanel: React.FC<{ toast: Toast; onChanged: () => void }> = ({ toast, onChanged }) => {
  const [requests, setRequests] = useState<TenantRequest[]>([]);
  const [tenants, setTenants] = useState<Array<{ tenantId: string; name: string; status: string; members: number; createdAt: string }>>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [r, t] = await Promise.all([call<TenantRequest[]>('/api/fw/admin/tenant-requests'), call<typeof tenants>('/api/fw/admin/tenants')]);
    setRequests(r);
    setTenants(t);
  }, []);
  useEffect(() => { load().catch((e) => toast('Không tải được', e.message, 'error')); }, [load, toast]);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, '', 'success');
      onChanged();
    } catch (e) {
      toast('Không thực hiện được', (e as Error).message, 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };
  const pending = requests.filter((r) => r.status === 'pending');
  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1.5"><Shield className="w-4 h-4 text-rose-500" /> Yêu cầu tạo công ty ({pending.length} chờ duyệt)</h2>
        {pending.length === 0 && <p className="text-xs text-slate-400">Không có yêu cầu nào đang chờ.</p>}
        <div className="space-y-2">
          {pending.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-100 p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm text-slate-900 flex-1">{r.companyName}</b>
                <span className="text-slate-500">{r.email} · {new Date(r.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              {r.note && <p className="text-slate-600">{r.note}</p>}
              <div className="flex gap-2 pt-1">
                <button className={primary} disabled={busy} onClick={() => act(() => post(`/api/fw/admin/tenant-requests/${r.id}/approve`), `Đã tạo công ty ${r.companyName}`)}><Check className="w-3.5 h-3.5" /> Duyệt & tạo công ty</button>
                <button className={secondary} disabled={busy} onClick={() => { const reason = prompt('Lý do từ chối (người gửi sẽ thấy):'); if (reason?.trim()) act(() => post(`/api/fw/admin/tenant-requests/${r.id}/reject`, { reason }), 'Đã từ chối'); }}><X className="w-3.5 h-3.5" /> Từ chối</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2">Các công ty ({tenants.length})</h2>
        <table className="w-full text-xs">
          <thead className="text-slate-400 text-left"><tr><th className="py-1">Công ty</th><th>Mã</th><th>Thành viên</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.tenantId} className="border-t border-slate-100">
                <td className="py-1.5 font-semibold text-slate-800">{t.name}</td>
                <td className="text-slate-500">{t.tenantId}</td>
                <td>{t.members}</td>
                <td className={t.status === 'active' ? 'text-emerald-600' : 'text-rose-600'}>{t.status === 'active' ? 'hoạt động' : 'tạm khóa'}</td>
                <td className="text-right">
                  <button className={secondary} disabled={busy} onClick={() => { const next = t.status === 'active' ? 'suspended' : 'active'; if (next === 'active' || confirm(`Tạm khóa ${t.name}? Mọi tác vụ của công ty này sẽ dừng.`)) act(() => post(`/api/fw/admin/tenants/${t.tenantId}/status`, { status: next }), next === 'active' ? 'Đã mở lại' : 'Đã tạm khóa'); }}>
                    {t.status === 'active' ? 'Tạm khóa' : 'Mở lại'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-slate-400 mt-2">Quản trị nền tảng chỉ thấy thông tin chung; không xem được campaign, KOC hay tin nhắn bên trong công ty.</p>
      </section>
    </div>
  );
};

/** Công ty tự quản lý: mời thành viên, nhập danh sách KOC của mình (không cần API key). */
const CompanyPanel: React.FC<{ T: string; isOwner: boolean; myUserId: string; toast: Toast }> = ({ T, isOwner, myUserId, toast }) => {
  const [members, setMembers] = useState<Array<{ userId: string; email: string; name: string | null; roles: Role[] }>>([]);
  const [email, setEmail] = useState('');
  const [newRoles, setNewRoles] = useState<Role[]>(['viewer']);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setMembers(await call<typeof members>(`${T}/members`));
  }, [T]);
  useEffect(() => { load().catch((e) => toast('Không tải được', e.message, 'error')); }, [load, toast]);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, '', 'success');
    } catch (e) {
      toast('Không thực hiện được', (e as Error).message, 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };
  const ROLE_VI: Record<Role, string> = { owner: 'Owner (quản lý)', approver: 'Approver (duyệt)', viewer: 'Viewer (xem)' };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section className={`${card} space-y-3`}>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><UserPlus className="w-4 h-4 text-rose-500" /> Thành viên</h2>
        <div className="space-y-1">
          {members.map((m) => (
            <div key={m.userId} className="flex items-center gap-2 text-xs border-b border-slate-50 py-1.5">
              <span className="flex-1 text-slate-800">{m.name ? `${m.name} · ` : ''}{m.email}</span>
              <span className="text-slate-500">{m.roles.join(', ')}</span>
              {isOwner && m.userId !== myUserId && (
                <button className="text-slate-400 hover:text-rose-600" title="Gỡ khỏi công ty" disabled={busy} onClick={() => confirm(`Gỡ ${m.email} khỏi công ty?`) && act(() => call(`${T}/members/${m.userId}`, { method: 'DELETE', body: '{}' }), 'Đã gỡ thành viên')}><Trash2 className="w-3.5 h-3.5" /></button>
              )}
            </div>
          ))}
        </div>
        {isOwner ? (
          <div className="space-y-2 rounded-xl bg-slate-50 p-3">
            <input className={`${input} w-full`} type="email" placeholder="Email Google của người được mời" value={email} onChange={(e) => setEmail(e.target.value)} />
            <div className="flex flex-wrap gap-3 text-xs">
              {(['owner', 'approver', 'viewer'] as Role[]).map((r) => (
                <label key={r} className="inline-flex items-center gap-1"><input type="checkbox" checked={newRoles.includes(r)} onChange={() => setNewRoles(newRoles.includes(r) ? newRoles.filter((x) => x !== r) : [...newRoles, r])} /> {ROLE_VI[r]}</label>
              ))}
            </div>
            <button className={primary} disabled={busy || !email.includes('@') || newRoles.length === 0} onClick={() => act(() => call(`${T}/members`, { method: 'PUT', body: JSON.stringify({ email, roles: newRoles }) }), 'Đã mời — người này đăng nhập Google bằng đúng email là vào được').then(() => setEmail(''))}>Mời / cập nhật vai trò</button>
            <p className="text-[11px] text-slate-400">Chỉ approver duyệt được đề xuất và danh sách KOC trước khi agent nhắn tin.</p>
          </div>
        ) : <p className="text-[11px] text-slate-400">Chỉ owner mời được thành viên.</p>}
      </section>

      <CreatorListPanel T={T} canWrite={isOwner || members.find((m) => m.userId === myUserId)?.roles.includes('approver') === true} isOwner={isOwner} toast={toast} />
    </div>
  );
};

type Run = <R>(label: string, fn: () => Promise<R>, ok?: string) => Promise<R | undefined>;

const ChannelsPanel: React.FC<{ T: string; channels: ChannelInfo[]; isOwner: boolean; busy: string | null; run: Run }> = ({ T, channels, isOwner, busy, run }) => {
  const [pending, setPending] = useState<string | null>(null);
  const C = (ch: string) => `${T}/channels/${encodeURIComponent(ch)}`;
  const start = async (ch: ChannelInfo) => {
    const r = await run('login', () => post<{ instructions: string; authUrl?: string }>(`${C(ch.channel)}/login/start`));
    if (!r) return;
    if (r.authUrl) window.location.href = r.authUrl;
    else {
      setPending(ch.channel);
      alert(r.instructions);
    }
  };
  return (
    <section className={card}>
      <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Kênh liên hệ</h2>
      <div className="space-y-2">
        {channels.map((ch) => {
          const acc = ch.accounts.find((a) => a.accountId === 'main') ?? ch.accounts[0];
          const paused = acc && acc.status !== 'active';
          return (
            <div key={ch.channel} className="rounded-xl border border-slate-100 p-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">{ch.displayName}</span>
                <span className={!ch.installed ? 'text-slate-400' : paused ? 'text-rose-600' : acc?.hasSession || ch.loginKind === 'none' ? 'text-emerald-600' : 'text-amber-600'}>
                  {!ch.installed ? 'chưa cài' : paused ? 'đang dừng' : acc?.hasSession || ch.loginKind === 'none' ? 'sẵn sàng' : 'chưa đăng nhập'}
                </span>
              </div>
              {paused && <p className="text-[11px] text-rose-600 mt-1">{acc.pauseReason}</p>}
              {isOwner && ch.installed && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {ch.loginKind !== 'none' && pending !== ch.channel && <button className={secondary} disabled={!!busy} onClick={() => start(ch)}><LogIn className="w-3 h-3" /> Đăng nhập</button>}
                  {pending === ch.channel && (
                    <>
                      <button className={primary} disabled={!!busy} onClick={() => run('finish', () => post<{ state: string; detail?: string }>(`${C(ch.channel)}/login/finish`)).then((s) => { if (s?.state === 'ok') setPending(null); else if (s) alert(s.detail ?? 'Chưa đăng nhập xong.'); })}>Tôi đã đăng nhập xong</button>
                      <button className={secondary} onClick={() => run('cancel', () => post(`${C(ch.channel)}/login/cancel`)).then(() => setPending(null))}>Hủy</button>
                    </>
                  )}
                  {paused && <button className={secondary} disabled={!!busy} onClick={() => run('resume', () => post(`${C(ch.channel)}/resume`), 'Đã mở lại kênh')}>Mở lại</button>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[10px] text-slate-400 mt-2">Bạn tự đăng nhập trong cửa sổ được mở; agent không nhập mật khẩu/OTP và không vượt captcha.</p>
    </section>
  );
};

const CampaignView: React.FC<{ T: string; detail: CampaignDetail; isApprover: boolean; canWrite: boolean; busy: string | null; run: Run }> = ({ T, detail, isApprover, canWrite, busy, run }) => {
  const c = detail.campaign;
  const U = `${T}/campaigns/${c.id}`;
  const idx = ORDER.indexOf(c.status);
  return (
    <div className="space-y-4">
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{c.name}</h2>
            <p className="text-xs text-slate-500">{c.goal} · {c.period.start} → {c.period.end}</p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Mục tiêu <b>{c.targetConfirmed}</b> confirmed · liên hệ <b>{c.plannedContactCount}</b></div>
            <div className="text-[11px] text-slate-400">Drop {pct(c.dropRate.min)}–{pct(c.dropRate.max)} ({c.dropRate.source === 'tenant-history' ? `lịch sử công ty, ${c.dropRate.sample} người` : 'cấu hình'})</div>
          </div>
        </div>
        <ol className="flex flex-wrap gap-1 mt-3">
          {STEPS.map((s) => {
            const done = ORDER.indexOf(s.key) < idx;
            const cur = s.key === c.status || (c.status === 'APPROVED' && s.key === 'BRIEFING');
            return <li key={s.key} className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${cur ? 'bg-rose-600 text-white' : done ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-400'}`}>{done && <Check className="inline w-3 h-3 mr-0.5" />}{s.label}</li>;
          })}
        </ol>
      </div>

      {c.status === 'SUGGESTED' && (
        <div className={card}>
          <p className="text-sm text-slate-700 mb-3">Checkpoint 1: approver duyệt đề xuất campaign.</p>
          {isApprover ? <button className={primary} disabled={!!busy} onClick={() => run('approve', () => post(`${U}/approve`), 'Đã duyệt đề xuất')}><Check className="w-3.5 h-3.5" /> Duyệt đề xuất</button> : <p className="text-xs text-slate-400">Chờ approver duyệt.</p>}
        </div>
      )}
      {(c.status === 'APPROVED' || c.status === 'BRIEFING') && <BriefForm U={U} hasBrief={Boolean(detail.brief)} canWrite={canWrite} busy={busy} run={run} />}
      {(c.status === 'RESEARCHING' || c.status === 'LIST_REVIEW') && <ListReview U={U} status={c.status} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} />}
      {(c.status === 'BOOKING' || c.status === 'DONE') && <BookingView U={U} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} />}
    </div>
  );
};

const BriefForm: React.FC<{ U: string; hasBrief: boolean; canWrite: boolean; busy: string | null; run: Run }> = ({ U, hasBrief, canWrite, busy, run }) => {
  const [qs, setQs] = useState<BriefQuestionConfig[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    call<{ questions: BriefQuestionConfig[]; prefill: Record<string, string> }>(`${U}/brief-questions`).then((r) => {
      setQs(r.questions);
      setAnswers(r.prefill ?? {});
    }).catch(() => setQs([]));
  }, [U]);
  if (!qs) return <div className={card}><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></div>;
  const submit = () =>
    run('brief', () => call(`${U}/brief`, { method: 'PUT', body: JSON.stringify({ answers }) }), 'Đã lưu brief').then(() => setErrors({})).catch((e: HttpError) => setErrors((e.errors as Record<string, string>) ?? {}));
  return (
    <div className={`${card} space-y-3`}>
      <p className="text-sm text-slate-700">Agent hỏi brief để research đúng người.</p>
      {qs.map((q) => (
        <label key={q.id} className="block text-xs">
          <span className="font-semibold text-slate-700">{q.label}{q.required && <span className="text-rose-500"> *</span>}</span>
          <input className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm ${errors[q.id] ? 'border-rose-300' : 'border-slate-200'}`} placeholder={q.placeholder} value={answers[q.id] ?? ''} disabled={!canWrite}
            onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
          {errors[q.id] && <span className="text-[11px] text-rose-600">{errors[q.id]}</span>}
        </label>
      ))}
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          <button className={hasBrief ? secondary : primary} disabled={!!busy} onClick={submit}>{hasBrief ? 'Cập nhật brief' : 'Lưu brief'}</button>
          {hasBrief && (
            <button className={primary} disabled={!!busy} onClick={() => run('research', () => post(`${U}/research`), 'Research xong')}>
              {busy === 'research' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Chạy research
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const ListReview: React.FC<{ U: string; status: CampaignStatus; isApprover: boolean; canWrite: boolean; busy: string | null; run: Run }> = ({ U, status, isApprover, canWrite, busy, run }) => {
  const [rows, setRows] = useState<Candidate[]>([]);
  const [rounds, setRounds] = useState<ResearchRound[]>([]);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');
  const load = useCallback(async () => {
    const [r, rs] = await Promise.all([call<Candidate[]>(`${U}/candidates?search=${encodeURIComponent(search)}`), call<ResearchRound[]>(`${U}/rounds`)]);
    setRows(r);
    setRounds(rs);
  }, [U, search]);
  useEffect(() => { load().catch(() => undefined); }, [load]);
  const act = async <R,>(label: string, fn: () => Promise<R>, ok?: string) => { const r = await run(label, fn, ok); await load().catch(() => undefined); return r; };
  const approvedCount = rows.filter((r) => r.approved).length;
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-slate-700 flex-1">Vòng research {rounds.length} · {rows.length} ứng viên · đã chọn {approvedCount}</p>
        {canWrite && status === 'RESEARCHING' && <button className={primary} disabled={!!busy} onClick={() => act('research', () => post(`${U}/research`), 'Research xong')}>{busy === 'research' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Chạy tiếp research</button>}
      </div>
      {status === 'LIST_REVIEW' && (
        <>
          <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder="Tìm theo tên, handle, ngành…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-400 text-left"><tr><th className="py-1">Chọn</th><th>KOC</th><th>Followers</th><th>GMV</th><th>Tương tác</th><th>Điểm</th><th>Lý do</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100">
                    <td className="py-1.5"><input type="checkbox" checked={r.approved} disabled={!canWrite || !!busy} onChange={() => act('pick', () => post(`${U}/candidates/approval`, { ids: [r.id], approved: !r.approved }))} /></td>
                    <td><a className="font-semibold text-slate-800 hover:underline" href={r.creator.profileUrl ?? '#'} target="_blank" rel="noreferrer">{r.creator.displayName}</a><div className="text-[11px] text-slate-400">@{r.creator.handle}</div></td>
                    <td>{fmtNum(r.creator.metrics.followers)}</td>
                    <td>{fmtMoney(r.creator.metrics.gmv)}</td>
                    <td>{pct(r.creator.metrics.engagementRate)}</td>
                    <td className="font-semibold">{Math.round(r.score)}</td>
                    <td className="text-[11px] text-slate-500 max-w-[260px]">{r.reasons.slice(0, 2).join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 space-y-2">
            <p className="text-xs text-slate-600">Checkpoint 2: approver duyệt danh sách. <b>Agent không nhắn ai cho tới khi danh sách được duyệt.</b> Duyệt xong, agent <b>tự gửi</b> lời mời qua Gmail/Zalo/TikTok cho nhóm chạy thử, theo giới hạn tốc độ của từng kênh.</p>
            {isApprover ? (
              <div className="flex flex-wrap gap-2">
                <button className={primary} disabled={!!busy || approvedCount === 0} onClick={() => act('approve-list', () => post(`${U}/approve-list`), `Đã duyệt ${approvedCount} người`)}><Check className="w-3.5 h-3.5" /> Duyệt danh sách ({approvedCount})</button>
                <input className="flex-1 min-w-[180px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs" placeholder="Góp ý để research lại (vd: cần GMV cao hơn)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                <button className={secondary} disabled={!!busy || !feedback.trim()} onClick={() => act('reject', () => post(`${U}/reject-list`, { feedback }), 'Đã research lại theo góp ý').then(() => setFeedback(''))}><ThumbsDown className="w-3.5 h-3.5" /> Từ chối & research lại</button>
              </div>
            ) : <p className="text-[11px] text-slate-400">Chỉ approver duyệt được danh sách.</p>}
          </div>
        </>
      )}
    </div>
  );
};

const BookingView: React.FC<{ U: string; isApprover: boolean; canWrite: boolean; busy: string | null; run: Run }> = ({ U, isApprover, canWrite, busy, run }) => {
  const [st, setSt] = useState<BookingStatus | null>(null);
  const load = useCallback(async () => setSt(await call<BookingStatus>(`${U}/booking`)), [U]);
  useEffect(() => {
    load().catch(() => undefined);
    const t = setInterval(() => load().catch(() => undefined), 10_000);
    return () => clearInterval(t);
  }, [load]);
  if (!st) return <div className={card}><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></div>;
  const act = async <R,>(label: string, fn: () => Promise<R>, ok?: string) => { const r = await run(label, fn, ok); await load().catch(() => undefined); return r; };
  const b = st.campaign.booking;
  const counts = st.candidates.reduce<Record<string, number>>((m, x) => ((m[x.status] = (m[x.status] ?? 0) + 1), m), {});
  const needHuman = st.candidates.filter((x) => x.needsHuman);
  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          <span>Chế độ: <b>{b?.mode === 'full' ? 'toàn bộ' : 'chạy thử'}</b></span>
          <span>Tự động gửi: <b className={b?.autoRun ? 'text-emerald-600' : 'text-slate-500'}>{b?.autoRun ? 'đang bật' : 'tắt'}</b></span>
          <span>Đồng ý <b className="text-emerald-600">{counts.confirmed ?? 0}</b> / mục tiêu {st.campaign.targetConfirmed}</span>
          <span>Drop thực tế: <b>{pct(st.dropStats.dropRate)}</b> ({st.dropStats.finished} đã kết thúc)</span>
          <span>Job: {st.jobs.queued} chờ · {st.jobs.running} chạy · {st.jobs.failed} lỗi</span>
        </div>
        {canWrite && st.campaign.status === 'BOOKING' && (
          <div className="flex flex-wrap gap-2">
            <button className={primary} disabled={!!busy} onClick={() => act('tick', () => post(`${U}/booking/tick`), 'Đã xếp lượt gửi')}><Play className="w-3.5 h-3.5" /> Chạy một lượt</button>
            <button className={secondary} disabled={!!busy} onClick={() => act('auto', () => post(`${U}/booking/auto`, { autoRun: !b?.autoRun }))}><RefreshCw className="w-3.5 h-3.5" /> {b?.autoRun ? 'Tắt tự chạy' : 'Bật tự chạy'}</button>
            {isApprover && b?.mode === 'trial' && <button className={secondary} disabled={!!busy} onClick={() => act('full', () => post(`${U}/full-run`), 'Đã cho chạy toàn bộ')}>Duyệt chạy toàn bộ</button>}
          </div>
        )}
      </div>

      {needHuman.length > 0 && (
        <div className={`${card} space-y-2 border-amber-200`}>
          <h3 className="text-xs font-semibold text-amber-700">Cần người xử lý ({needHuman.length})</h3>
          {needHuman.map((x) => (
            <div key={x.id} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold">{x.creator.displayName}</span>
              <span className="text-slate-500 flex-1 truncate">{x.lastReply ?? 'Không rõ lần gửi trước có tới nơi không — kiểm tra thủ công.'}</span>
              {canWrite && (['confirmed', 'over_budget', 'declined'] as const).map((s) => (
                <button key={s} className={secondary} disabled={!!busy} onClick={() => act('resolve', () => post(`${U}/candidates/${x.id}/resolve`, { status: s }))}>{STATUS_VI[s]}</button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className={card}>
        <table className="w-full text-xs">
          <thead className="text-slate-400 text-left"><tr><th className="py-1">KOC</th><th>Trạng thái</th><th>Kênh</th><th>Báo giá</th><th>Follow-up</th><th>Phản hồi</th></tr></thead>
          <tbody>
            {st.candidates.map((x) => (
              <tr key={x.id} className="border-t border-slate-100">
                <td className="py-1.5 font-semibold text-slate-800">{x.creator.displayName}</td>
                <td>{STATUS_VI[x.status] ?? x.status}{x.attempts.some((a) => a.status === 'failed') && <X className="inline w-3 h-3 text-rose-500 ml-1" />}</td>
                <td>{x.contactChannel ?? '—'}</td>
                <td>{fmtMoney(x.quotedPriceVnd)}</td>
                <td>{x.followUpCount}</td>
                <td className="text-[11px] text-slate-500 max-w-[260px] truncate">{x.lastReply ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/** Cột bảng tính → trường; chấp nhận tiếng Việt/Anh, có dấu hay không. */
const COLUMN_ALIASES: Record<string, string[]> = {
  name: ['ten', 'ho ten', 'name', 'koc', 'kol', 'ten koc', 'ten kol'],
  handle: ['handle', 'tiktok', 'username', 'id tiktok', 'tai khoan', 'kenh'],
  platform: ['nen tang', 'platform'],
  profileUrl: ['link', 'url', 'profile', 'link kenh', 'link tiktok'],
  category: ['nganh', 'nganh hang', 'category', 'linh vuc', 'danh muc'],
  followers: ['follower', 'followers', 'luot theo doi', 'fl'],
  gmv: ['gmv', 'doanh thu', 'doanh so'],
  engagementRate: ['tuong tac', 'ty le tuong tac', 'engagement', 'er'],
  avgViews: ['view', 'views', 'luot xem', 'view tb', 'avg views'],
  ageRange: ['tuoi', 'do tuoi', 'age'],
  phone: ['sdt', 'so dien thoai', 'phone', 'zalo', 'dien thoai'],
  email: ['email', 'mail', 'gmail']
};
const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

/** CSV / dán từ Excel-Google Sheets (tab) → mảng object theo tên trường chuẩn. */
export const parseCreatorTable = (text: string): { rows: Array<Record<string, string>>; unknownColumns: string[] } => {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], unknownColumns: [] };
  const delim = lines[0].includes('\t') ? '\t' : lines[0].split(';').length > lines[0].split(',').length ? ';' : ',';
  const split = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
      } else if (ch === delim && !q) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  const header = split(lines[0]);
  const unknownColumns: string[] = [];
  const keys = header.map((h) => {
    const f = fold(h);
    const k = Object.entries(COLUMN_ALIASES).find(([, al]) => al.includes(f))?.[0] ?? null;
    if (!k && h) unknownColumns.push(h);
    return k;
  });
  const rows = lines.slice(1).map((l) => {
    const cells = split(l);
    const r: Record<string, string> = {};
    keys.forEach((k, i) => { if (k && cells[i]) r[k] = cells[i]; });
    return r;
  }).filter((r) => Object.keys(r).length);
  return { rows, unknownColumns };
};

const CreatorListPanel: React.FC<{ T: string; canWrite: boolean; isOwner: boolean; toast: Toast }> = ({ T, canWrite, isOwner, toast }) => {
  const [data, setData] = useState<{ count: number; creators: Candidate['creator'][] }>({ count: 0, creators: [] });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => setData(await call(`${T}/creator-list?limit=50`)), [T]);
  useEffect(() => { load().catch((e) => toast('Không tải được', e.message, 'error')); }, [load, toast]);
  const parsed = text.trim() ? parseCreatorTable(text) : null;
  const doImport = async () => {
    if (!parsed?.rows.length) return;
    setBusy(true);
    try {
      const r = await post<{ added: number; updated: number; errors: Array<{ row: number; error: string }> }>(`${T}/creator-list/import`, { rows: parsed.rows });
      toast('Đã nhập danh sách KOC', `${r.added} mới, ${r.updated} cập nhật${r.errors.length ? `, ${r.errors.length} dòng lỗi (vd dòng ${r.errors[0].row}: ${r.errors[0].error})` : ''}`, r.errors.length ? 'warning' : 'success');
      setText('');
    } catch (e) {
      toast('Không nhập được', (e as Error).message, 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };
  const onFile = (f: File | undefined) => { if (f) f.text().then(setText); };
  return (
    <section className={`${card} space-y-3`}>
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Upload className="w-4 h-4 text-rose-500" /> Danh sách KOC của công ty ({data.count})</h2>
      <p className="text-[11px] text-slate-500">Agent research từ danh sách này — <b>không cần API key</b>. Dán bảng từ Excel/Google Sheets (có dòng tiêu đề) hoặc chọn file CSV. Cột nhận được: Tên, TikTok/handle, Link, Ngành hàng, Followers, GMV, Tương tác, Lượt xem, Độ tuổi, SĐT/Zalo, Email.</p>
      {canWrite ? (
        <div className="space-y-2">
          <textarea className={`${input} w-full font-mono text-[11px]`} rows={5} placeholder={'Tên\tTikTok\tNgành hàng\tFollowers\tGMV\tSĐT\nLan Balo\t@lanbalo\tbalo du lịch\t25k\t80tr\t0901234567'} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className={`${secondary} cursor-pointer`}><Upload className="w-3.5 h-3.5" /> Chọn file CSV<input type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} /></label>
            <button className={primary} disabled={busy || !parsed?.rows.length} onClick={doImport}>Nhập {parsed?.rows.length ? `${parsed.rows.length} dòng` : ''}</button>
            {parsed && parsed.unknownColumns.length > 0 && <span className="text-amber-600">Bỏ qua cột: {parsed.unknownColumns.join(', ')}</span>}
            {isOwner && data.count > 0 && <button className="ml-auto text-slate-400 hover:text-rose-600" disabled={busy} onClick={() => confirm('Xóa toàn bộ danh sách KOC của công ty?') && call(`${T}/creator-list`, { method: 'DELETE', body: '{}' }).then(load)}>Xóa danh sách</button>}
          </div>
          <p className="text-[11px] text-slate-400">Có cột GMV thì agent lọc theo GMV; không có thì trả lời brief "GMV tối thiểu" là 0.</p>
        </div>
      ) : <p className="text-[11px] text-slate-400">Chỉ owner/approver nhập được danh sách.</p>}
      {data.creators.length > 0 && (
        <div className="max-h-56 overflow-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-400 text-left sticky top-0 bg-white"><tr><th className="py-1">KOC</th><th>Ngành</th><th>Followers</th><th>GMV</th><th>Liên hệ</th></tr></thead>
            <tbody>
              {data.creators.map((c) => (
                <tr key={c.externalId} className="border-t border-slate-100">
                  <td className="py-1 font-semibold text-slate-800">{c.displayName}{c.handle && <span className="text-slate-400 font-normal"> @{c.handle}</span>}</td>
                  <td className="text-slate-500">{c.categories.join(', ') || '—'}</td>
                  <td>{fmtNum(c.metrics.followers)}</td>
                  <td>{fmtMoney(c.metrics.gmv)}</td>
                  <td className="text-slate-500">{c.contacts.map((x) => x.channel).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
