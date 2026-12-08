import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Check, ChevronRight, Loader2, Pencil, RefreshCw, Search, ThumbsDown, X } from 'lucide-react';
import type { BriefQuestion } from '../services/campaignAgent/brief';
import { queryCandidates, type CandidateSortKey } from '../services/campaignAgent/review';
import type { CampaignSuggestion } from '../services/campaignAgent/suggest';
import type { DropStats } from '../services/campaignAgent/dropMath';
import type { BookingAttempt, Campaign, CampaignBrief, Candidate, CampaignStatus, Channel, ResearchRound } from '../services/campaignAgent/types';

interface CampaignView {
  campaign: Campaign;
  brief: CampaignBrief | null;
  rounds: ResearchRound[];
  candidates: Candidate[];
  attempts: Array<Omit<BookingAttempt, 'message'>>;
  dropStats: DropStats;
  running: boolean;
  lastTick: { at: string; report?: Record<string, unknown>; error?: string } | null;
  config: { maxResearchRounds: number; trialSize: number; channelPriority: Channel[] };
}

interface Props {
  onShowToast: (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const API = '/api/campaign-agent';
const STEPS: Array<{ key: CampaignStatus; label: string }> = [
  { key: 'SUGGESTED', label: 'Đề xuất' },
  { key: 'BRIEFING', label: 'Brief' },
  { key: 'RESEARCHING', label: 'Research' },
  { key: 'LIST_REVIEW', label: 'Duyệt danh sách' },
  { key: 'BOOKING', label: 'Booking' },
  { key: 'DONE', label: 'Xong' }
];
const ORDER: CampaignStatus[] = ['SUGGESTED', 'APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW', 'BOOKING', 'DONE'];

const fmtMoney = (n: number | null) =>
  n == null ? '—' : n >= 1e9 ? `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr` : n.toLocaleString('vi-VN');
const fmtNum = (n: number | null) => (n == null ? '—' : n.toLocaleString('vi-VN'));
const pct = (n: number) => `${Math.round(n * 100)}%`;

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.message || `Lỗi HTTP ${res.status}`), { errors: body.errors });
  return body as T;
}

const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const primary = `${btn} bg-rose-600 text-white hover:bg-rose-700`;
const secondary = `${btn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`;

