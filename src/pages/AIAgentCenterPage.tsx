import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Bot, CheckCircle2, ChevronRight, Circle, Search, ShieldCheck, Sparkles, Truck, Video } from 'lucide-react';
import type { BookingRecord, Company, Creator, NavigationRoute } from '../types';
import { STAGES, runAgentChecks, todoList, type AgentStage } from '../services/agentChecks';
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
  booking: number;
}

const STAGE_ICON: Record<AgentStage, typeof Search> = { find: Search, ship: Truck, content: Video, report: BarChart3 };
const card = 'bg-white rounded-2xl border border-slate-200';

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
          get<Array<{ status: string }>>(`${T}/campaigns`)
        ]);
        if (!alive) return;
        setPulse({
          company: t.name,
          unreadReplies: notes.filter((n) => n.kind === 'booking.reply').length,
          alerts: notes.filter((n) => n.level !== 'info').length,
          waitingApproval: campaigns.filter((c) => c.status === 'SUGGESTED' || c.status === 'LIST_REVIEW').length,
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

interface Task {
  id: string;
  stage: AgentStage;
  agent: string;
  title: string;
  count: number;
  urgent: boolean;
  actionLabel: string;
  route: NavigationRoute;
}

export const AIAgentCenterPage: React.FC<AIAgentCenterPageProps> = ({ activeCompany, creators, bookings, onNavigate, onOpenCopilot }) => {
  const checks = useMemo(() => runAgentChecks(creators, bookings), [creators, bookings]);
  const pulse = useCampaignAgentPulse();
  const [stage, setStage] = useState<AgentStage | 'all'>('all');
  const hasData = creators.length > 0 || bookings.length > 0;
  const live = pulse && pulse !== 'anon' ? pulse : null;

  const tasks = useMemo<Task[]>(() => {
    const t: Task[] = [];
    if (live) {
      const add = (id: string, count: number, title: string, actionLabel: string, urgent: boolean) => count > 0 && t.push({ id, stage: 'find', agent: 'Campaign Agent', title, count, urgent, actionLabel, route: 'campaign-agent' });
      add('wait', live.waitingApproval, tt('campaign chờ bạn duyệt', 'campaign(s) waiting for your approval'), tt('Duyệt', 'Approve'), true);
      add('reply', live.unreadReplies, tt('phản hồi từ KOC chưa xem', 'unseen creator replies'), tt('Xem phản hồi', 'View replies'), true);
      add('alert', live.alerts, tt('cảnh báo kênh liên hệ', 'contact channel alerts'), tt('Kiểm tra', 'Check'), true);
    }
    for (const { check, finding } of todoList(checks)) {
      t.push({ id: `${check.id}:${finding.label}`, stage: check.stage, agent: check.name, title: finding.label, count: finding.count, urgent: false, actionLabel: check.action.label, route: check.action.route });
    }
    return t;
  }, [live, checks]);

  const shown = tasks.filter((x) => stage === 'all' || x.stage === stage);
  const countBy = (id: AgentStage) => tasks.filter((x) => x.stage === id).length;
  const clean = checks.filter((c) => !c.findings.some((f) => f.tone === 'todo' && f.count > 0));

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{tt('Việc cần làm', 'To-do')}</h1>
          <p className="mt-0.5 text-sm text-slate-500">{activeCompany.name} · {tasks.length ? tt(`${tasks.length} việc đang chờ`, `${tasks.length} task(s) waiting`) : tt('không có việc tồn đọng', 'nothing outstanding')}</p>
        </div>
        {onOpenCopilot && (
          <button onClick={() => onOpenCopilot(tt('Tóm tắt việc cần làm từ các AI Agent', 'Summary of to-dos from the AI agents'))} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Sparkles className="h-3.5 w-3.5 text-rose-500" /> {tt('Hỏi Trợ lý AI', 'Ask the AI assistant')}
          </button>
        )}
      </header>

      <div className="flex flex-wrap gap-1.5">
        {([['all', tt('Tất cả', 'All'), tasks.length], ...STAGES.map((s) => [s.id, s.label, countBy(s.id)] as const)] as Array<[AgentStage | 'all', string, number]>).map(([id, name, n]) => (
          <button key={id} onClick={() => setStage(id)} className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${stage === id ? 'bg-rose-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
            {name}{n > 0 && <span className={`ml-1.5 tabular-nums ${stage === id ? 'text-rose-100' : 'text-slate-400'}`}>{n}</span>}
          </button>
        ))}
      </div>

      <section className={`${card} divide-y divide-slate-100`}>
        {!hasData && !live ? (
          <p className="p-5 text-sm text-slate-500">{tt('Chưa có creator hay booking nào. Nhập dữ liệu ở Data Hub để các agent bắt đầu kiểm tra.', 'No creators or bookings yet. Import data in the Data Hub so the agents can start checking.')}</p>
        ) : shown.length === 0 ? (
          <p className="flex items-center gap-2 p-5 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" /> {tt('Không có việc nào trong mục này.', 'No tasks in this section.')}</p>
        ) : shown.map((x) => {
          const Icon = x.agent === 'Campaign Agent' ? Bot : STAGE_ICON[x.stage];
          return (
            <div key={x.id} className="flex items-center gap-3 px-4 py-3">
              <Circle className={`h-4 w-4 shrink-0 ${x.urgent ? 'text-rose-500' : 'text-slate-300'}`} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-slate-800"><b className="mr-1 tabular-nums">{x.count.toLocaleString(locale())}</b>{x.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400"><Icon className="h-3 w-3" />{x.agent}</p>
              </div>
              {x.urgent && <span className="hidden shrink-0 rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 sm:inline">{tt('Cần bạn', 'Needs you')}</span>}
              <button onClick={() => onNavigate(x.route)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                {x.actionLabel} <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </section>

      {clean.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-slate-400">{tt('Đã ổn (', 'All good (')}{clean.length})</h2>
          <div className={`${card} divide-y divide-slate-100`}>
            {clean.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                <span className="flex-1 truncate text-slate-600">{c.name}</span>
                <span className="hidden truncate text-[11px] text-slate-400 sm:block">{c.does}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="flex items-start gap-2 text-[11px] text-slate-500">
        <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-emerald-600" />
        <span>{tt('Các agent kiểm tra chỉ đọc dữ liệu, không sửa và không gửi gì. Chỉ Campaign Agent nhắn tin cho KOC, và chỉ sau khi approver duyệt danh sách.', 'The checking agents only read data: they change nothing and send nothing. Only the Campaign Agent messages creators, and only after an approver approves the list.')}</span>
      </p>
      {pulse === 'anon' && <p className="text-[11px] text-slate-400">{tt('Đăng nhập Google ở trang Booking AI để thấy cả việc chờ duyệt và phản hồi KOC tại đây.', 'Sign in with Google on the Booking AI page to also see pending approvals and creator replies here.')}</p>}
    </div>
  );
};
