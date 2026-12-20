import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AlertTriangle, Bot, MessageCircle, Building2, Loader2, LogIn, Shield } from 'lucide-react';
// Chỉ import kiểu (bị xóa khi build) — giao diện nói chuyện với framework qua /api/fw.
import type { Campaign } from '../framework/core/campaign/model';

import { CampaignCalendar } from '../components/campaignAgent/CampaignCalendar';
import type { SuggestionView } from '../services/campaignCalendar';
import { DirectionCards } from '../components/campaignAgent/DirectionCards';
import type { DirectionSuggestion } from '../framework/core/campaign/directions';
import { StartScreen } from '../components/campaignAgent/StartScreen';
import type { Progress } from '../services/bookingStart';
import type { Product } from '../types';
import type { Notification } from '../framework/storage/channelStore';
import { locale, tt } from '../i18n';

import { AdminPanel, Onboarding } from '../components/campaignAgent/AdminSection';
import { ChannelsPanel } from '../components/campaignAgent/ChannelsPanel';
import { ChannelSetup } from '../components/campaignAgent/ChannelSetup';
import { CampaignView } from '../components/campaignAgent/CampaignView';
import { CompanyPanel } from '../components/campaignAgent/CompanyPanel';
import { Me, CampaignDetail, ChannelInfo, HttpError, call, get, post, primary, secondary, card, label, Toast, channelState } from '../components/campaignAgent/shared';

