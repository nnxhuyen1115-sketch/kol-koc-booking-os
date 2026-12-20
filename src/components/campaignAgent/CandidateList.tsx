import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Loader2, Search, ThumbsDown } from 'lucide-react';
import type { CampaignStatus, ResearchRound } from '../../framework/core/campaign/model';
import type { Candidate } from '../../framework/core/schema';
import { filterCandidates, shortReason, withoutContact } from '../../services/candidateList';
import { lazyMap, tt } from '../../i18n';

/**
 * Danh sách KOL/KOC gọn: 5 cột (Chọn, Tên, Followers, GMV, Phù hợp). Chi tiết mở ra khi bấm vào dòng.
 * Duyệt danh sách = Checkpoint 2; chưa duyệt thì agent chưa nhắn ai.
 */

type Run = <R>(label: string, fn: () => Promise<R>, ok?: string) => Promise<R | undefined>;
const SOURCE_VI: Record<string, string> = lazyMap(() => ({ 'internal-list': tt('Danh sách công ty', 'Company list'), kalodata: 'Kalodata', mock: tt('Dữ liệu mẫu', 'Sample data') }));
const CHANNEL_VI: Record<string, string> = { zalo: 'Zalo', gmail: 'Gmail', tiktok: 'TikTok' };
const num = (n: number | null | undefined) => (n == null ? '—' : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}${tt('tr', 'M')}` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(n));
const pct = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n * 100)}%`);
const btn = 'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed';

