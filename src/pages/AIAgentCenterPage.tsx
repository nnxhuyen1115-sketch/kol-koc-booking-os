import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, Bot, CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Download, Flame, Search, ShieldCheck, Sparkles, Truck, Video } from 'lucide-react';
import type { BookingRecord, Company, Creator, NavigationRoute } from '../types';
import { STAGES, runAgentChecks, todoList, type AgentStage } from '../services/agentChecks';
import { buildBookingTasks, pipelineCounts, PRIORITY_RANK, type Priority } from '../services/agentTasks';
import { buildReport, reportFileName, reportSheets, type ReportKind } from '../services/bookingReport';
import { locale, tt } from '../i18n';

interface AIAgentCenterPageProps {
  activeCompany: Company;
  creators: Creator[];
  bookings: BookingRecord[];
  onNavigate: (route: NavigationRoute) => void;
  onOpenCopilot?: (prompt?: string) => void;
}

/** Tình hình Campaign Agent (framework) của công ty đang chọn ở trang Campaign Agent; chưa đăng nhập thì null. */
interface AgentPulse {
  company: string;
  unreadReplies: number;
  alerts: number;
  waitingApproval: number;
  waitingNames: string[];
  booking: number;
}

const STAGE_ICON: Record<AgentStage, typeof Search> = { find: Search, ship: Truck, content: Video, report: BarChart3 };
const card = 'bg-white rounded-2xl border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,.04)]';
const STAGE_TINT: Record<AgentStage, string> = { find: 'bg-rose-50 text-rose-600', ship: 'bg-sky-50 text-sky-600', content: 'bg-violet-50 text-violet-600', report: 'bg-amber-50 text-amber-600' };

