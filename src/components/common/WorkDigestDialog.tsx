import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { tt } from '../../i18n';
import type { BookingRecord } from '../../types';
import { buildBookingTasks, PRIORITY_RANK } from '../../services/agentTasks';
import type { NavigationRoute } from '../../types';

interface Props {
  bookings: BookingRecord[];
  userName: string;
  /** Khóa theo công ty + người dùng để mỗi người chỉ thấy một lần mỗi ngày. */
  scope: string;
  onGo: (route: NavigationRoute) => void;
}

const todayKey = () => new Date().toISOString().slice(0, 10);

/**
 * Vào hệ thống thì nhắc những việc còn dang dở (đặc biệt việc đã trễ từ hôm qua): mỗi ngày hiện một lần.
 * Số liệu lấy từ cùng bộ tính việc của AI Agent nên khớp với trang AI Agents.
 */
export const WorkDigestDialog: React.FC<Props> = ({ bookings, userName, scope, onGo }) => {
  const [open, setOpen] = useState(false);
  // Quét QR xem thử (có ?hello=1): luôn nhắc, không phụ thuộc đã xem hôm nay chưa.
  const [fromQr] = useState(() => new URLSearchParams(window.location.search).get('hello') === '1');
  const [shown, setShown] = useState(false);
  const tasks = useMemo(() => buildBookingTasks(bookings, new Date()).filter((t) => !t.hidden).sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (b.days ?? 0) - (a.days ?? 0)), [bookings]);
  const key = `cf.digest.${scope}`;

  useEffect(() => {
    if (!tasks.length || open || shown) return;
    let seen = '';
    try { seen = localStorage.getItem(key) ?? ''; } catch { /* bỏ qua */ }
    if (seen === todayKey() && !fromQr) return;
    const id = window.setTimeout(() => { setShown(true); setOpen(true); }, fromQr ? 2800 : 1200);
    return () => window.clearTimeout(id);
  }, [tasks.length, key, open, shown, fromQr]);

  const close = () => {
    try { localStorage.setItem(key, todayKey()); } catch { /* bỏ qua */ }
    setOpen(false);
  };

  if (!open || !tasks.length) return null;
  const urgent = tasks.filter((t) => t.priority === 'urgent').length;
  const high = tasks.filter((t) => t.priority === 'high').length;
  const normal = tasks.length - urgent - high;
  const late = tasks.filter((t) => (t.days ?? 0) >= 1 && /trễ|late|overdue/i.test(t.meta)).length;
  const tone = { urgent: 'bg-red-50 text-red-700', high: 'bg-amber-50 text-amber-700', normal: 'bg-slate-100 text-slate-600' } as const;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" role="dialog" aria-modal="true" onClick={close}>
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="bg-gradient-to-br from-rose-100 via-pink-50 to-white px-6 pb-4 pt-5">
          <button onClick={close} aria-label={tt('Đóng', 'Close')} className="absolute right-3 top-3 rounded-full p-1.5 text-slate-400 hover:bg-white/70"><X className="h-4 w-4" /></button>
          <div className="flex items-center gap-3">
            <img src="/mascot/flo-deadline.png" alt="" width={520} height={408} draggable={false} className="copilot-bot-img -ml-1 h-auto w-28 shrink-0 select-none drop-shadow-[0_6px_8px_rgba(190,24,93,0.25)]" />
            <div>
              <p className="text-xs font-semibold text-rose-600">{tt('Nhắc việc hôm nay', "Today's reminders")}</p>
              <h2 className="text-lg font-bold leading-snug text-slate-900">{tt(`Chào ${userName || 'bạn'}, còn ${tasks.length} việc chưa xong`, `Hi ${userName || 'there'}, ${tasks.length} task(s) still open`)}</h2>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            {urgent > 0 && <span className={`rounded-full px-2.5 py-1 ${tone.urgent}`}>{tt('Gấp', 'Urgent')}: {urgent}</span>}
            {high > 0 && <span className={`rounded-full px-2.5 py-1 ${tone.high}`}>{tt('Ưu tiên cao', 'High')}: {high}</span>}
            {normal > 0 && <span className={`rounded-full px-2.5 py-1 ${tone.normal}`}>{tt('Thường', 'Normal')}: {normal}</span>}
            {late > 0 && <span className="rounded-full bg-rose-600 px-2.5 py-1 text-white">{tt(`${late} việc đang trễ`, `${late} overdue`)}</span>}
          </div>
        </div>
        <ul className="divide-y divide-slate-100 px-6 text-sm">
          {tasks.slice(0, 4).map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0"><span className="block truncate font-semibold text-slate-800">{t.creator}</span><span className="block truncate text-xs text-slate-500">{t.title}</span></span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone[t.priority]}`}>{t.meta}</span>
            </li>
          ))}
        </ul>
        {tasks.length > 4 && <p className="px-6 pt-2 text-xs text-slate-400">{tt(`và ${tasks.length - 4} việc khác...`, `and ${tasks.length - 4} more...`)}</p>}
        <div className="flex justify-end gap-2 px-6 py-4">
          <button onClick={() => { close(); onGo('booking-operations'); }} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">{tt('Để sau', 'Later')}</button>
          <button onClick={() => { close(); onGo('agents'); }} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700">{tt('Xem việc cần làm', 'View tasks')}</button>
        </div>
      </div>
    </div>
  );
};
