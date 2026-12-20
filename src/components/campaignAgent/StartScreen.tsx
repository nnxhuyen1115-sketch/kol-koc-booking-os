import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, Loader2, Plus, Sparkles } from 'lucide-react';
import type { Campaign, CampaignStatus } from '../../framework/core/campaign/model';
import type { Product } from '../../types';
import { defaultMonth, droppedCount, EMPTY_PROGRESS, monthOptions, waitingFor, type Progress } from '../../services/bookingStart';
import type { SuggestionView } from '../../services/campaignCalendar';
import { locale, lazyMap, tt } from '../../i18n';
import { normalizeProductLink, productLinkFields } from '../../services/productLink';

/**
 * Màn chính: chỉ hỏi 2 điều — tháng nào, sản phẩm nào — rồi một nút "Gợi ý hướng booking".
 * Bên dưới là thẻ gọn cho các campaign đang chạy. Việc phụ nằm trong mục "Nâng cao".
 */

const card = 'bg-white rounded-2xl border border-slate-200';
const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-rose-300 focus:ring-2 focus:ring-rose-100';
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed';

const badgeNow = (): Record<CampaignStatus, { text: string; cls: string }> => ({
  SUGGESTED: { text: tt('Chờ duyệt', 'Awaiting approval'), cls: 'bg-amber-50 text-amber-700' },
  APPROVED: { text: 'Brief', cls: 'bg-violet-50 text-violet-700' },
  BRIEFING: { text: 'Brief', cls: 'bg-violet-50 text-violet-700' },
  RESEARCHING: { text: tt('Tìm KOC', 'Finding creators'), cls: 'bg-sky-50 text-sky-700' },
  LIST_REVIEW: { text: tt('Chờ duyệt DS', 'List awaiting approval'), cls: 'bg-amber-50 text-amber-700' },
  BOOKING: { text: tt('Đang booking', 'Booking in progress'), cls: 'bg-sky-50 text-sky-700' },
  DONE: { text: tt('Hoàn tất', 'Done'), cls: 'bg-emerald-50 text-emerald-700' }
});
const ADD_PRODUCT = '__add';

const linkOf = (p: Product | null) => p?.tiktokShopUrl || p?.shopeeUrl || p?.websiteUrl || '';

export interface StartScreenProps {
  tenantId: string;
  products: Product[];
  onAddProduct: (product: Product) => void;
  campaigns: Campaign[];
  progress: Record<string, Progress>;
  calendar: SuggestionView[];
  canWrite: boolean;
  isApprover: boolean;
  /** Tên các kênh đang dừng, cần đăng nhập lại. */
  pausedChannels: string[];
  onSuggest: (month: string, product: Product) => void;
  onOpen: (campaignId: string) => void;
  /** Phần "Nâng cao" (kênh liên hệ, lịch mùa vụ…) do trang truyền vào. */
  advanced: React.ReactNode;
}

