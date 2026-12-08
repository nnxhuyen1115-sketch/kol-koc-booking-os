import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BarChart3, Bot, CheckCircle2, ChevronRight, Info, MessageCircle, Search, ShieldCheck, Sparkles, Truck, Video } from 'lucide-react';
import type { BookingRecord, Company, Creator, NavigationRoute } from '../types';
import { STAGES, runAgentChecks, todoList, type AgentCheck, type AgentStage } from '../services/agentChecks';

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
const label = 'text-[11px] font-semibold text-slate-400 uppercase tracking-wider';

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

export const AIAgentCenterPage: React.FC<AIAgentCenterPageProps> = ({ activeCompany, creators, bookings, onNavigate, onOpenCopilot }) => {
  const checks = useMemo(() => runAgentChecks(creators, bookings), [creators, bookings]);
  const todos = useMemo(() => todoList(checks), [checks]);
  const pulse = useCampaignAgentPulse();
  const hasData = creators.length > 0 || bookings.length > 0;

  return (
    <div className="space-y-5 pb-16">
      <header className="flex flex-wrap items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-rose-500 text-white flex items-center justify-center shrink-0"><Sparkles className="w-5 h-5" /></div>
        <div className="flex-1 min-w-[220px]">
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">AI Agents</h1>
          <p className="text-xs text-slate-500">Các agent rà dữ liệu của {activeCompany.name} và chỉ ra việc cần làm ở từng khâu booking.</p>
        </div>
        {onOpenCopilot && (
          <button onClick={() => onOpenCopilot('Tóm tắt việc cần làm từ các AI Agent')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50">
            <Sparkles className="w-3.5 h-3.5 text-rose-500" /> Hỏi Trợ lý AI
          </button>
        )}
      </header>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>Agent kiểm tra chỉ đọc dữ liệu, không sửa và không gửi gì. Chỉ <b>Campaign Agent</b> nhắn tin cho KOC, và chỉ sau khi approver duyệt danh sách.</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <CampaignAgentCard pulse={pulse} onOpen={() => onNavigate('campaign-agent')} />

          {STAGES.map((stage) => {
            const list = checks.filter((c) => c.stage === stage.id);
            if (!list.length) return null;
            const Icon = STAGE_ICON[stage.id];
            return (
              <section key={stage.id} className="space-y-2">
                <div className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                  <h2 className={label}>{stage.label}</h2>
                  <span className="text-[11px] text-slate-400">· {stage.hint}</span>
                </div>
                {list.map((c) => <CheckCard key={c.id} check={c} onOpen={() => onNavigate(c.action.route)} />)}
              </section>
            );
          })}
        </div>

        <aside className={`${card} p-4 lg:sticky lg:top-4`}>
          <div className="flex items-center justify-between mb-2">
            <h2 className={label}>Việc cần làm</h2>
            <span className="text-[11px] text-slate-400">{todos.length}</span>
          </div>
          {!hasData ? (
            <p className="text-xs text-slate-500">Chưa có creator hay booking nào. Nhập dữ liệu ở Data Hub để các agent bắt đầu kiểm tra.</p>
          ) : todos.length === 0 ? (
            <p className="flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Không có việc nào tồn đọng.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {todos.map(({ check, finding }) => (
                <li key={`${check.id}:${finding.label}`}>
                  <button onClick={() => onNavigate(check.action.route)} className="w-full flex items-center gap-2 py-2 text-left text-xs group">
                    <span className="min-w-[34px] text-right font-bold tabular-nums text-amber-600">{finding.count}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-slate-800 truncate">{finding.label}</span>
                      <span className="block text-[10px] text-slate-400 truncate">{check.name}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
};

const CampaignAgentCard: React.FC<{ pulse: AgentPulse | null | 'anon'; onOpen: () => void }> = ({ pulse, onOpen }) => {
  const stats: Array<[string, number, boolean]> =
    pulse && pulse !== 'anon'
      ? [
          ['Phản hồi KOC chưa xem', pulse.unreadReplies, pulse.unreadReplies > 0],
          ['Chờ approver duyệt', pulse.waitingApproval, pulse.waitingApproval > 0],
          ['Campaign đang booking', pulse.booking, false],
          ['Cảnh báo kênh', pulse.alerts, pulse.alerts > 0]
        ]
      : [];
  return (
    <section className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-rose-50 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-white text-violet-600 border border-violet-100 flex items-center justify-center shrink-0"><Bot className="w-5 h-5" /></div>
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">Campaign Agent</h2>
            <span className="rounded-md bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Tự động</span>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">Đề xuất campaign, hỏi brief, research KOC, rồi sau khi approver duyệt thì tự nhắn mời qua Zalo/Gmail/TikTok, nhắc lại và đọc phản hồi.</p>
        </div>
        <button onClick={onOpen} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700">
          Mở Campaign Agent <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      {pulse === null ? null : pulse === 'anon' ? (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500"><Info className="w-3.5 h-3.5" /> Đăng nhập Google ở trang Campaign Agent để xem phản hồi và việc chờ duyệt tại đây.</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
          {stats.map(([k, v, warn]) => (
            <div key={k} className="rounded-xl bg-white/80 px-3 py-2">
              <div className="text-[10px] text-slate-500 flex items-center gap-1">{k === 'Phản hồi KOC chưa xem' && <MessageCircle className="w-3 h-3" />}{k}</div>
              <div className={`text-lg font-bold tabular-nums ${warn ? 'text-amber-600' : 'text-slate-900'}`}>{v}</div>
            </div>
          ))}
          <div className="col-span-full text-[10px] text-slate-400">Công ty: {pulse.company}</div>
        </div>
      )}
    </section>
  );
};

const CheckCard: React.FC<{ check: AgentCheck; onOpen: () => void }> = ({ check, onOpen }) => {
  const open = check.findings.filter((f) => f.tone === 'todo' && f.count > 0).length;
  return (
    <div className={`${card} p-4`}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">{check.name}</h3>
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${open ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{open ? `${open} việc cần làm` : 'Ổn'}</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{check.does}</p>
        </div>
        <button onClick={onOpen} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50">
          {check.action.label} <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {check.findings.map((f) => (
          <div key={f.label} className={`rounded-xl px-3 py-2 ${f.tone === 'todo' ? 'bg-amber-50' : 'bg-slate-50'}`}>
            <div className={`text-lg font-bold tabular-nums ${f.tone === 'todo' ? 'text-amber-700' : f.tone === 'ok' ? 'text-emerald-600' : 'text-slate-900'}`}>{f.count.toLocaleString('vi-VN')}</div>
            <div className="text-[10px] text-slate-500 leading-snug">{f.label}</div>
          </div>
        ))}
      </div>
      {check.note && <p className="mt-2 flex items-start gap-1.5 text-[10px] text-slate-400"><Info className="w-3 h-3 shrink-0 mt-px" />{check.note}</p>}
    </div>
  );
};
