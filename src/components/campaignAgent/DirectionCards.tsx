import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, Pencil, RefreshCw, Shuffle } from 'lucide-react';
import type { DirectionSuggestion } from '../../framework/core/campaign/directions';
import { buildCampaignPlan } from '../../framework/core/campaign/dropMath';
import type { Product } from '../../types';
import { tt } from '../../i18n';

/** Thẻ đề xuất: 3 hướng mỗi lần, "Xem hướng khác" xoay sang hướng còn lại. Chưa duyệt thì chưa gửi gì. */

const SHOWN = 3;
const money = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(2)}${tt('tr', 'M')}` : n > 0 ? `${Math.round(n / 1000)}k` : tt('0đ', '0'));
const fieldCls = 'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-rose-300 focus:ring-2 focus:ring-rose-100';

export interface DirectionEdits { targetConfirmed: number; budgetPerKolVnd: number }

export const DirectionCards: React.FC<{
  month: string;
  product: Product;
  load: () => Promise<DirectionSuggestion[]>;
  canWrite: boolean;
  isApprover: boolean;
  busy: boolean;
  /** approve=true: tạo rồi duyệt luôn (chỉ approver). */
  onChoose: (d: DirectionSuggestion, edits: DirectionEdits, approve: boolean) => void;
  onBack: () => void;
}> = ({ month, product, load, canWrite, isApprover, busy, onChoose, onBack }) => {
  const [pool, setPool] = useState<DirectionSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);

  const fetchPool = useCallback(() => {
    setPool(null);
    setError(null);
    load().then((p) => { setPool(p); setOffset(0); }).catch((e) => setError(e instanceof Error ? e.message : tt('Không tải được gợi ý.', 'Could not load suggestions.')));
  }, [load]);
  useEffect(fetchPool, [fetchPool]);

  const shown = pool ? Array.from({ length: Math.min(SHOWN, pool.length) }, (_, i) => pool[(offset + i) % pool.length]) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <button className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800" onClick={onBack}><ArrowLeft className="h-3.5 w-3.5" /> {tt('Đổi tháng / sản phẩm', 'Change month / product')}</button>
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">{tt('Hướng booking gợi ý', 'Suggested booking directions')}</h1>
        <p className="mt-1 text-sm text-slate-500">{product.name} · {tt('tháng', 'month')} {Number(month.slice(5))}/{month.slice(0, 4)}. {tt('Chọn một hướng, chưa duyệt thì agent chưa liên hệ ai.', 'Pick a direction. The agent will not contact anyone until you approve.')}</p>
      </div>

      {!pool && !error && <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {tt('Đang tính gợi ý từ lịch và lịch sử của công ty…', 'Working out suggestions from the company calendar and history…')}</div>}
      {error && (
        <div role="alert" className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p>{tt('Chưa lấy được gợi ý', 'Could not get suggestions')}: {error}</p>
          <button className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 hover:bg-rose-100" onClick={fetchPool}><RefreshCw className="h-3.5 w-3.5" /> {tt('Thử lại', 'Try again')}</button>
        </div>
      )}

      {shown.map((d) => (
        <DirectionCard key={d.id} d={d} editing={editing === d.id} onEdit={() => setEditing(editing === d.id ? null : d.id)} canWrite={canWrite} isApprover={isApprover} busy={busy} onChoose={onChoose} />
      ))}

      {pool && pool.length > SHOWN && (
        <button className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => { setOffset((offset + SHOWN) % pool.length); setEditing(null); }}>
          <Shuffle className="h-3.5 w-3.5" /> {tt('Xem hướng khác', 'See other directions')}
        </button>
      )}
      {!canWrite && pool && <p className="text-xs text-slate-400">{tt('Bạn đang ở vai trò chỉ xem nên chỉ xem được gợi ý.', 'You have view-only access, so you can only view suggestions.')}</p>}
    </div>
  );
};

const DirectionCard: React.FC<{ d: DirectionSuggestion; editing: boolean; onEdit: () => void; canWrite: boolean; isApprover: boolean; busy: boolean; onChoose: (d: DirectionSuggestion, e: DirectionEdits, approve: boolean) => void }> = ({ d, editing, onEdit, canWrite, isApprover, busy, onChoose }) => {
  const [target, setTarget] = useState(String(d.targetConfirmed));
  const [budget, setBudget] = useState(String(d.budget.perKolVnd));
  const t = Math.max(1, Math.floor(Number(target) || 0));
  const b = Math.max(0, Math.floor(Number(budget.replace(/[^\d]/g, '')) || 0));
  // Cùng công thức với server: số cần liên hệ = mục tiêu / (1 − drop rate cao nhất).
  const plan = buildCampaignPlan(t, d.plan.dropRate);
  const edits = { targetConfirmed: t, budgetPerKolVnd: b };
  return (
    <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-base font-bold text-slate-900">{d.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{d.reason}</p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{tt('Nên tìm', 'Look for')}</dt><dd className="mt-0.5 text-slate-800">{d.kolType}</dd></div>
        <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{tt('Cần liên hệ', 'To contact')}</dt><dd className="mt-0.5 text-slate-800"><b>{plan.plannedContactCount}</b> {tt('người → dự kiến', 'people → expected')} {plan.expectedConfirmed.min}–{plan.expectedConfirmed.max} {tt('đồng ý (cần chốt', 'to agree (need')} {t})</dd></div>
        <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{tt('Ngân sách gợi ý', 'Suggested budget')}</dt><dd className="mt-0.5 text-slate-800"><b>{money(b)}</b>{tt('/người · tổng ~', '/person · total ~')}{money(b * t)}</dd></div>
      </dl>

      {editing && (
        <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">{tt('Số người cần chốt', 'Creators to confirm')}</span><input className={fieldCls} inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">{tt('Ngân sách mỗi người (đ)', 'Budget per creator (VND)')}</span><input className={fieldCls} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} /></label>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {d.alreadyCreated ? (
          <span className="text-xs font-semibold text-emerald-700">{tt('Đã tạo campaign cho hướng này', 'A campaign was already created for this direction')}</span>
        ) : canWrite && (
          <>
            <button className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50" disabled={busy || t < 1} onClick={() => onChoose(d, edits, isApprover)}>
              <Check className="h-4 w-4" /> {isApprover ? tt('Duyệt hướng này', 'Approve this direction') : tt('Gửi người duyệt', 'Send to an approver')}
            </button>
            <button className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /> {editing ? tt('Xong', 'Done') : tt('Chỉnh nhanh', 'Quick edit')}</button>
          </>
        )}
      </div>
    </article>
  );
};