export const StartScreen: React.FC<StartScreenProps> = ({ tenantId, products, onAddProduct, campaigns, progress, calendar, canWrite, isApprover, pausedChannels, onSuggest, onOpen, advanced }) => {
  const today = useMemo(() => new Date(), []);
  const months = useMemo(() => monthOptions(today, calendar), [today, calendar]);
  const [month, setMonth] = useState(() => defaultMonth(today));
  const [productId, setProductId] = useState('');
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', category: '', price: '', description: '', link: '' });
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const product = products.find((p) => p.id === productId) ?? null;
  const monthInfo = months.find((m) => m.value === month);
  const draftLink = normalizeProductLink(draft.link);
  const linkBad = draft.link.trim() !== '' && !draftLink;
  const draftOk = draft.name.trim().length >= 2 && draft.category.trim().length >= 2 && !linkBad;

  const saveProduct = () => {
    const price = Number(draft.price.replace(/[^\d]/g, ''));
    const p: Product = {
      id: `prod-${Date.now().toString(36)}`,
      companyId: tenantId,
      name: draft.name.trim(),
      category: draft.category.trim(),
      price: price > 0 ? price : null,
      image: '',
      activeCampaigns: [],
      aiKnowledgeStatus: 'draft',
      description: draft.description.trim(),
      usp: '',
      targetCustomer: '',
      samplePolicy: '',
      keyFeatures: [],
      ...productLinkFields(draftLink),
      createdAt: new Date().toISOString()
    };
    onAddProduct(p);
    setProductId(p.id);
    setAdding(false);
    setDraft({ name: '', category: '', price: '', description: '', link: '' });
  };

  const running = campaigns.filter((c) => c.status !== 'DONE');
  const finished = campaigns.filter((c) => c.status === 'DONE');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {pausedChannels.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="flex-1 min-w-[200px]">{tt('Cần đăng nhập lại', 'Sign in again to')} {pausedChannels.join(', ')}. {tt('Agent đã dừng gửi trên kênh này và không tự đăng nhập.', 'The agent stopped sending on this channel and will not sign in by itself.')}</span>
          <button className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 hover:bg-rose-100" onClick={() => setAdvancedOpen(true)}>{tt('Xem hướng dẫn', 'See instructions')}</button>
        </div>
      )}

      <section className={`${card} p-5 sm:p-7 space-y-5`}>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Booking KOL/KOC</h1>
          <p className="mt-1 text-sm text-slate-500">{tt('Chọn tháng và sản phẩm, agent sẽ gợi ý hướng booking để bạn duyệt.', 'Pick a month and a product and the agent will suggest booking directions for you to approve.')}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600">{tt('Tháng', 'Month')}</span>
            <select className={field} value={month} onChange={(e) => setMonth(e.target.value)}>
              {months.map((m) => <option key={m.value} value={m.value}>{m.label}{m.events.length ? tt(' • có mốc', ' • has events') : ''}</option>)}
            </select>
            <span className="block min-h-[1rem] text-[11px] text-slate-400">{monthInfo?.events.length ? tt(`Mốc của công ty: ${monthInfo.events.join(', ')}`, `Company events: ${monthInfo.events.join(', ')}`) : tt('Tháng này chưa có mốc sale/lễ trong lịch của công ty.', 'No sale or holiday events this month in the company calendar.')}</span>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600">{tt('Sản phẩm', 'Product')}</span>
            <select
              className={field}
              value={adding ? ADD_PRODUCT : productId}
              onChange={(e) => (e.target.value === ADD_PRODUCT ? setAdding(true) : (setAdding(false), setProductId(e.target.value)))}
              disabled={!canWrite}
            >
              <option value="">{products.length ? tt('Chọn sản phẩm…', 'Choose a product…') : tt('Chưa có sản phẩm', 'No products yet')}</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              <option value={ADD_PRODUCT}>{tt('+ Thêm sản phẩm mới', '+ Add a new product')}</option>
            </select>
            <span className="block min-h-[1rem] text-[11px] text-slate-400">{product ? [product.category, product.price ? `${product.price.toLocaleString(locale())}đ` : null].filter(Boolean).join(' • ') : ''}</span>
            {linkOf(product) && <a href={linkOf(product)} target="_blank" rel="noreferrer noopener" className="block truncate text-[11px] font-semibold text-rose-600 hover:underline">{tt('Xem trang sản phẩm ↗', 'View product page ↗')}</a>}
          </label>
        </div>

        {adding && (
          <div className="space-y-3 rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-700">{tt('Thêm nhanh sản phẩm', 'Quick add a product')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={field} placeholder={tt('Tên sản phẩm *', 'Product name *')} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              <input className={field} placeholder={tt('Ngành hàng * (vd: balo du lịch)', 'Category * (e.g. travel backpack)')} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
              <input className={field} inputMode="numeric" placeholder={tt('Giá (đ) — không bắt buộc', 'Price (VND) — optional')} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
              <input className={field} placeholder={tt('Mô tả ngắn — không bắt buộc', 'Short description — optional')} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
            <div className="space-y-1">
              <input className={field} inputMode="url" placeholder={tt('Link sản phẩm (TikTok Shop, Shopee hoặc website) — không bắt buộc', 'Product link (TikTok Shop, Shopee or website) — optional')} value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} />
              {linkBad && <p className="text-[11px] text-red-600">{tt('Link chưa đúng. Ví dụ: https://shopee.vn/ten-san-pham', 'That link looks wrong. Example: https://shopee.vn/product-name')}</p>}
            </div>
            <div className="flex gap-2">
              <button className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50" disabled={!draftOk} onClick={saveProduct}><Plus className="mr-1 inline h-3.5 w-3.5" />{tt('Lưu sản phẩm', 'Save product')}</button>
              <button className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={() => setAdding(false)}>{tt('Hủy', 'Cancel')}</button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <button className={`${primary} w-full sm:w-auto`} disabled={!canWrite || !product || !month} onClick={() => product && onSuggest(month, product)}>
            <Sparkles className="h-4 w-4" /> {tt('Gợi ý hướng booking', 'Suggest booking directions')}
          </button>
          {!canWrite && <p className="text-xs text-slate-400">{tt('Bạn đang ở vai trò chỉ xem nên chưa tạo được đề xuất.', 'You have view-only access, so you cannot create suggestions.')}</p>}
          {canWrite && !product && <p className="text-xs text-slate-400">{tt('Chọn một sản phẩm để bắt đầu.', 'Choose a product to get started.')}</p>}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900">{tt('Campaign đang chạy', 'Running campaigns')} {running.length > 0 && <span className="font-normal text-slate-400">({running.length})</span>}</h2>
        {running.length === 0 && (
          <div className={`${card} border-dashed p-6 text-center text-sm text-slate-500`}>{tt('Chưa có campaign nào. Chọn tháng và sản phẩm ở trên để tạo campaign đầu tiên.', 'No campaigns yet. Pick a month and a product above to create your first one.')}</div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {running.map((c) => <CampaignCard key={c.id} c={c} p={progress[c.id] ?? EMPTY_PROGRESS} who={{ isApprover, canWrite }} onOpen={onOpen} />)}
        </div>
        {finished.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-slate-500">{tt('Đã hoàn tất', 'Completed')} ({finished.length})</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {finished.map((c) => <CampaignCard key={c.id} c={c} p={progress[c.id] ?? EMPTY_PROGRESS} who={{ isApprover, canWrite }} onOpen={onOpen} />)}
            </div>
          </details>
        )}
      </section>

      <details open={advancedOpen} onToggle={(e) => setAdvancedOpen((e.target as HTMLDetailsElement).open)} className={`${card} p-4`}>
        <summary className="cursor-pointer text-xs font-semibold text-slate-500">{tt('Nâng cao', 'Advanced')}</summary>
        <div className="mt-4 space-y-4">{advanced}</div>
      </details>
    </div>
  );
};

const CampaignCard: React.FC<{ c: Campaign; p: Progress; who: { isApprover: boolean; canWrite: boolean }; onOpen: (id: string) => void }> = ({ c, p, who, onOpen }) => {
  const badge = badgeNow()[c.status];
  const waiting = waitingFor(c, p, who);
  const started = c.status === 'BOOKING' || c.status === 'DONE';
  const pct = c.targetConfirmed ? Math.min(100, Math.round((p.confirmed / c.targetConfirmed) * 100)) : 0;
  return (
    <button onClick={() => onOpen(c.id)} className={`${card} p-4 text-left transition-colors hover:border-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-100`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-slate-900">{c.name}</div>
          <div className="text-[11px] text-slate-400">{c.period.start} → {c.period.end}</div>
        </div>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>{badge.text}</span>
      </div>
      {started ? (
        <div className="mt-3 space-y-1.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
          <div className="text-xs text-slate-600">
            {tt('Đã liên hệ', 'Contacted')} <b>{p.contacted}/{p.approved}</b> · {tt('đồng ý', 'agreed')} <b className="text-emerald-700">{p.confirmed}/{c.targetConfirmed}</b>{droppedCount(p) > 0 && <> · {tt('drop', 'dropped')} <b>{droppedCount(p)}</b></>}
          </div>
        </div>
      ) : (
        <div className="mt-3 text-xs text-slate-500">{tt('Mục tiêu', 'Target')} <b className="text-slate-700">{c.targetConfirmed}</b> {tt('người đồng ý · liên hệ', 'agreed · contact')} <b className="text-slate-700">{c.plannedContactCount}</b></div>
      )}
      {waiting && (
        <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-amber-700">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> {waiting} <ChevronRight className="ml-auto h-3.5 w-3.5" />
        </div>
      )}
    </button>
  );
};

export const StartLoading: React.FC = () => <div className="flex justify-center p-10"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>;
