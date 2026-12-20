import React, { useState } from 'react';
import { Check } from 'lucide-react';

import type { Campaign } from '../../framework/core/campaign/model';
import { BookingView } from './BookingView';
import { BriefForm } from './BriefForm';
import { CandidateList } from './CandidateList';
import { tt } from '../../i18n';
import { CampaignDetail, STEPS, ORDER, pct, call, get, post, primary, secondary, card, label, input, Run } from './shared';

export const CampaignView: React.FC<{ T: string; detail: CampaignDetail; isApprover: boolean; canWrite: boolean; busy: string | null; run: Run; channelSetup?: React.ReactNode; channelsReady?: boolean }> = ({ T, detail, isApprover, canWrite, busy, run, channelSetup, channelsReady = true }) => {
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
            <div>{tt('Mục tiêu', 'Target')} <b>{c.targetConfirmed}</b> confirmed · {tt('liên hệ', 'contact')} <b>{c.plannedContactCount}</b></div>
            <div className="text-[11px] text-slate-400">Drop {pct(c.dropRate.min)}–{pct(c.dropRate.max)} ({c.dropRate.source === 'tenant-history' ? tt(`lịch sử công ty, ${c.dropRate.sample} người`, `company history, ${c.dropRate.sample} people`) : tt('cấu hình', 'config')})</div>
          </div>
        </div>
        <ol className="flex items-center mt-4">
          {STEPS.map((s, i) => {
            const curIdx = c.status === 'DONE' ? STEPS.length : STEPS.findIndex((x) => x.statuses.includes(c.status));
            const done = i < curIdx;
            const cur = i === curIdx;
            return (
              <li key={s.key} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
                <span className="flex flex-col items-center gap-1 min-w-[56px]">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${cur ? 'bg-rose-600 text-white ring-4 ring-rose-100' : done ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}`}>
                    {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                  </span>
                  <span className={`text-[10px] font-semibold whitespace-nowrap ${cur ? 'text-rose-700' : done ? 'text-emerald-700' : 'text-slate-400'}`}>{s.label}</span>
                </span>
                {i < STEPS.length - 1 && <span className={`flex-1 h-0.5 mb-4 rounded ${done ? 'bg-emerald-300' : 'bg-slate-100'}`} />}
              </li>
            );
          })}
        </ol>
      </div>

      {c.status === 'SUGGESTED' && <SuggestionReview U={U} c={c} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} />}
      {(c.status === 'APPROVED' || c.status === 'BRIEFING') && <BriefForm T={T} U={U} campaign={c} hasBrief={Boolean(detail.brief)} canWrite={canWrite} busy={busy} run={run} />}
      {(c.status === 'RESEARCHING' || c.status === 'LIST_REVIEW') && <CandidateList U={U} status={c.status} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} get={get} post={post} />}
      {c.status === 'BOOKING' && !channelsReady && channelSetup}
      {(c.status === 'BOOKING' || c.status === 'DONE') && <BookingView U={U} isApprover={isApprover} canWrite={canWrite} busy={busy} run={run} channelsReady={channelsReady} />}
    </div>
  );
};

/** Checkpoint 1: xem đề xuất (mục tiêu, số cần liên hệ, drop, số dự kiến confirmed) → Duyệt hoặc Chỉnh sửa. */
export const SuggestionReview: React.FC<{ U: string; c: Campaign; isApprover: boolean; canWrite: boolean; busy: string | null; run: Run }> = ({ U, c, isApprover, canWrite, busy, run }) => {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: c.name, goal: c.goal, start: c.period.start, end: c.period.end, targetConfirmed: String(c.targetConfirmed) });
  const planned = c.plannedContactCount;
  const floorSafe = (n: number) => Math.floor(n + 1e-9);
  const confirmed = { min: floorSafe(planned * (1 - c.dropRate.max)), max: floorSafe(planned * (1 - c.dropRate.min)) };
  const target = Number(form.targetConfirmed);
  const formOk = form.name.trim().length >= 2 && Number.isInteger(target) && target >= 1 && form.start <= form.end;
  const save = () =>
    run('edit', () => call(U, { method: 'PATCH', body: JSON.stringify({ name: form.name, goal: form.goal, period: { start: form.start, end: form.end }, targetConfirmed: target }) }), tt('Đã sửa đề xuất', 'Suggestion updated')).then((r) => r && setEditing(false));
  const fields: Array<[string, string]> = [
    [tt('Mục tiêu', 'Goal'), c.goal || '—'],
    [tt('Thời gian', 'Period'), `${c.period.start} → ${c.period.end}`],
    [tt('Số KOC cần đồng ý', 'Creators needed to agree'), String(c.targetConfirmed)],
    [tt('Số cần liên hệ', 'Creators to contact'), String(planned)],
    [tt('Drop dự kiến', 'Expected drop'), `${pct(c.dropRate.min)}–${pct(c.dropRate.max)} (${planned - confirmed.max}–${planned - confirmed.min} ${tt('người', 'people')})`],
    [tt('Dự kiến đồng ý', 'Expected to agree'), `${confirmed.min}–${confirmed.max} ${tt('người', 'people')}`]
  ];
  return (
    <div className={`${card} space-y-3`}>
      <p className="text-sm text-slate-700">{tt('Checkpoint 1: xem đề xuất của agent.', 'Checkpoint 1: review the agent\'s suggestion.')} <b>{tt('Chưa duyệt thì không sang bước brief.', 'It will not move to the brief step until approved.')}</b></p>
      {!editing ? (
        <dl className="grid sm:grid-cols-3 gap-2">
          {fields.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-slate-50 px-3 py-2">
              <dt className="text-[10px] text-slate-500">{k}</dt>
              <dd className="text-xs font-semibold text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2 text-xs">
          <label className="sm:col-span-2">{tt('Tên campaign', 'Campaign name')}<input className={`${input} w-full mt-1`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="sm:col-span-2">{tt('Mục tiêu', 'Goal')}<input className={`${input} w-full mt-1`} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} /></label>
          <label>{tt('Bắt đầu', 'Start')}<input type="date" className={`${input} w-full mt-1`} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
          <label>{tt('Kết thúc', 'End')}<input type="date" className={`${input} w-full mt-1`} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></label>
          <label>{tt('Số KOC cần đồng ý', 'Creators needed to agree')}<input type="number" min={1} className={`${input} w-full mt-1`} value={form.targetConfirmed} onChange={(e) => setForm({ ...form, targetConfirmed: e.target.value })} /></label>
          <p className="self-end text-[11px] text-slate-500 pb-2">{tt('Số cần liên hệ tự tính lại theo drop', 'The number to contact is recalculated using a drop of')} {pct(c.dropRate.min)}–{pct(c.dropRate.max)}.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!editing ? (
          <>
            {isApprover && <button className={primary} disabled={!!busy} onClick={() => run('approve', () => post(`${U}/approve`), tt('Đã duyệt đề xuất', 'Suggestion approved'))}><Check className="w-3.5 h-3.5" /> {tt('Duyệt', 'Approve')}</button>}
            {canWrite && <button className={secondary} disabled={!!busy} onClick={() => setEditing(true)}>{tt('Chỉnh sửa', 'Edit')}</button>}
            {!isApprover && <p className="text-xs text-slate-400 self-center">{tt('Chờ approver duyệt.', 'Waiting for an approver.')}</p>}
          </>
        ) : (
          <>
            <button className={primary} disabled={!!busy || !formOk} onClick={save}><Check className="w-3.5 h-3.5" /> {tt('Lưu', 'Save')}</button>
            <button className={secondary} disabled={!!busy} onClick={() => setEditing(false)}>{tt('Hủy', 'Cancel')}</button>
          </>
        )}
      </div>
    </div>
  );
};