interface Props {
  /** Sản phẩm của công ty đang chọn (cùng danh sách với trang Products). */
  products: Product[];
  onAddProduct: (product: Product) => void;
  onShowToast: (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const CampaignAgentPage: React.FC<Props> = ({ products, onAddProduct, onShowToast }) => {
  const toast = useRef(onShowToast);
  toast.current = onShowToast;
  const notify = useCallback<Toast>((t, m, k) => toast.current(t, m, k), []);
  const [me, setMe] = useState<Me | null | 'anon'>(null);
  // Công ty đang chọn là của cả app (thanh trên cùng); đổi ở đây là đổi cho cả app.
  const { activeTenant: appTenant, switchTenant } = useAuth();
  const [tenantId, setTenantId] = useState<string | null>(() => appTenant?.tenantId ?? localStorage.getItem('fw.tenant'));
  const [suggestions, setSuggestions] = useState<SuggestionView[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [suggestFor, setSuggestFor] = useState<{ month: string; product: Product } | null>(null);
  const [channels, setChannels] = useState<ChannelInfo[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CampaignDetail | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'campaign' | 'company' | 'admin'>('campaign');
  const [creating, setCreating] = useState(false);
  const [showAllNotes, setShowAllNotes] = useState(false);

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
        .catch((e) => (e instanceof HttpError && e.status === 401 ? setMe('anon') : toast.current(tt('Không tải được tài khoản', 'Could not load the account'), e.message, 'error'))),
    []
  );
  useEffect(() => {
    reloadMe();
    const q = new URLSearchParams(window.location.search);
    if (q.get('admin') === '1') toast.current(tt('Bạn là quản trị nền tảng', 'You are a platform admin'), tt('Tạo công ty của bạn hoặc duyệt công ty đăng ký ở Nâng cao → Quản trị nền tảng.', 'Create your company or approve new company requests under Advanced → Platform admin.'), 'success');
    if (q.get('login') === 'expired') toast.current(tt('Phiên đăng nhập Google đã hết hạn', 'Google sign-in expired'), tt('Server vừa khởi động lại hoặc link đã dùng. Bấm "Đăng nhập Google" lần nữa.', 'The server restarted or the link was already used. Click "Sign in with Google" again.'), 'warning');
    if (q.get('connected') === '1') toast.current(tt('Đã kết nối kênh', 'Channel connected'), q.get('channel') ?? '', 'success');
    if (q.get('connected') === '0') toast.current(tt('Chưa kết nối được kênh', 'Could not connect the channel'), q.get('detail') || (q.get('channel') ?? ''), 'warning');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (tenantId) localStorage.setItem('fw.tenant', tenantId);
  }, [tenantId]);

  const loadLists = useCallback(async () => {
    if (!T) return;
    const [s, c, ch, n, pr] = await Promise.all([
      call<SuggestionView[]>(`${T}/suggestions?days=366`),
      call<Campaign[]>(`${T}/campaigns`),
      call<ChannelInfo[]>(`${T}/channels`),
      call<Notification[]>(`${T}/notifications`),
      call<Record<string, Progress>>(`${T}/campaign-progress`).catch(() => ({}))
    ]);
    setProgress(pr);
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
    loadLists().catch((e) => toast.current(tt('Không tải được dữ liệu', 'Could not load data'), e.message, 'error'));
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
          for (const n of fresh.filter((x) => x.kind === 'booking.reply')) toast.current(tt('KOC vừa trả lời', 'A creator just replied'), n.message, 'success');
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
      toast.current(tt('Agent báo lỗi', 'Agent error'), err.message, 'error');
      if (err.errors) throw err;
      return undefined;
    } finally {
      setBusy(null);
      await Promise.all([loadLists(), loadDetail()]).catch(() => undefined);
    }
  };
  /** Từ gợi ý → tạo campaign ở bước Đề xuất rồi mở ngay để duyệt, trả lời brief, chọn KOC. */
  const createFromSuggestion = (eventKey: string) =>
    run('create', () => post<Campaign>(`${T}/campaigns`, { eventKey }), tt('Đã tạo đề xuất campaign', 'Campaign suggestion created')).then((c) => c && setSelectedId(c.id));

  /** Tạo campaign từ hướng đã chọn; approver thì duyệt luôn (Checkpoint 1), người khác gửi chờ duyệt. */
  const chooseDirection = (d: DirectionSuggestion, edits: { targetConfirmed: number; budgetPerKolVnd: number }, approve: boolean) => {
    if (!suggestFor) return;
    const { month, product } = suggestFor;
    run('direction', async () => {
      const c = await post<Campaign>(`${T}/campaigns/from-direction`, { month, directionId: d.id, product: { id: product.id, name: product.name, category: product.category, price: product.price }, ...edits });
      if (approve) await post(`${T}/campaigns/${c.id}/approve`);
      return c;
    }, approve ? tt('Đã duyệt hướng booking', 'Booking direction approved') : tt('Đã gửi người duyệt', 'Sent to an approver')).then((c) => { if (c) { setSuggestFor(null); setSelectedId(c.id); } });
  };

  if (me === null) return <div className="p-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>;
  if (me === 'anon')
    return (
      <div className={`${card} max-w-md mx-auto mt-10 text-center space-y-3`}>
        <Bot className="w-8 h-8 mx-auto text-rose-500" />
        <h1 className="text-lg font-bold text-slate-900">Campaign Agent</h1>
        <p className="text-sm text-slate-500">{tt('Đăng nhập bằng tài khoản Google đã được công ty mời để dùng agent.', 'Sign in with the Google account your company invited to use the agent.')}</p>
        <a className={primary} href="/api/fw/auth/login"><LogIn className="w-4 h-4" /> {tt('Đăng nhập Google', 'Sign in with Google')}</a>
      </div>
    );
  const logout = () => post('/api/fw/auth/logout').then(() => setMe('anon'));
  if (!tenant || creating)
    return (
      <div className="space-y-4 max-w-3xl mx-auto mt-6">
        {tenant && <button className={secondary} onClick={() => setCreating(false)}>{tt('← Quay lại', '← Back to')} {tenant.name}</button>}
        <Onboarding me={me} reload={async () => { await reloadMe(); }} onLogout={logout} toast={notify} onCreated={(id) => { setTenantId(id); setCreating(false); setTab('company'); }} />
        {me.isPlatformAdmin && <AdminPanel toast={notify} onChanged={reloadMe} />}
      </div>
    );

  // Thông báo kênh dừng đã thể hiện ở dải "Kênh liên hệ" (nút Kết nối) nên không lặp lại ở đây.
  const openNotes = notifications.filter((n) => !n.resolvedAt && !n.kind.startsWith('channel.'));

  return (
    <div className="space-y-5">
      {tab !== 'campaign' && (
        <div className="flex items-center gap-3">
          <button className="text-xs font-semibold text-slate-500 hover:text-slate-800" onClick={() => setTab('campaign')}>{tt('← Quay lại Booking AI', '← Back to Booking AI')}</button>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">{tab === 'company' ? tt('Cài đặt công ty cho Booking AI', 'Company settings for Booking AI') : tt('Quản trị nền tảng', 'Platform admin')}</h1>
        </div>
      )}
      {tab === 'company' && <CompanyPanel key={T} T={T} companyName={tenant.name} isOwner={isOwner} canWrite={canWrite} toast={notify} />}
      {tab === 'admin' && me.isPlatformAdmin && <AdminPanel toast={notify} onChanged={reloadMe} />}
      {tab === 'campaign' && (<>

      {openNotes.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className={label}>{tt('Thông báo', 'Notifications')} ({openNotes.length})</h2>
            {canWrite && openNotes.some((n) => n.level === 'info') && (
              <button className="text-[11px] text-slate-500 hover:text-slate-800 underline" onClick={() => run('note', () => Promise.all(openNotes.filter((n) => n.level === 'info').map((n) => post(`${T}/notifications/${n.id}/resolve`))))}>{tt('Đã xem tất cả phản hồi', 'Mark all replies as seen')}</button>
            )}
          </div>
          {(showAllNotes ? openNotes : openNotes.slice(0, 3)).map((n) => (
            <div key={n.id} className={`flex flex-wrap sm:flex-nowrap items-start gap-2 rounded-xl border px-3 py-2 text-xs ${n.level === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : n.level === 'info' ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
              {n.kind === 'booking.reply' ? <MessageCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span className="flex-1 min-w-0">
                {n.message}
                <span className="block text-[10px] opacity-60 mt-0.5">{new Date(n.createdAt).toLocaleString(locale())}</span>
              </span>
              <span className="flex shrink-0 gap-3 w-full sm:w-auto justify-end">
                {n.campaignId && n.campaignId !== selectedId && <button className="font-semibold underline" onClick={() => setSelectedId(n.campaignId)}>{tt('Xem', 'View')}</button>}
                {canWrite && <button className="underline opacity-70 hover:opacity-100" onClick={() => run('note', () => post(`${T}/notifications/${n.id}/resolve`))}>{n.level === 'info' ? tt('Đã xem', 'Seen') : tt('Đã xử lý', 'Handled')}</button>}
              </span>
            </div>
          ))}
          {openNotes.length > 3 && (
            <button className="text-[11px] text-slate-500 hover:text-slate-800" onClick={() => setShowAllNotes((v) => !v)}>{showAllNotes ? tt('Thu gọn', 'Show less') : tt(`Xem thêm ${openNotes.length - 3} thông báo`, `Show ${openNotes.length - 3} more`)}</button>
          )}
        </section>
      )}

      {detail ? (
        <div className="space-y-4">
          <button className="text-xs font-semibold text-slate-500 hover:text-slate-800" onClick={() => setSelectedId(null)}>{tt('← Tất cả campaign', '← All campaigns')}</button>
          <CampaignView key={detail.campaign.id} T={T} detail={detail} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} channelSetup={<ChannelSetup T={T} channels={channels} isOwner={isOwner} busy={busy} run={run} required />} channelsReady={channels.some((ch) => channelState(ch).ready)} />
        </div>
      ) : suggestFor ? (
        <DirectionCards
          month={suggestFor.month}
          product={suggestFor.product}
          load={() => post<DirectionSuggestion[]>(`${T}/directions`, { month: suggestFor.month, product: { id: suggestFor.product.id, name: suggestFor.product.name, category: suggestFor.product.category, price: suggestFor.product.price } })}
          canWrite={canWrite}
          isApprover={isApprover}
          busy={!!busy}
          onChoose={chooseDirection}
          onBack={() => setSuggestFor(null)}
        />
      ) : (
        <StartScreen
          tenantId={tenant.tenantId}
          products={products}
          onAddProduct={onAddProduct}
          campaigns={campaigns}
          progress={progress}
          calendar={suggestions}
          canWrite={canWrite}
          isApprover={isApprover}
          channelSetup={<ChannelSetup T={T} channels={channels} isOwner={isOwner} busy={busy} run={run} />}
          onSuggest={(month, product) => setSuggestFor({ month, product })}
          onOpen={setSelectedId}
          advanced={
            <>
              <div className="flex flex-wrap gap-2">
                <button className={secondary} onClick={() => setTab('company')}><Building2 className="w-3.5 h-3.5" /> {tt('Nguồn research & danh sách KOC của công ty', 'Research sources & company creator list')}</button>
                {me.isPlatformAdmin && <button className={secondary} onClick={() => setTab('admin')}><Shield className="w-3.5 h-3.5" /> {tt('Quản trị nền tảng', 'Platform admin')}</button>}
              </div>
              <ChannelsPanel T={T} channels={channels} isOwner={isOwner} busy={busy} run={run} />
              <CampaignCalendar T={T} suggestions={suggestions} canWrite={canWrite} isOwner={isOwner} busy={!!busy} onCreate={createFromSuggestion} onCalendarSaved={() => loadLists().catch(() => undefined)} toast={notify} />
            </>
          }
        />
      )}
      </>)}
    </div>
  );
};
