import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Loader2, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { SeasonalEventConfig, TenantConfig } from '../../framework/core/config/tenantConfig';
import { buildCampaignCalendar, eventKeyFor, validateEvent, type CalendarItem, type SuggestionView } from '../../services/campaignCalendar';
import { wsCall } from '../../services/workspace';
import { tt } from '../../i18n';

/**
 * Lịch gợi ý chiến dịch 12 tháng (Checkpoint 1 trong spec: agent gợi ý campaign theo thời điểm trong năm).
 * Mốc lấy từ lịch mùa vụ RIÊNG của công ty; chủ công ty sửa được lịch. Bấm "Tạo đề xuất" chỉ tạo campaign
 * ở trạng thái Đề xuất — vẫn phải có người duyệt mới sang bước sau.
 */

const card = 'bg-white rounded-2xl border border-slate-200 p-4';
const label = 'text-[11px] font-semibold text-slate-400 uppercase tracking-wider';
const btn = 'inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50';
const cell = 'w-full rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-rose-300';

const TIMING: Record<CalendarItem['timing'], { text: (d: number) => string; cls: string }> = {
  now: { text: () => tt('Nên bắt đầu ngay', 'Start now'), cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  soon: { text: (d) => tt(`Bắt đầu sau ${d} ngày`, `Starts in ${d} days`), cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  later: { text: (d) => tt(`Còn ${d} ngày`, `${d} days left`), cls: 'bg-slate-50 text-slate-500 border-slate-200' }
};
const fmt = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
};

interface Props {
  T: string;
  suggestions: SuggestionView[];
  canWrite: boolean;
  isOwner: boolean;
  busy: boolean;
  onCreate: (eventKey: string) => void;
  onCalendarSaved: () => void;
  toast: (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const CampaignCalendar: React.FC<Props> = ({ T, suggestions, canWrite, isOwner, busy, onCreate, onCalendarSaved, toast }) => {
  const months = useMemo(() => buildCampaignCalendar(suggestions, new Date()), [suggestions]);
  const [editing, setEditing] = useState(false);
  const total = months.reduce((n, m) => n + m.items.length, 0);

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 flex-1"><CalendarDays className="w-4 h-4 text-rose-500" /> {tt('Lịch gợi ý chiến dịch 12 tháng', '12-month campaign suggestion calendar')}</h2>
        {isOwner && !editing && (
          <button className={`${btn} px-2 py-1 border border-slate-200 text-slate-600 hover:bg-slate-50`} onClick={() => setEditing(true)}><Pencil className="w-3 h-3" /> {tt('Sửa lịch mùa vụ', 'Edit seasonal calendar')}</button>
        )}
      </div>
      {editing ? (
        <CalendarEditor T={T} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); onCalendarSaved(); }} toast={toast} />
      ) : (
        <>
          <p className="text-[11px] text-slate-500 mb-3">{tt('Theo lịch mùa vụ của công ty. Tạo xong vẫn phải được duyệt mới sang bước brief.', 'Based on the company\'s seasonal calendar. A created campaign still needs approval before the brief step.')}</p>
          {total === 0 && <p className="text-xs text-slate-400">{tt('Lịch mùa vụ đang trống.', 'The seasonal calendar is empty.')} {isOwner ? tt('Bấm "Sửa lịch mùa vụ" để thêm mốc.', 'Click "Edit seasonal calendar" to add events.') : tt('Nhờ chủ công ty thêm mốc.', 'Ask the company owner to add events.')}</p>}
          <div className="grid sm:grid-cols-2 2xl:grid-cols-3 gap-2.5">
            {months.filter((m) => m.items.length > 0 || m.isCurrent).map((m) => (
              <div key={m.key} className={`rounded-xl border p-2.5 ${m.isCurrent ? 'border-rose-200 bg-rose-50/40' : 'border-slate-100 bg-slate-50/40'}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-xs font-bold ${m.isCurrent ? 'text-rose-700' : 'text-slate-700'}`}>{m.label}{m.isCurrent ? tt(' · tháng này', ' · this month') : ''}</span>
                  {m.items.length > 0 && <span className="text-[10px] text-slate-400">{m.items.length} {tt('mốc', 'events')}</span>}
                </div>
                {m.items.length === 0 ? (
                  <p className="text-[11px] text-slate-300">{tt('Không có mốc', 'No events')}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {m.items.map((s) => (
                      <li key={s.eventKey} className="rounded-lg bg-white border border-slate-100 p-2 space-y-1">
                        <div className="text-xs font-semibold text-slate-800 truncate" title={s.name}>{s.name}</div>
                        <div className="text-[10px] text-slate-500 truncate" title={s.goal}>{s.goal || '—'}</div>
                        <div className="text-[10px] text-slate-600" title={tt('Số KOC cần nhắn (đã tính drop) → số dự kiến đồng ý', 'Creators to message (drop included) → expected to agree')}>
                          {tt('Cao điểm', 'Peak')} <b className="text-slate-800">{fmt(s.peakDate)}</b> · {tt('liên hệ', 'contact')} <b className="text-slate-800">{s.plan.plannedContactCount}</b> → <b className="text-slate-800">{s.plan.expectedConfirmed.min}–{s.plan.expectedConfirmed.max}</b> {tt('đồng ý', 'agree')}
                        </div>
                        <div className="flex items-center gap-1.5 pt-0.5">
                          {s.alreadyCreated ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700"><Check className="w-3 h-3" /> {tt('Đã tạo campaign', 'Campaign created')}</span>
                          ) : (
                            <span className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${TIMING[s.timing].cls}`} title={tt(`Bắt đầu booking từ ${fmt(s.period.start)}`, `Booking starts ${fmt(s.period.start)}`)}>
                              {TIMING[s.timing].text(s.daysToStart)} · {tt('từ', 'from')} {fmt(s.period.start)}
                            </span>
                          )}
                          {!s.alreadyCreated && canWrite && (
                            <button className={`${btn} ml-auto shrink-0 px-1.5 py-0.5 bg-rose-600 text-white hover:bg-rose-700`} disabled={busy} onClick={() => onCreate(s.eventKey)} title={tt('Tạo campaign ở bước Đề xuất, rồi duyệt → trả lời brief → chọn KOC', 'Creates a campaign at the Suggestion step; then approve → answer the brief → choose creators')}>
                              {tt('Tạo', 'Create')} <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {total > 0 && months.some((m) => m.items.length === 0 && !m.isCurrent) && (
            <p className="mt-2.5 text-[11px] text-slate-400">{tt('Không có mốc', 'No events')}: {months.filter((m) => m.items.length === 0 && !m.isCurrent).map((m) => m.label.replace('Tháng ', tt('T', 'M'))).join(', ')}.</p>
          )}
        </>
      )}
    </section>
  );
};

type Row = SeasonalEventConfig;
interface ConfigResp { override: Record<string, unknown>; version: number; config: TenantConfig }

const CalendarEditor: React.FC<{ T: string; onClose: () => void; onSaved: () => void; toast: Props['toast'] }> = ({ T, onClose, onSaved, toast }) => {
  const [loaded, setLoaded] = useState<ConfigResp | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    wsCall<ConfigResp>(`${T}/config`)
      .then((c) => {
        setLoaded(c);
        setRows([...c.config.seasonalCalendar].sort((a, b) => a.month - b.month || a.day - b.day));
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [T]);

  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const num = (v: string) => (v === '' ? NaN : Number(v));

  const save = async (calendar: Row[] | null) => {
    if (!loaded) return;
    if (calendar) {
      const bad = calendar.map(validateEvent).find(Boolean);
      if (bad) return setError(bad);
    }
    setSaving(true);
    setError(null);
    try {
      const override = { ...loaded.override };
      if (calendar) override.seasonalCalendar = calendar.map((r) => ({ ...r, name: r.name.trim(), goal: r.goal.trim() }));
      else delete override.seasonalCalendar;
      await wsCall(`${T}/config`, { method: 'PUT', body: JSON.stringify({ override, expectedVersion: loaded.version }) });
      toast(tt('Đã lưu lịch mùa vụ', 'Seasonal calendar saved'), calendar ? tt(`${calendar.length} mốc`, `${calendar.length} events`) : tt('Đã dùng lại lịch mặc định', 'Default calendar restored'), 'success');
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return error ? <p className="text-xs text-rose-700">{error}</p> : <Loader2 className="w-4 h-4 animate-spin text-slate-400" />;

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-slate-500">
        {tt('Mỗi mốc: ngày cao điểm, mục tiêu, số KOC cần đồng ý, và bắt đầu booking trước bao nhiêu ngày. Lịch này chỉ áp dụng cho công ty bạn.', 'Each event: peak date, goal, creators needed to agree, and how many days before the peak booking starts. This calendar only applies to your company.')}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] text-slate-400 uppercase">
              <th className="py-1 pr-2 font-semibold">{tt('Tên mốc', 'Event name')}</th>
              <th className="py-1 pr-2 font-semibold w-16">{tt('Ngày', 'Day')}</th>
              <th className="py-1 pr-2 font-semibold w-16">{tt('Tháng', 'Month')}</th>
              <th className="py-1 pr-2 font-semibold">{tt('Mục tiêu', 'Goal')}</th>
              <th className="py-1 pr-2 font-semibold w-20" title={tt('Số KOC cần đồng ý', 'Creators needed to agree')}>{tt('Cần đồng ý', 'To agree')}</th>
              <th className="py-1 pr-2 font-semibold w-24" title={tt('Bắt đầu booking trước ngày cao điểm bao nhiêu ngày', 'Days before the peak date to start booking')}>{tt('Chuẩn bị (ngày)', 'Lead (days)')}</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} className="border-t border-slate-100">
                <td className="py-1 pr-2"><input className={cell} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
                <td className="py-1 pr-2"><input className={cell} type="number" min={1} max={31} value={Number.isNaN(r.day) ? '' : r.day} onChange={(e) => set(i, { day: num(e.target.value) })} /></td>
                <td className="py-1 pr-2"><input className={cell} type="number" min={1} max={12} value={Number.isNaN(r.month) ? '' : r.month} onChange={(e) => set(i, { month: num(e.target.value) })} /></td>
                <td className="py-1 pr-2"><input className={cell} value={r.goal} onChange={(e) => set(i, { goal: e.target.value })} /></td>
                <td className="py-1 pr-2"><input className={cell} type="number" min={1} value={Number.isNaN(r.targetConfirmed) ? '' : r.targetConfirmed} onChange={(e) => set(i, { targetConfirmed: num(e.target.value) })} /></td>
                <td className="py-1 pr-2"><input className={cell} type="number" min={1} max={180} value={Number.isNaN(r.leadDays) ? '' : r.leadDays} onChange={(e) => set(i, { leadDays: num(e.target.value) })} /></td>
                <td className="py-1"><button className="text-slate-400 hover:text-rose-600" title={tt('Xóa mốc', 'Delete event')} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        className={`${btn} px-2 py-1 border border-dashed border-slate-300 text-slate-600 hover:bg-slate-50`}
        onClick={() => {
          const now = new Date();
          const month = now.getMonth() + 1;
          setRows((rs) => [...rs, { key: eventKeyFor(`moc-moi-${rs.length + 1}`, month, 1, new Set(rs.map((r) => r.key))), name: '', month, day: 1, goal: '', targetConfirmed: 15, leadDays: 25, campaignType: 'seasonal' }]);
        }}
      >
        <Plus className="w-3 h-3" /> {tt('Thêm mốc', 'Add event')}
      </button>
      {error && <p className="text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2">{error}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <button className={`${btn} px-3 py-1.5 bg-rose-600 text-white hover:bg-rose-700`} disabled={saving} onClick={() => save(rows)}>
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} {tt('Lưu lịch', 'Save calendar')}
        </button>
        <button className={`${btn} px-3 py-1.5 border border-slate-200 text-slate-600 hover:bg-slate-50`} disabled={saving} onClick={onClose}><X className="w-3 h-3" /> {tt('Hủy', 'Cancel')}</button>
        {'seasonalCalendar' in loaded.override && (
          <button className={`${btn} px-3 py-1.5 text-slate-500 hover:text-slate-800 ml-auto`} disabled={saving} onClick={() => confirm(tt('Bỏ lịch đã sửa và dùng lại lịch mặc định?', 'Discard your changes and restore the default calendar?')) && save(null)}>
            <RotateCcw className="w-3 h-3" /> {tt('Dùng lịch mặc định', 'Use default calendar')}
          </button>
        )}
      </div>
    </div>
  );
};