export const CampaignAgentPage: React.FC<Props> = ({ onShowToast }) => {
  const [suggestions, setSuggestions] = useState<CampaignSuggestion[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<CampaignView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // App tạo lại showToast mỗi lần render; giữ trong ref để effect không chạy lại liên tục.
  const toast = useRef(onShowToast);
  toast.current = onShowToast;

  const loadLists = useCallback(async () => {
    const [s, c] = await Promise.all([call<CampaignSuggestion[]>(`${API}/suggestions`), call<Campaign[]>(`${API}/campaigns`)]);
    setSuggestions(s);
    setCampaigns(c);
  }, []);

  const loadView = useCallback(async (id: string) => setView(await call<CampaignView>(`${API}/campaigns/${id}`)), []);

  useEffect(() => { loadLists().catch((e) => toast.current('Không tải được dữ liệu agent', e.message, 'error')); }, [loadLists]);
  useEffect(() => { if (selectedId) loadView(selectedId).catch(() => setView(null)); else setView(null); }, [selectedId, loadView]);

  const run = async (label: string, fn: () => Promise<CampaignView | void>) => {
    setBusy(label);
    try {
      const v = await fn();
      if (v) { setView(v); setSelectedId(v.campaign.id); }
      await loadLists();
    } catch (e: any) {
      toast.current('Agent báo lỗi', e.message, 'error');
      if (selectedId) await loadView(selectedId).catch(() => undefined);
      throw e;
    } finally {
      setBusy(null);
    }
  };

  const createFrom = (s: CampaignSuggestion) =>
    run('create', () => call<CampaignView>(`${API}/campaigns`, { method: 'POST', body: JSON.stringify({ eventKey: s.eventKey }) })).catch(() => undefined);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-rose-500 text-white flex items-center justify-center shrink-0">
          <Bot className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Campaign Agent</h1>
          <p className="text-xs text-slate-500">Agent đề xuất campaign, hỏi brief, research Kalodata; bạn duyệt ở từng checkpoint.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
        <aside className="space-y-4">
          <section className="bg-white rounded-2xl border border-slate-200 p-3">
            <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Agent đề xuất</h2>
            {suggestions.length === 0 && <p className="text-xs text-slate-400">Không có mốc nào trong 45 ngày tới.</p>}
            <div className="space-y-2">
              {suggestions.map((s) => (
                <div key={s.eventKey} className="rounded-xl border border-violet-100 bg-violet-50/50 p-2.5">
                  <div className="text-xs font-semibold text-slate-900">{s.name}</div>
                  <div className="text-[11px] text-slate-500">Liên hệ {s.plannedContactCount} → {s.expectedConfirmed.min}–{s.expectedConfirmed.max} confirmed</div>
                  <button className={`${secondary} mt-2 w-full justify-center`} disabled={!!busy} onClick={() => createFrom(s)}>
                    Xem đề xuất <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="bg-white rounded-2xl border border-slate-200 p-3">
            <h2 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Campaign</h2>
            {campaigns.length === 0 && <p className="text-xs text-slate-400">Chưa có campaign.</p>}
            <div className="space-y-1">
              {campaigns.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs ${selectedId === c.id ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-100' : 'hover:bg-slate-50 text-slate-700'}`}
                >
                  <div className="font-semibold truncate">{c.name}</div>
                  <div className="text-[10px] text-slate-400">{STEPS.find((s) => s.key === c.status)?.label ?? c.status}</div>
                </button>
              ))}
            </div>
          </section>
        </aside>

        <main className="min-w-0">
          {!view ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Chọn một đề xuất hoặc campaign để bắt đầu.
            </div>
          ) : (
            <CampaignPanel view={view} busy={busy} run={run} />
          )}
        </main>
      </div>
    </div>
  );
};

const Stepper: React.FC<{ status: CampaignStatus }> = ({ status }) => {
  const idx = ORDER.indexOf(status);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {STEPS.map((s, i) => {
        const done = ORDER.indexOf(s.key) < idx;
        const active = s.key === status || (status === 'APPROVED' && s.key === 'SUGGESTED');
        return (
          <React.Fragment key={s.key}>
            {i > 0 && <span className="w-3 h-px bg-slate-300" />}
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${active ? 'bg-rose-600 text-white' : done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
              {s.label}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

type RunFn = (label: string, fn: () => Promise<CampaignView | void>) => Promise<void>;

const CampaignPanel: React.FC<{ view: CampaignView; busy: string | null; run: RunFn }> = ({ view, busy, run }) => {
  const { campaign } = view;
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">{campaign.name}</h2>
            <p className="text-xs text-slate-500">{campaign.goal} · {campaign.period.start} → {campaign.period.end}</p>
          </div>
          <Stepper status={campaign.status} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <Stat label="Confirmed mong muốn" value={campaign.targetConfirmed} />
          <Stat label="Cần liên hệ" value={campaign.plannedContactCount} />
          <Stat label="Drop dự kiến" value={`${pct(campaign.dropRateMin)}–${pct(campaign.dropRateMax)}`} />
          <Stat
            label="Confirmed dự kiến"
            value={`${Math.floor(campaign.plannedContactCount * (1 - campaign.dropRateMax) + 1e-9)}–${Math.floor(campaign.plannedContactCount * (1 - campaign.dropRateMin) + 1e-9)}`}
          />
        </div>
      </div>

      {campaign.status === 'SUGGESTED' && <SuggestionStep view={view} busy={busy} run={run} />}
      {campaign.status === 'BRIEFING' && <BriefStep view={view} busy={busy} run={run} />}
      {campaign.status === 'RESEARCHING' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800 space-y-2">
          <p>Vòng research chưa hoàn tất (thường do Kalodata lỗi). Dữ liệu đã lưu, có thể chạy lại.</p>
          <button className={primary} disabled={!!busy} onClick={() => run('research', () => call(`${API}/campaigns/${campaign.id}/research`, { method: 'POST' })).catch(() => undefined)}>
            {busy === 'research' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Chạy lại research
          </button>
        </div>
      )}
      {campaign.status === 'LIST_REVIEW' && <ReviewStep view={view} busy={busy} run={run} />}
      {(campaign.status === 'BOOKING' || campaign.status === 'DONE') && <BookingStep view={view} busy={busy} run={run} />}

      <details className="bg-white rounded-2xl border border-slate-200 p-4 text-xs">
        <summary className="font-semibold text-slate-700 cursor-pointer">Nhật ký ({campaign.history.length})</summary>
        <ol className="mt-2 space-y-1 text-slate-500">
          {campaign.history.map((h, i) => (
            <li key={i}><span className="font-mono">{h.at.slice(0, 16).replace('T', ' ')}</span> · {h.from ?? '—'} → <strong>{h.to}</strong>{h.note ? ` · ${h.note}` : ''}</li>
          ))}
        </ol>
      </details>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
    <div className="text-[10px] text-slate-400">{label}</div>
    <div className="text-sm font-bold text-slate-900">{value}</div>
  </div>
);

const SuggestionStep: React.FC<{ view: CampaignView; busy: string | null; run: RunFn }> = ({ view, busy, run }) => {
  const c = view.campaign;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: c.name, goal: c.goal, targetConfirmed: String(c.targetConfirmed), dropRateMin: String(Math.round(c.dropRateMin * 100)), dropRateMax: String(Math.round(c.dropRateMax * 100)) });
  const save = () =>
    run('edit', () => call<CampaignView>(`${API}/campaigns/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: form.name, goal: form.goal, targetConfirmed: Number(form.targetConfirmed), dropRateMin: Number(form.dropRateMin) / 100, dropRateMax: Number(form.dropRateMax) / 100 })
    })).then(() => setEditing(false)).catch(() => undefined);
  const field = (k: keyof typeof form, label: string, type = 'text') => (
    <label className="text-xs text-slate-600 space-y-1">
      <span>{label}</span>
      <input type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
    </label>
  );
  return (
    <div className="bg-white rounded-2xl border border-violet-200 p-4 space-y-3">
      <p className="text-xs text-slate-600"><strong>Checkpoint 1.</strong> Duyệt đề xuất để agent bắt đầu hỏi brief. Chưa duyệt thì agent không làm bước nào tiếp.</p>
      {editing && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {field('name', 'Tên campaign')}
          {field('goal', 'Mục tiêu')}
          {field('targetConfirmed', 'Số confirmed mong muốn', 'number')}
          <div className="grid grid-cols-2 gap-2">{field('dropRateMin', 'Drop min (%)', 'number')}{field('dropRateMax', 'Drop max (%)', 'number')}</div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {editing ? (
          <>
            <button className={primary} disabled={!!busy} onClick={save}><Check className="w-3.5 h-3.5" /> Lưu</button>
            <button className={secondary} onClick={() => setEditing(false)}><X className="w-3.5 h-3.5" /> Hủy</button>
          </>
        ) : (
          <>
            <button className={primary} disabled={!!busy} onClick={() => run('approve', () => call(`${API}/campaigns/${c.id}/approve`, { method: 'POST' })).catch(() => undefined)}>
              <Check className="w-3.5 h-3.5" /> Duyệt
            </button>
            <button className={secondary} onClick={() => setEditing(true)}><Pencil className="w-3.5 h-3.5" /> Chỉnh sửa</button>
          </>
        )}
      </div>
    </div>
  );
};

const BriefStep: React.FC<{ view: CampaignView; busy: string | null; run: RunFn }> = ({ view, busy, run }) => {
  const id = view.campaign.id;
  const [questions, setQuestions] = useState<BriefQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { call<BriefQuestion[]>(`${API}/campaigns/${id}/brief-questions`).then(setQuestions).catch(() => setQuestions([])); }, [id]);
  const submit = async () => {
    setErrors({});
    try {
      await run('brief', () => call(`${API}/campaigns/${id}/brief`, { method: 'POST', body: JSON.stringify({ answers }) }));
    } catch (e: any) {
      if (e.errors) setErrors(e.errors);
    }
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
      <p className="text-xs text-slate-600">Agent cần brief để lọc KOL/KOC. Câu có dấu * là bắt buộc; câu còn lại agent hỏi thêm theo loại campaign.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {questions.map((q) => (
          <label key={q.id} className="text-xs text-slate-700 space-y-1">
            <span className="font-medium">{q.label}{q.required ? ' *' : ''}</span>
            <input
              value={answers[q.id] ?? ''}
              placeholder={q.placeholder}
              onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
              className={`w-full rounded-lg border px-2.5 py-1.5 text-xs ${errors[q.id] ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}`}
            />
            {errors[q.id] && <span className="text-[11px] text-rose-600">{errors[q.id]}</span>}
          </label>
        ))}
      </div>
      <button className={primary} disabled={!!busy || !questions.length} onClick={submit}>
        {busy === 'brief' ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang research trên Kalodata…</> : <><Search className="w-3.5 h-3.5" /> Lưu brief và research</>}
      </button>
    </div>
  );
};

const ReviewStep: React.FC<{ view: CampaignView; busy: string | null; run: RunFn }> = ({ view, busy, run }) => {
  const id = view.campaign.id;
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<CandidateSortKey>('score');
  const [feedback, setFeedback] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const rows = useMemo(() => queryCandidates(view.candidates, { search, sortBy, dir: sortBy === 'displayName' ? 'asc' : 'desc' }), [view.candidates, search, sortBy]);
  const approvedCount = view.candidates.filter((c) => c.approved).length;
  const roundNo = view.rounds.length;
  const canResearch = roundNo < view.config.maxResearchRounds;
  const shortfall = view.campaign.plannedContactCount - view.candidates.length;

  const toggle = (ids: string[], approved: boolean) =>
    run('toggle', () => call(`${API}/campaigns/${id}/candidates/approval`, { method: 'POST', body: JSON.stringify({ ids, approved }) })).catch(() => undefined);

  return (
    <div className="bg-white rounded-2xl border border-violet-200 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-slate-600">
          <strong>Checkpoint 2.</strong> Vòng {roundNo}/{view.config.maxResearchRounds} · {view.candidates.length} người
          {shortfall > 0 && <span className="text-amber-700"> · thiếu {shortfall} so với số cần liên hệ</span>}
        </p>
        <div className="flex gap-2">
          <button className={secondary} disabled={!!busy || !canResearch} title={canResearch ? '' : 'Đã đạt số vòng research tối đa'} onClick={() => setRejecting(!rejecting)}>
            <ThumbsDown className="w-3.5 h-3.5" /> Chưa đạt
          </button>
          <button className={primary} disabled={!!busy || approvedCount === 0} onClick={() => run('approve-list', () => call(`${API}/campaigns/${id}/approve-list`, { method: 'POST' })).catch(() => undefined)}>
            <Check className="w-3.5 h-3.5" /> Duyệt {approvedCount} người
          </button>
        </div>
      </div>

      {rejecting && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={2}
            placeholder="Lý do / tiêu chí cần đổi, vd: GMV ≥ 200tr, follower ≥ 50k, tuổi 20-28, ngành: Vali kéo"
            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          />
          <button
            className={primary}
            disabled={!!busy || !feedback.trim()}
            onClick={() => run('reject', () => call(`${API}/campaigns/${id}/reject-list`, { method: 'POST', body: JSON.stringify({ feedback }) })).then(() => { setRejecting(false); setFeedback(''); }).catch(() => undefined)}
          >
            {busy === 'reject' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Research lại
          </button>
          <p className="text-[11px] text-slate-400">Những người bạn đã bỏ chọn sẽ không xuất hiện lại ở vòng sau.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên / ID" className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-slate-200 text-xs" />
        </div>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as CandidateSortKey)} className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs">
          <option value="score">Độ phù hợp</option>
          <option value="gmv">GMV</option>
          <option value="followers">Follower</option>
          <option value="conversionRate">Tỷ lệ chuyển đổi</option>
          <option value="displayName">Tên A–Z</option>
        </select>
        <button className={secondary} disabled={!!busy} onClick={() => toggle(rows.map((r) => r.id), true)}>Chọn tất cả</button>
        <button className={secondary} disabled={!!busy} onClick={() => toggle(rows.map((r) => r.id), false)}>Bỏ chọn tất cả</button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-xs text-left">
          <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
            <tr><th className="p-2 w-8" /><th className="p-2">KOL/KOC</th><th className="p-2 text-right">Điểm</th><th className="p-2 text-right">GMV</th><th className="p-2 text-right">Follower</th><th className="p-2 text-right">Chuyển đổi</th><th className="p-2">Liên hệ</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((c) => (
              <tr key={c.id} className={c.approved ? '' : 'opacity-50'}>
                <td className="p-2"><input type="checkbox" checked={c.approved} disabled={!!busy} onChange={(e) => toggle([c.id], e.target.checked)} /></td>
                <td className="p-2">
                  <div className="font-semibold text-slate-900">{c.displayName}</div>
                  {c.contact.tiktokUrl && <a href={c.contact.tiktokUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-indigo-600 hover:underline">TikTok</a>}
                </td>
                <td className="p-2 text-right font-bold">{c.score}</td>
                <td className="p-2 text-right">{fmtMoney(c.metrics.gmv)}</td>
                <td className="p-2 text-right">{fmtNum(c.metrics.followers)}</td>
                <td className="p-2 text-right">{c.metrics.conversionRate == null ? '—' : `${c.metrics.conversionRate}%`}</td>
                <td className="p-2 text-[10px] text-slate-500">{[c.contact.zalo && 'Zalo', c.contact.email && 'Email', c.contact.tiktokUrl && 'TikTok'].filter(Boolean).join(' · ') || '—'}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="p-6 text-center text-slate-400">Không có ai khớp bộ lọc.</td></tr>}
          </tbody>
        </table>
      </div>

      {view.rounds.length > 1 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-slate-600 font-semibold">Lịch sử research ({view.rounds.length} vòng)</summary>
          <ul className="mt-1 space-y-1 text-slate-500">
            {view.rounds.map((r) => (
              <li key={r.id}>Vòng {r.roundNo}: GMV ≥ {fmtMoney(r.filters.gmvMin)}{r.filters.followersMin ? `, follower ≥ ${fmtNum(r.filters.followersMin)}` : ''}{r.feedback ? ` · "${r.feedback}"` : ''}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};

interface ChannelInfo {
  sessionKeyConfigured: boolean;
  zalo: { hasSession: boolean };
  tiktok: { hasSession: boolean };
  gmail: { ok: boolean; message?: string };
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ gửi', contacted: 'Đã liên hệ', replied: 'Đã trả lời', confirmed: 'Confirmed',
  no_response: 'Drop · không phản hồi', over_budget: 'Drop · vượt ngân sách', declined: 'Từ chối'
};
const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-600', contacted: 'bg-blue-50 text-blue-700', replied: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-emerald-100 text-emerald-700', no_response: 'bg-rose-50 text-rose-700', over_budget: 'bg-rose-50 text-rose-700', declined: 'bg-slate-200 text-slate-600'
};

const BookingStep: React.FC<{ view: CampaignView; busy: string | null; run: RunFn }> = ({ view, busy, run }) => {
  const { campaign } = view;
  const id = campaign.id;
  const booking = campaign.booking;
  const [channels, setChannels] = useState<ChannelInfo | null>(null);
  const [loggingIn, setLoggingIn] = useState<'zalo' | 'tiktok' | null>(null);
  const refreshChannels = useCallback(() => call<ChannelInfo>(`${API}/channels`).then(setChannels).catch(() => setChannels(null)), []);
  useEffect(() => { refreshChannels(); }, [refreshChannels]);

  // Lượt gửi chạy nền trên server: tự cập nhật khi đang chạy.
  useEffect(() => {
    if (!view.running) return;
    const t = setInterval(() => { run('poll', () => call(`${API}/campaigns/${id}`)).catch(() => undefined); }, 5000);
    return () => clearInterval(t);
  }, [view.running, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const approved = view.candidates.filter((c) => c.approved);
  const invited = approved.filter((c) => c.status !== 'pending').length;
  const mode = booking?.mode ?? 'trial';
  const isDone = campaign.status === 'DONE';
  const post = (path: string, body?: unknown) => () => call<CampaignView>(`${API}/campaigns/${id}${path}`, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
  const loginAction = async (ch: 'zalo' | 'tiktok', step: 'start' | 'finish' | 'cancel') => {
    try {
      const res = await call<{ ok?: boolean; message?: string }>(`${API}/channels/${ch}/login/${step}`, { method: 'POST' });
      if (step === 'start') setLoggingIn(ch);
      else {
        if (step === 'finish' && res.ok === false) throw new Error(res.message || 'Chưa nhận ra trạng thái đăng nhập.');
        setLoggingIn(null);
      }
      refreshChannels();
    } catch (e: any) {
      run('login', async () => { throw e; }).catch(() => undefined);
    }
  };

  const chip = (ch: Channel) => {
    const blockedInfo = booking?.channelBlocks?.[ch];
    const ready = ch === 'gmail' ? channels?.gmail.ok : ch === 'zalo' ? channels?.zalo.hasSession : channels?.tiktok.hasSession;
    return (
      <div key={ch} className="rounded-xl border border-slate-200 p-2.5 text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold capitalize">{ch}</span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${blockedInfo ? 'bg-rose-100 text-rose-700' : ready ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            {blockedInfo ? 'Đang dừng' : ready ? 'Sẵn sàng' : 'Chưa kết nối'}
          </span>
        </div>
        {blockedInfo && <p className="text-[11px] text-rose-700">{blockedInfo.reason}</p>}
        <div className="flex flex-wrap gap-1.5">
          {ch !== 'gmail' && loggingIn !== ch && (
            <button className={secondary} disabled={!channels?.sessionKeyConfigured} onClick={() => loginAction(ch, 'start')}>Đăng nhập</button>
          )}
          {ch !== 'gmail' && loggingIn === ch && (
            <>
              <button className={primary} onClick={() => loginAction(ch, 'finish')}>Đã đăng nhập xong</button>
              <button className={secondary} onClick={() => loginAction(ch, 'cancel')}>Hủy</button>
            </>
          )}
          {ch === 'gmail' && !ready && <a className={secondary} href="/api/auth/google">Kết nối Gmail</a>}
          {blockedInfo && !isDone && <button className={secondary} disabled={!!busy} onClick={() => run('clear', post(`/booking/channels/${ch}/clear`)).catch(() => undefined)}>Mở lại kênh</button>}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="text-slate-600">
            {isDone ? <strong>Campaign đã kết thúc.</strong> : mode === 'trial'
              ? <><strong>Chạy thử:</strong> gửi tối đa {view.config.trialSize} người đầu ({Math.min(invited, view.config.trialSize)}/{view.config.trialSize} đã liên hệ).</>
              : <><strong>Chạy cả danh sách</strong> · {invited}/{approved.length} đã liên hệ.</>}
            {view.running && <span className="ml-2 inline-flex items-center gap-1 text-blue-700"><Loader2 className="w-3 h-3 animate-spin" /> Đang gửi…</span>}
          </p>
          {!isDone && (
            <div className="flex flex-wrap gap-2">
              {mode === 'trial' && invited > 0 && (
                <button className={secondary} disabled={!!busy || view.running} onClick={() => { if (window.confirm(`Cho agent gửi lời mời cho toàn bộ ${approved.length} người đã duyệt?`)) run('full', post('/booking/full-run')).catch(() => undefined); }}>
                  Chạy cả danh sách
                </button>
              )}
              <label className="inline-flex items-center gap-1.5 text-slate-600">
                <input type="checkbox" checked={Boolean(booking?.autoRun)} disabled={!!busy} onChange={(e) => run('auto', post('/booking/auto', { enabled: e.target.checked })).catch(() => undefined)} />
                Tự chạy định kỳ
              </label>
              <button className={primary} disabled={!!busy || view.running} onClick={() => run('tick', post('/booking/tick')).catch(() => undefined)}>
                <RefreshCw className="w-3.5 h-3.5" /> Chạy lượt gửi
              </button>
            </div>
          )}
        </div>
        {!channels?.sessionKeyConfigured && channels && (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
            Chưa cấu hình CAMPAIGN_AGENT_SESSION_KEY trên server nên chưa lưu được phiên Zalo/TikTok.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">{view.config.channelPriority.map(chip)}</div>
        {view.lastTick?.error && <p className="text-[11px] text-rose-700">Lượt gần nhất lỗi: {view.lastTick.error}</p>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <Stat label="Confirmed" value={view.dropStats.confirmed} />
        <Stat label="Drop · không phản hồi" value={view.dropStats.byReason.no_response} />
        <Stat label="Drop · vượt ngân sách" value={view.dropStats.byReason.over_budget} />
        <Stat label="Từ chối" value={view.dropStats.byReason.declined} />
        <Stat label="Drop thực tế" value={view.dropStats.dropRate == null ? '—' : pct(view.dropStats.dropRate)} />
      </div>

      {!!booking?.alerts?.length && (
        <details open className="bg-white rounded-2xl border border-amber-200 p-4 text-xs">
          <summary className="font-semibold text-amber-800 cursor-pointer">Cảnh báo ({booking.alerts.length})</summary>
          <ul className="mt-2 space-y-1">
            {[...booking.alerts].reverse().slice(0, 20).map((a, i) => (
              <li key={i} className={a.level === 'error' ? 'text-rose-700' : 'text-slate-600'}><span className="font-mono">{a.at.slice(5, 16).replace('T', ' ')}</span> · {a.message}</li>
            ))}
          </ul>
        </details>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-xs text-left">
          <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
            <tr><th className="p-2">KOL/KOC</th><th className="p-2">Trạng thái</th><th className="p-2">Kênh</th><th className="p-2 text-right">Follow-up</th><th className="p-2 text-right">Báo giá</th><th className="p-2">Phản hồi</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[...approved].sort((a, b) => b.score - a.score).map((c) => (
              <tr key={c.id}>
                <td className="p-2 font-semibold text-slate-900">{c.displayName}</td>
                <td className="p-2"><span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_COLOR[c.status]}`}>{STATUS_LABEL[c.status]}</span></td>
                <td className="p-2 capitalize">{c.contactChannel ?? '—'}</td>
                <td className="p-2 text-right">{c.followUpCount}</td>
                <td className="p-2 text-right">{fmtMoney(c.quotedPrice)}</td>
                <td className="p-2 max-w-[260px]">
                  {c.needsHuman && <span className="mr-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">Cần xử lý</span>}
                  <span className="text-slate-500 line-clamp-2">{c.lastReply ?? ''}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