export const CandidateList: React.FC<{
  U: string;
  status: CampaignStatus;
  isApprover: boolean;
  canWrite: boolean;
  busy: string | null;
  run: Run;
  get: <T>(url: string) => Promise<T>;
  post: <T>(url: string, body?: unknown) => Promise<T>;
}> = ({ U, status, isApprover, canWrite, busy, run, get, post }) => {
  const [rows, setRows] = useState<Candidate[] | null>(null);
  const [rounds, setRounds] = useState<ResearchRound[]>([]);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ by: string; dir: 'asc' | 'desc' }>({ by: 'score', dir: 'desc' });
  const [minGmv, setMinGmv] = useState('');
  const [onlyPicked, setOnlyPicked] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      const q = new URLSearchParams({ search, sortBy: sort.by, dir: sort.dir });
      const [r, rs] = await Promise.all([get<Candidate[]>(`${U}/candidates?${q}`), get<ResearchRound[]>(`${U}/rounds`)]);
      setRows(r);
      setRounds(rs);
      setError(false);
    } catch {
      setError(true);
    }
  }, [U, search, sort, get]);
  useEffect(() => { load(); }, [load]);
  const act = async <R,>(label: string, fn: () => Promise<R>, ok?: string) => { const r = await run(label, fn, ok); await load(); return r; };

  if (error) return (
    <div role="alert" className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
      <p>{tt('Chưa tải được danh sách KOL/KOC.', 'Could not load the creator list.')}</p>
      <button className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700" onClick={load}>{tt('Thử lại', 'Try again')}</button>
    </div>
  );
  if (!rows) return <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-8"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>;

  if (status === 'RESEARCHING') return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-center">
      <p className="text-sm text-slate-700">{tt('Agent đang tìm KOL/KOC theo brief. Xong sẽ hiện danh sách để bạn chọn.', 'The agent is finding creators that match the brief. The list will appear here when it is done.')}</p>
      {canWrite && <button className={`${btn} bg-rose-600 text-white hover:bg-rose-700`} disabled={!!busy} onClick={() => act('research', () => post(`${U}/research`), tt('Research xong', 'Research done'))}>{busy === 'research' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {tt('Tìm tiếp', 'Search more')}</button>}
    </section>
  );

  const shown = filterCandidates(rows, { onlyPicked, minGmv });
  const picked = rows.filter((r) => r.approved);
  const noContact = withoutContact(rows);
  const setMany = (ids: string[], approved: boolean) => ids.length && act('pick', () => post(`${U}/candidates/approval`, { ids, approved }));
  const allShownPicked = shown.length > 0 && shown.every((r) => r.approved);
  const Th: React.FC<{ k: string; right?: boolean; children: React.ReactNode }> = ({ k, right, children }) => (
    <th className={`px-2 py-2 font-semibold ${right ? 'text-right' : 'text-left'}`}>
      <button className={`hover:text-slate-800 ${sort.by === k ? 'text-slate-800' : ''}`} onClick={() => setSort((c) => ({ by: k, dir: c.by === k && c.dir === 'desc' ? 'asc' : 'desc' }))}>
        {children}{sort.by === k ? (sort.dir === 'desc' ? ' ↓' : ' ↑') : ''}
      </button>
    </th>
  );

  if (rows.length === 0) return (
    <section className="space-y-3 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <p className="text-sm text-slate-700">{tt('Chưa tìm thấy KOL/KOC nào phù hợp.', 'No matching creators found.')}</p>
      <p className="text-xs text-slate-500">{tt('Thêm danh sách KOC của công ty (Nâng cao → Nguồn research & danh sách KOC) hoặc nới tiêu chí brief (GMV thấp hơn, ngành hàng rộng hơn), rồi tìm lại.', 'Add your company creator list (Advanced → Research sources & creator list) or relax the brief (lower GMV, broader category), then search again.')}</p>
      {isApprover && <button className={`${btn} bg-rose-600 text-white hover:bg-rose-700`} disabled={!!busy} onClick={() => act('reject', () => post(`${U}/reject-list`, { feedback: tt('Đã cập nhật danh sách KOC, tìm lại', 'Creator list updated, search again') }), tt('Đã tìm lại', 'Searched again'))}>{busy === 'reject' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {tt('Tìm lại', 'Search again')}</button>}
    </section>
  );

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-base font-bold text-slate-900">{tt('Chọn KOL/KOC', 'Choose creators')} <span className="text-sm font-normal text-slate-400">· {tt('đã chọn', 'selected')} {picked.length}/{rows.length}</span></h2>
        <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:w-56" placeholder={tt('Tìm theo tên, handle…', 'Search by name or handle…')} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer font-semibold">{tt('Lọc nâng cao', 'Advanced filters')}</summary>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <input className="w-36 rounded-xl border border-slate-200 px-3 py-1.5 text-sm" placeholder={tt('GMV từ (vd 50tr)', 'Min GMV (e.g. 50M)')} value={minGmv} onChange={(e) => setMinGmv(e.target.value)} />
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={onlyPicked} onChange={(e) => setOnlyPicked(e.target.checked)} /> {tt('Chỉ người đã chọn', 'Selected only')}</label>
          <span>{tt('Đang hiện', 'Showing')} {shown.length}/{rows.length}</span>
        </div>
      </details>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
            <tr>
              <th className="w-8 px-2 py-2"><input type="checkbox" aria-label={tt('Chọn tất cả đang hiện', 'Select all shown')} checked={allShownPicked} disabled={!canWrite || !!busy} onChange={() => setMany(shown.filter((r) => r.approved === allShownPicked).map((r) => r.id), !allShownPicked)} /></th>
              <Th k="displayName">KOL/KOC</Th><Th k="followers" right>Followers</Th><Th k="gmv" right>GMV</Th><Th k="score">{tt('Phù hợp', 'Match')}</Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const isOpen = open === r.id;
              return (
                <React.Fragment key={r.id}>
                  <tr className={`border-b border-slate-50 ${r.approved ? 'bg-rose-50/40' : ''}`}>
                    <td className="px-2 py-2.5"><input type="checkbox" aria-label={`${tt('Chọn', 'Select')} ${r.creator.displayName}`} checked={r.approved} disabled={!canWrite || !!busy} onChange={() => act('pick', () => post(`${U}/candidates/approval`, { ids: [r.id], approved: !r.approved }))} /></td>
                    <td className="px-2 py-2.5">
                      <button className="flex items-center gap-1 text-left" onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen}>
                        <span><span className="block font-semibold text-slate-900">{r.creator.displayName}</span><span className="block text-[11px] text-slate-400">@{r.creator.handle}</span></span>
                        <ChevronDown className={`h-3.5 w-3.5 text-slate-300 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{num(r.creator.metrics.followers)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{num(r.creator.metrics.gmv)}</td>
                    <td className="px-2 py-2.5">
                      <span className="font-bold text-slate-900">{Math.round(r.score)}</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">{shortReason(r)}</span>
                      {r.creator.contacts.length === 0 && <span className="ml-1.5 text-[11px] font-semibold text-amber-600">{tt('chưa có liên hệ', 'no contact yet')}</span>}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="border-b border-slate-50 bg-slate-50/60">
                      <td />
                      <td colSpan={4} className="px-2 py-3 text-xs text-slate-600">
                        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                          <div>{tt('Nguồn', 'Source')}: <b>{SOURCE_VI[r.creator.source] ?? r.creator.source}</b></div>
                          <div>{tt('Liên hệ', 'Contact')}: <b>{[...new Set(r.creator.contacts.map((x) => CHANNEL_VI[x.channel] ?? x.channel))].join(', ') || tt('chưa có', 'none')}</b></div>
                          <div>{tt('Tương tác', 'Engagement')}: <b>{pct(r.creator.metrics.engagementRate)}</b> · {tt('Chuyển đổi', 'Conversion')}: <b>{pct(r.creator.metrics.conversionRate)}</b></div>
                          <div>{r.reasons.join(' · ')}</div>
                          {r.creator.profileUrl && <div><a className="font-semibold text-rose-600 hover:underline" href={r.creator.profileUrl} target="_blank" rel="noreferrer">{tt('Mở kênh', 'Open profile')}</a></div>}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="py-6 text-center text-sm text-slate-400">{tt('Không có ai khớp bộ lọc.', 'Nobody matches the filters.')}</p>}
      </div>

      {noContact.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {tt(`${noContact.length} người đã chọn chưa có cách liên hệ nên agent sẽ không nhắn được.`, `${noContact.length} selected creator(s) have no contact method, so the agent cannot message them.`)}</p>
      )}

      <div className="space-y-3 border-t border-slate-100 pt-3">
        {isApprover ? (
          <>
            <div className="flex flex-wrap gap-2">
              <button className={`${btn} bg-rose-600 text-white hover:bg-rose-700`} disabled={!!busy || picked.length === 0} onClick={() => act('approve-list', () => post(`${U}/approve-list`), tt(`Đã duyệt ${picked.length} người`, `Approved ${picked.length} creators`))}><Check className="h-4 w-4" /> {tt('Duyệt danh sách', 'Approve list')} ({picked.length})</button>
              <button className={`${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`} disabled={!!busy} onClick={() => setRejecting(!rejecting)}><ThumbsDown className="h-4 w-4" /> {tt('Chưa đạt, research lại', 'Not good enough, search again')}</button>
            </div>
            {rejecting && (
              <div className="flex flex-wrap gap-2">
                <input autoFocus className="min-w-[200px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm" placeholder={tt('Vì sao chưa đạt? (vd: cần GMV cao hơn)', 'Why is it not good enough? (e.g. needs higher GMV)')} value={reason} onChange={(e) => setReason(e.target.value)} />
                <button className={`${btn} bg-slate-900 text-white hover:bg-slate-800`} disabled={!!busy || !reason.trim()} onClick={() => act('reject', () => post(`${U}/reject-list`, { feedback: reason }), tt('Đã research lại theo góp ý', 'Searched again using your feedback')).then(() => { setReason(''); setRejecting(false); })}>{tt('Gửi và tìm lại', 'Send and search again')}</button>
              </div>
            )}
            <p className="text-xs text-slate-400">{tt('Chưa duyệt thì agent chưa nhắn ai.', 'The agent will not message anyone until you approve.')}</p>
          </>
        ) : <p className="text-xs text-slate-400">{tt('Chỉ người duyệt mới duyệt được danh sách. Chưa duyệt thì agent chưa nhắn ai.', 'Only an approver can approve the list. The agent will not message anyone until it is approved.')}</p>}
        {rounds.length > 0 && (
          <details className="text-[11px] text-slate-400">
            <summary className="cursor-pointer">{tt('Lịch sử tìm kiếm', 'Search history')} ({rounds.length} {tt('vòng', 'rounds')})</summary>
            <ul className="mt-1 space-y-0.5">
              {rounds.map((r) => <li key={r.id}>{tt('Vòng', 'Round')} {r.roundNo} · {r.providers.map((x) => SOURCE_VI[x] ?? x).join(', ')} · {r.status === 'done' ? tt(`${r.resultCount} người`, `${r.resultCount} people`) : r.status === 'failed' ? tt('lỗi', 'error') : tt('đang chạy', 'running')}{r.feedback && ` · ${tt('góp ý', 'feedback')}: “${r.feedback}”`}</li>)}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
};