const useCampaignAgentPulse = () => {
  const [pulse, setPulse] = useState<AgentPulse | null | 'anon'>(null);
  useEffect(() => {
    let alive = true;
    const get = async <T,>(url: string): Promise<T> => {
      const r = await fetch(url, { credentials: 'same-origin' });
      if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status });
      return r.json() as Promise<T>;
    };
    (async () => {
      try {
        const me = await get<{ tenants: Array<{ tenantId: string; name: string }> }>('/api/fw/me');
        const saved = localStorage.getItem('fw.tenant');
        const t = me.tenants.find((x) => x.tenantId === saved) ?? me.tenants[0];
        if (!t) return alive && setPulse('anon');
        const T = `/api/fw/tenants/${encodeURIComponent(t.tenantId)}`;
        const [notes, campaigns] = await Promise.all([
          get<Array<{ kind: string; level: string }>>(`${T}/notifications`),
          get<Array<{ status: string; name?: string }>>(`${T}/campaigns`)
        ]);
        if (!alive) return;
        setPulse({
          company: t.name,
          unreadReplies: notes.filter((n) => n.kind === 'booking.reply').length,
          alerts: notes.filter((n) => n.level !== 'info').length,
          waitingApproval: campaigns.filter((c) => c.status === 'SUGGESTED' || c.status === 'LIST_REVIEW').length,
          waitingNames: campaigns.filter((c) => c.status === 'SUGGESTED' || c.status === 'LIST_REVIEW').map((c) => c.name ?? ''),
          booking: campaigns.filter((c) => c.status === 'BOOKING').length
        });
      } catch {
        if (alive) setPulse('anon');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return pulse;
};


/** Một dòng việc trên trang: hoặc việc của Campaign Agent (cần bạn quyết định), hoặc việc của một booking. */
interface Row {
  id: string;
  priority: Priority;
  stage: AgentStage;
  title: string;
  who: string;
  sub: string[];
  meta: string;
  extra: string[];
  owner: string;
  agent: string;
  actionLabel: string;
  route: NavigationRoute;
}

const PRI = {
  urgent: { label: () => tt('Gấp · làm ngay', 'Urgent · do now'), short: () => tt('Gấp', 'Urgent'), bar: 'border-l-rose-500', chip: 'bg-rose-50 text-rose-700', icon: 'bg-rose-50 text-rose-600', dot: 'bg-rose-500', btn: 'bg-rose-600 text-white hover:bg-rose-700' },
  high: { label: () => tt('Ưu tiên cao', 'High priority'), short: () => tt('Cao', 'High'), bar: 'border-l-amber-400', chip: 'bg-amber-50 text-amber-700', icon: 'bg-amber-50 text-amber-600', dot: 'bg-amber-400', btn: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50' },
  normal: { label: () => tt('Bình thường', 'Normal'), short: () => tt('Thường', 'Normal'), bar: 'border-l-transparent', chip: 'bg-slate-100 text-slate-600', icon: 'bg-slate-100 text-slate-500', dot: 'bg-slate-300', btn: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50' }
} as const;
const PRIORITIES: Priority[] = ['urgent', 'high', 'normal'];
const PAGE = 8;

type Tab = 'tasks' | 'report' | 'agents';

const Delta: React.FC<{ now: number; before: number }> = ({ now, before }) => {
  const d = now - before;
  return <span className={`text-[11px] font-semibold tabular-nums ${d > 0 ? 'text-emerald-600' : d < 0 ? 'text-rose-600' : 'text-slate-400'}`}>{d > 0 ? '▲ ' : d < 0 ? '▼ ' : '• '}{d === 0 ? tt('bằng kỳ trước', 'same as before') : Math.abs(d)}</span>;
};

export const AIAgentCenterPage: React.FC<AIAgentCenterPageProps> = ({ activeCompany, creators, bookings, onNavigate, onOpenCopilot }) => {
  const now = useMemo(() => new Date(), []);
  const checks = useMemo(() => runAgentChecks(creators, bookings, now), [creators, bookings, now]);
  const bookingTasks = useMemo(() => buildBookingTasks(bookings, now), [bookings, now]);
  const pulse = useCampaignAgentPulse();
  const live = pulse && pulse !== 'anon' ? pulse : null;
  const hasData = creators.length > 0 || bookings.length > 0;

  const [tab, setTab] = useState<Tab>('tasks');
  const [stage, setStage] = useState<AgentStage | 'all'>('all');
  const [pri, setPri] = useState<Priority | 'all'>('all');
  const [owner, setOwner] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<Priority, number>>({ urgent: PAGE, high: PAGE, normal: PAGE });
  const [kind, setKind] = useState<ReportKind>('week');
  const [shift, setShift] = useState(0);
  const [exportMsg, setExportMsg] = useState('');

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    if (live) {
      live.waitingNames.forEach((name, i) => out.push({ id: `wait:${i}`, priority: 'urgent', stage: 'find', title: tt('Duyệt danh sách creator của campaign', 'Approve the creator list for the campaign'), who: name || tt('(chưa đặt tên)', '(unnamed)'), sub: [], meta: tt('Chờ bạn duyệt', 'Waiting for you'), extra: [], owner: '', agent: 'Campaign Agent', actionLabel: tt('Duyệt', 'Approve'), route: 'campaign-agent' }));
      if (live.unreadReplies) out.push({ id: 'reply', priority: 'urgent', stage: 'find', title: tt('Đọc phản hồi mới từ KOC', 'Read new replies from creators'), who: tt(`${live.unreadReplies} phản hồi chưa xem`, `${live.unreadReplies} unseen`), sub: [], meta: tt('Chưa xem', 'Unseen'), extra: [], owner: '', agent: 'Campaign Agent', actionLabel: tt('Xem phản hồi', 'View replies'), route: 'campaign-agent' });
      if (live.alerts) out.push({ id: 'alert', priority: 'high', stage: 'find', title: tt('Kênh liên hệ cần đăng nhập lại hoặc có cảnh báo', 'A contact channel needs sign-in or has an alert'), who: tt(`${live.alerts} cảnh báo`, `${live.alerts} alert(s)`), sub: [], meta: tt('Agent đã dừng gửi', 'Agent paused sending'), extra: [], owner: '', agent: 'Campaign Agent', actionLabel: tt('Kiểm tra', 'Check'), route: 'campaign-agent' });
    }
    for (const t of bookingTasks) {
      out.push({ id: t.id, priority: t.priority, stage: t.stage, title: t.title, who: t.creator, sub: [t.product, t.campaign].filter(Boolean), meta: t.meta, extra: t.extra, owner: t.owner, agent: t.stage === 'ship' ? tt('Theo dõi vận đơn', 'Shipment tracking') : tt('Theo dõi video & Air', 'Video & Air tracking'), actionLabel: t.action.label, route: t.action.route });
    }
    return out.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }, [live, bookingTasks]);

  const dataTasks = useMemo(() => todoList(checks).filter((x) => x.check.id === 'creator-data'), [checks]);
  const owners = useMemo(() => [...new Set(rows.map((r) => r.owner).filter(Boolean))].sort(), [rows]);
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => (stage === 'all' || r.stage === stage) && (pri === 'all' || r.priority === pri) && (!owner || r.owner === owner) && (!q || `${r.who} ${r.title} ${r.sub.join(' ')}`.toLowerCase().includes(q)));
  const count = (p: Priority) => rows.filter((r) => r.priority === p).length;
  const countStage = (id: AgentStage) => rows.filter((r) => r.stage === id).length;
  const pipe = pipelineCounts(bookings);
  const pipeTotal = pipe.reduce((n, x) => n + x.count, 0);
  const done = pipe.find((x) => x.id === 'done')?.count ?? 0;
  const needsAttention = (c: (typeof checks)[number]) => c.findings.some((f) => f.tone === 'todo' && f.count > 0);
  const report = useMemo(() => buildReport(bookings, kind, now, shift, now), [bookings, kind, shift, now]);

  const today = now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const exportExcel = async () => {
    setExportMsg('');
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      for (const sh of reportSheets(report, bookings, new Date())) {
        const ws = XLSX.utils.aoa_to_sheet(sh.rows);
        const widths: number[] = [];
        for (const r of sh.rows) r.forEach((c, i) => { widths[i] = Math.max(widths[i] ?? 8, Math.min(48, String(c).length + 2)); });
        ws['!cols'] = widths.map((wch) => ({ wch }));
        XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31));
      }
      XLSX.writeFile(wb, reportFileName(report.period));
      setExportMsg(tt(`Đã tải ${reportFileName(report.period)}`, `Downloaded ${reportFileName(report.period)}`));
    } catch (e) {
      setExportMsg(tt('Không xuất được file. Thử lại.', 'Could not export the file. Please try again.'));
      console.error(e);
    }
  };

  const tabs: Array<[Tab, string, typeof ClipboardList, number | null]> = [
    ['tasks', tt('Việc cần làm', 'To-do'), ClipboardList, rows.length],
    ['report', tt('Báo cáo booking', 'Booking report'), BarChart3, null],
    ['agents', tt('Đội AI Agent', 'AI agent team'), Bot, null]
  ];

  const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: string; tint: string; icon: typeof Flame }> = ({ label, value, hint, tint, icon: Icon }) => (
    <div className={`${card} p-4`}>
      <div className="flex items-center justify-between"><span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</span><span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tint}`}><Icon className="h-4 w-4" /></span></div>
      <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-slate-400">{hint}</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium capitalize text-slate-400">{today}</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">{tt('Trung tâm AI Agent', 'AI Agent center')}</h1>
          <p className="mt-0.5 text-sm text-slate-500">{activeCompany.name} · {rows.length ? tt(`${rows.length} việc chưa xong, ${count('urgent')} việc gấp`, `${rows.length} open task(s), ${count('urgent')} urgent`) : tt('không có việc tồn đọng', 'nothing outstanding')}</p>
        </div>
        {onOpenCopilot && (
          <button onClick={() => onOpenCopilot(tt('Tóm tắt việc cần làm từ các AI Agent', 'Summary of to-dos from the AI agents'))} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
            <Sparkles className="h-3.5 w-3.5 text-rose-500" /> {tt('Hỏi Trợ lý AI', 'Ask the AI assistant')}
          </button>
        )}
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={tt('Gấp', 'Urgent')} value={count('urgent')} hint={count('urgent') ? tt('Làm trước', 'Do first') : tt('Không có việc gấp', 'Nothing urgent')} tint={count('urgent') ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'} icon={Flame} />
        <Stat label={tt('Ưu tiên cao', 'High priority')} value={count('high')} hint={tt('Nên xong trong ngày', 'Aim to finish today')} tint="bg-amber-50 text-amber-600" icon={AlertTriangle} />
        <Stat label={tt('Bình thường', 'Normal')} value={count('normal')} hint={tt('Làm khi rảnh', 'When you have time')} tint="bg-slate-100 text-slate-500" icon={CalendarCheck} />
        <Stat label={tt('Booking hoàn thành', 'Bookings completed')} value={pipeTotal ? `${done}/${pipeTotal}` : '–'} hint={pipeTotal ? `${Math.round((done / pipeTotal) * 100)}%` : tt('Chưa có booking', 'No bookings yet')} tint="bg-emerald-50 text-emerald-600" icon={CheckCircle2} />
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map(([id, name, Icon, n]) => (
          <button key={id} onClick={() => setTab(id)} className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${tab === id ? 'border-rose-600 text-rose-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            <Icon className="h-4 w-4" /> {name}{n != null && n > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${tab === id ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500'}`}>{n}</span>}
          </button>
        ))}
      </div>

      {tab === 'tasks' && (
        <div className="space-y-4">
          {pipeTotal > 0 && (
            <section className={`${card} p-4`}>
              <div className="flex items-center justify-between"><h2 className="text-xs font-bold text-slate-700">{tt('Tiến độ booking', 'Booking progress')}</h2><span className="text-[11px] text-slate-400">{pipeTotal} booking</span></div>
              <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-slate-100">{pipe.filter((x) => x.count).map((x) => <span key={x.id} className={x.color} style={{ width: `${(x.count / pipeTotal) * 100}%` }} title={`${x.label}: ${x.count}`} />)}</div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{pipe.map((x) => <span key={x.id} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500"><span className={`h-2 w-2 rounded-full ${x.color}`} />{x.label} <b className="tabular-nums text-slate-700">{x.count}</b></span>)}</div>
            </section>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tt('Tìm creator, sản phẩm, campaign…', 'Search creator, product, campaign…')} className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100" />
            </div>
            <select value={pri} onChange={(e) => setPri(e.target.value as Priority | 'all')} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none">
              <option value="all">{tt('Mọi mức ưu tiên', 'All priorities')}</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRI[p].short()}</option>)}
            </select>
            {owners.length > 0 && (
              <select value={owner} onChange={(e) => setOwner(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none">
                <option value="">{tt('Mọi người phụ trách', 'All owners')}</option>
                {owners.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([['all', tt('Tất cả', 'All'), rows.length], ...STAGES.filter((s) => s.id !== 'report').map((s) => [s.id, s.label, countStage(s.id)] as const)] as Array<[AgentStage | 'all', string, number]>).map(([id, name, n]) => (
              <button key={id} onClick={() => setStage(id)} className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${stage === id ? 'bg-rose-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>{name}{n > 0 && <span className={`ml-1.5 tabular-nums ${stage === id ? 'text-rose-100' : 'text-slate-400'}`}>{n}</span>}</button>
            ))}
          </div>

          {!hasData && !live ? (
            <p className={`${card} p-6 text-sm text-slate-500`}>{tt('Chưa có creator hay booking nào. Nhập dữ liệu ở Data Hub để các agent bắt đầu kiểm tra.', 'No creators or bookings yet. Import data in the Data Hub so the agents can start checking.')}</p>
          ) : shown.length === 0 ? (
            <p className={`${card} flex items-center gap-2 p-6 text-sm text-emerald-700`}><CheckCircle2 className="h-4 w-4" /> {rows.length ? tt('Không có việc nào khớp bộ lọc.', 'No tasks match the filters.') : tt('Tất cả đã xong. Không có việc tồn đọng.', 'All done. Nothing outstanding.')}</p>
          ) : PRIORITIES.map((p) => {
            const list = shown.filter((r) => r.priority === p);
            if (!list.length) return null;
            const limit = open[p];
            return (
              <section key={p} className="space-y-2">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><span className={`h-2 w-2 rounded-full ${PRI[p].dot}`} />{PRI[p].label()} <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-500">{list.length}</span></h2>
                <div className={`${card} divide-y divide-slate-100 overflow-hidden`}>
                  {list.slice(0, limit).map((r) => {
                    const Icon = r.agent === 'Campaign Agent' ? Bot : STAGE_ICON[r.stage];
                    return (
                      <div key={r.id} className={`group flex items-center gap-3.5 border-l-[3px] px-4 py-3 transition-colors hover:bg-slate-50/70 ${PRI[p].bar}`}>
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${PRI[p].icon}`}><Icon className="h-4 w-4" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-slate-800"><b className="mr-1.5 font-bold text-slate-900">{r.who}</b>{r.title}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                            {r.sub.length > 0 && <span className="truncate">{r.sub.join(' · ')}</span>}
                            {r.owner && <span className="rounded bg-slate-100 px-1.5 py-px font-medium text-slate-500">PIC {r.owner}</span>}
                            {r.extra.map((x) => <span key={x} className="rounded bg-amber-50 px-1.5 py-px text-amber-700">+ {x}</span>)}
                            <span>{r.agent}</span>
                          </p>
                        </div>
                        <span className={`hidden shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold sm:inline ${PRI[p].chip}`}>{r.meta}</span>
                        <button onClick={() => onNavigate(r.route)} className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${PRI[p].btn}`}>{r.actionLabel} <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></button>
                      </div>
                    );
                  })}
                </div>
                {list.length > limit && <button onClick={() => setOpen({ ...open, [p]: limit + 20 })} className="text-xs font-semibold text-rose-600 hover:underline">{tt(`Xem thêm ${Math.min(20, list.length - limit)} việc (còn ${list.length - limit})`, `Show ${Math.min(20, list.length - limit)} more (${list.length - limit} left)`)}</button>}
              </section>
            );
          })}

          {dataTasks.length > 0 && (
            <section className="space-y-2">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><Search className="h-3.5 w-3.5" /> {tt('Dữ liệu KOC cần bổ sung', 'Creator data to complete')}</h2>
              <div className={`${card} divide-y divide-slate-100`}>
                {dataTasks.map(({ check, finding }) => (
                  <div key={finding.label} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Search className="h-4 w-4" /></span>
                    <p className="flex-1 text-sm text-slate-800"><b className="mr-1.5 tabular-nums">{finding.count.toLocaleString(locale())}</b>{finding.label}</p>
                    <button onClick={() => onNavigate(check.action.route)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">{check.action.label} <ChevronRight className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'report' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                {(['week', 'month'] as ReportKind[]).map((k) => <button key={k} onClick={() => { setKind(k); setShift(0); }} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${kind === k ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{k === 'week' ? tt('Tuần', 'Week') : tt('Tháng', 'Month')}</button>)}
              </div>
              <div className="inline-flex items-center gap-1">
                <button aria-label={tt('Kỳ trước', 'Previous period')} onClick={() => setShift(shift - 1)} className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"><ChevronLeft className="h-4 w-4" /></button>
                <span className="min-w-[170px] text-center text-sm font-bold text-slate-900">{report.period.label}</span>
                <button aria-label={tt('Kỳ sau', 'Next period')} onClick={() => setShift(Math.min(0, shift + 1))} disabled={shift >= 0} className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                {shift !== 0 && <button onClick={() => setShift(0)} className="ml-1 text-xs font-semibold text-rose-600 hover:underline">{kind === 'week' ? tt('Tuần này', 'This week') : tt('Tháng này', 'This month')}</button>}
              </div>
            </div>
            <button onClick={exportExcel} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"><Download className="h-3.5 w-3.5" /> {tt('Tải báo cáo Excel', 'Download Excel report')}</button>
          </div>
          {exportMsg && <p className="text-xs text-slate-500">{exportMsg}</p>}

          <section className={`${card} space-y-2 p-5`}>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Sparkles className="h-4 w-4 text-rose-500" /> {tt('Nhận xét của AI Agent', 'AI agent notes')}</h2>
            <ul className="space-y-1.5 text-sm text-slate-700">{report.insights.map((t) => <li key={t} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-rose-400" />{t}</li>)}</ul>
            <p className="text-[11px] text-slate-400">{tt('Nhận xét được lập từ số liệu booking của bạn, không có phần nào do mô hình tự suy đoán.', 'Notes are generated from your booking numbers; nothing is guessed by a model.')}</p>
          </section>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {([
              [tt('Booking mới', 'New bookings'), report.now.created, report.before.created],
              [tt('Đã gửi hàng', 'Shipped'), report.now.shipped, report.before.shipped],
              [tt('KOC nhận hàng', 'Received'), report.now.received, report.before.received],
              [tt('Đã Air', 'Aired'), report.now.aired, report.before.aired],
              [tt('Đơn KOC sau 15 ngày', 'Orders after 15 days'), report.now.orders, report.before.orders]
            ] as Array<[string, number, number]>).map(([label, a, b]) => (
              <div key={label} className={`${card} p-4`}>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">{a.toLocaleString(locale())}</p>
                <Delta now={a} before={b} />
              </div>
            ))}
          </div>

          {report.cohort && (
            <section className={`${card} p-5`}>
              <h2 className="text-sm font-bold text-slate-900">{tt('Booking chốt trong kỳ đã đi tới đâu', 'How far this period’s bookings have gone')}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {([[tt('Đã gửi hàng', 'Shipped'), report.cohort.shippedPct, 'bg-sky-400'], [tt('Đã Air', 'Aired'), report.cohort.airedPct, 'bg-emerald-500']] as Array<[string, number, string]>).map(([l, v, c]) => (
                  <div key={l}><div className="flex justify-between text-xs"><span className="text-slate-600">{l}</span><b className="tabular-nums text-slate-900">{v}%</b></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${c}`} style={{ width: `${v}%` }} /></div></div>
                ))}
              </div>
            </section>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            {([[tt('Theo người phụ trách', 'By owner'), report.byOwner], [tt('Theo sản phẩm', 'By product'), report.byProduct], [tt('Theo campaign', 'By campaign'), report.byCampaign]] as Array<[string, typeof report.byOwner]>).map(([title, list]) => (
              <section key={title} className={`${card} overflow-hidden`}>
                <h2 className="px-4 pt-4 text-xs font-bold text-slate-700">{title}</h2>
                {list.length === 0 ? <p className="p-4 text-xs text-slate-400">{tt('Chưa có dữ liệu trong kỳ.', 'No data in this period.')}</p> : (
                  <table className="mt-2 w-full text-xs">
                    <thead className="text-left text-[10px] uppercase tracking-wide text-slate-400"><tr><th className="px-4 py-1.5 font-semibold">{tt('Tên', 'Name')}</th><th className="px-1 font-semibold">{tt('Mới', 'New')}</th><th className="px-1 font-semibold">{tt('Gửi', 'Sent')}</th><th className="px-4 text-right font-semibold">Air</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">{list.slice(0, 8).map((g) => <tr key={g.name}><td className="max-w-[140px] truncate px-4 py-2 text-slate-700">{g.name}</td><td className="px-1 tabular-nums">{g.created}</td><td className="px-1 tabular-nums">{g.shipped}</td><td className="px-4 text-right font-semibold tabular-nums text-slate-900">{g.aired}</td></tr>)}</tbody>
                  </table>
                )}
              </section>
            ))}
          </div>
          <p className="text-[11px] text-slate-400">{tt('Booking được tính vào kỳ theo ngày báo cast (hoặc ngày bắt đầu trao đổi), ngày gửi hàng, ngày nhận hàng và ngày Air thực tế. Booking chưa có ngày thì không vào kỳ nào.', 'A booking counts toward a period by its cast (or first-contact) date, shipping date, received date and actual Air date. Bookings without dates are in no period.')}</p>
        </div>
      )}

      {tab === 'agents' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className={`${card} p-4`}>
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white"><Bot className="h-4 w-4" /></span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${live ? (count('urgent') ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700') : 'bg-slate-100 text-slate-500'}`}><span className={`h-1.5 w-1.5 rounded-full ${live ? (count('urgent') ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-slate-400'}`} />{live ? (count('urgent') ? tt('Chờ bạn', 'Waiting for you') : tt('Đang trực', 'On duty')) : tt('Chưa đăng nhập', 'Signed out')}</span>
            </div>
            <p className="mt-3 text-sm font-bold text-slate-900">Campaign Agent</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{tt('Gợi ý hướng booking, tìm creator, nhắn mời sau khi bạn duyệt và đọc phản hồi.', 'Suggests booking directions, finds creators, reaches out after you approve and reads replies.')}</p>
            <button onClick={() => onNavigate('campaign-agent')} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline">{tt('Mở Booking AI', 'Open Booking AI')} <ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
          {checks.map((c) => {
            const Icon = STAGE_ICON[c.stage];
            const n = c.findings.filter((f) => f.tone === 'todo' && f.count > 0).reduce((sum, f) => sum + f.count, 0);
            const warn = needsAttention(c);
            return (
              <div key={c.id} className={`${card} p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${STAGE_TINT[c.stage]}`}><Icon className="h-4 w-4" /></span>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${warn ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{warn ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}{warn ? tt(`${n.toLocaleString(locale())} việc`, `${n.toLocaleString(locale())} to fix`) : tt('Đã ổn', 'All good')}</span>
                </div>
                <p className="mt-3 text-sm font-bold text-slate-900">{c.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{c.does}</p>
                {c.note && <p className="mt-2 text-[11px] text-slate-400">{c.note}</p>}
                <button onClick={() => onNavigate(c.action.route)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline">{c.action.label} <ChevronRight className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}
        </div>
      )}

      <p className="flex items-start gap-2 rounded-xl bg-emerald-50/60 px-3.5 py-3 text-[11px] leading-relaxed text-slate-600">
        <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-emerald-600" />
        <span>{tt('Các agent kiểm tra chỉ đọc dữ liệu, không sửa và không gửi gì. Chỉ Campaign Agent nhắn tin cho KOC, và chỉ sau khi approver duyệt danh sách.', 'The checking agents only read data: they change nothing and send nothing. Only the Campaign Agent messages creators, and only after an approver approves the list.')}</span>
      </p>
      {pulse === 'anon' && <p className="text-[11px] text-slate-400">{tt('Đăng nhập Google ở trang Booking AI để thấy cả việc chờ duyệt và phản hồi KOC tại đây.', 'Sign in with Google on the Booking AI page to also see pending approvals and creator replies here.')}</p>}
    </div>
  );
};
