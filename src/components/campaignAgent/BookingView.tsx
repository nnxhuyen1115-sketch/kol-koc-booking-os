import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Loader2, Play, RefreshCw } from 'lucide-react';
import * as XLSX from 'xlsx';

import { CAMPAIGN_EXPORT_COLUMNS, campaignExportFileName, campaignExportRows } from '../../services/campaignExport';

import { blockMessage, buildBoard } from '../../services/bookingBoard';
import { tt } from '../../i18n';
import { BookingStatus, STATUS_VI, fmtMoney, call, post, primary, secondary, card, label, Run, CHANNEL_VI } from './shared';

export const BookingView: React.FC<{ U: string; isApprover: boolean; canWrite: boolean; busy: string | null; run: Run; channelsReady?: boolean }> = ({ U, isApprover, canWrite, busy, run, channelsReady = true }) => {
  const [st, setSt] = useState<BookingStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => { try { setSt(await call<BookingStatus>(`${U}/booking`)); setFailed(false); } catch { setFailed(true); } }, [U]);
  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);
  if (!st) return failed
    ? <div role="alert" className={`${card} space-y-2 text-sm text-red-800 bg-red-50 border-red-200`}><p>{tt('Chưa tải được tiến độ booking.', 'Could not load booking progress.')}</p><button className={secondary} onClick={load}>{tt('Thử lại', 'Try again')}</button></div>
    : <div className={card}><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></div>;
  const act = async <R,>(label: string, fn: () => Promise<R>, ok?: string) => { const r = await run(label, fn, ok); await load(); return r; };
  const b = st.campaign.booking;
  const board = buildBoard(st.candidates);
  const confirmed = board.columns.find((c) => c.key === 'confirmed')!.items.length;
  const contacted = st.candidates.filter((x) => x.status !== 'pending').length;
  const needHuman = st.candidates.filter((x) => x.needsHuman);
  const blocks = Object.entries(b?.channelBlocks ?? {});
  const exportExcel = () => {
    const sheet = XLSX.utils.json_to_sheet(campaignExportRows(st.candidates), { header: [...CAMPAIGN_EXPORT_COLUMNS] });
    sheet['!cols'] = CAMPAIGN_EXPORT_COLUMNS.map((h) => ({ wch: h === 'Phản hồi gần nhất' ? 40 : h === 'Tên' || h === 'Link TikTok' ? 28 : 14 }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Booking');
    XLSX.writeFile(book, campaignExportFileName(st.campaign.name));
  };
  const pctDone = st.campaign.targetConfirmed ? Math.min(100, Math.round((confirmed / st.campaign.targetConfirmed) * 100)) : 0;
  const Card: React.FC<{ x: BookingStatus['candidates'][number] }> = ({ x }) => (
    <div className="rounded-xl border border-slate-100 bg-white p-2.5 text-xs shadow-sm">
      <div className="flex items-center gap-1">
        <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{x.creator.displayName}</span>
        {x.attempts.some((a) => a.status === 'failed') && <span title={tt('Có lần gửi chưa tới nơi', 'A message did not get through')} className="text-[10px] font-semibold text-rose-600">{tt('gửi lỗi', 'send failed')}</span>}
      </div>
      <div className="text-[11px] text-slate-400">@{x.creator.handle}{x.contactChannel ? ` · ${CHANNEL_VI[x.contactChannel] ?? x.contactChannel}` : ''}</div>
      {x.quotedPriceVnd != null && <div className="mt-1 text-[11px] text-slate-600">{tt('Báo giá', 'Quote')} <b>{fmtMoney(x.quotedPriceVnd)}</b></div>}
      {x.lastReply && <div className="mt-1 line-clamp-2 text-[11px] text-slate-500">“{x.lastReply}”</div>}
    </div>
  );
  const Col: React.FC<{ col: (typeof board.columns)[number]; tone: string }> = ({ col, tone }) => (
    <div className="min-w-0 space-y-2 rounded-2xl bg-slate-50 p-2.5">
      <div className="flex items-center justify-between px-1">
        <span className={`text-xs font-bold ${tone}`}>{col.label}</span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500">{col.items.length}</span>
      </div>
      {col.items.length === 0 ? <p className="px-1 py-3 text-center text-[11px] text-slate-300">{tt('Chưa có ai', 'Nobody yet')}</p> : col.items.map((x) => <Card key={x.id} x={x} />)}
    </div>
  );
  return (
    <div className="space-y-4">
      {blocks.map(([ch, blk]) => (
        <div key={ch} role="alert" className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{blockMessage(CHANNEL_VI[ch] ?? ch, blk.kind)} {tt('Chủ công ty đăng nhập lại ở Nâng cao → Kênh liên hệ.', 'The company owner should sign in again under Advanced → Contact channels.')}</span>
        </div>
      ))}

      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">{tt('Tiến độ booking', 'Booking progress')}</h2>
          <button className={secondary} onClick={exportExcel} title={tt('Tải file Excel theo trạng thái mới nhất', 'Download an Excel file with the latest status')}><Download className="mr-1 inline h-4 w-4" />{tt('Tải Excel', 'Download Excel')}</button>
          <span className="text-sm text-slate-600">{tt('Đồng ý', 'Agreed')} <b className="text-emerald-700">{confirmed}/{st.campaign.targetConfirmed}</b> · {tt('đã liên hệ', 'contacted')} <b>{contacted}/{st.candidates.length}</b>{board.waiting > 0 && <> · {tt('chờ liên hệ', 'to contact')} <b>{board.waiting}</b></>}{board.dropped > 0 && <> · {tt('drop', 'dropped')} <b>{board.dropped}</b></>}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pctDone}%` }} /></div>
        {isApprover && b?.mode === 'trial' && st.campaign.status === 'BOOKING' && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <span className="flex-1 min-w-[200px]">{tt('Đang chạy thử với nhóm đầu. Thấy ổn thì duyệt cho agent liên hệ cả danh sách.', 'Running a trial with the first group. If it looks good, approve the agent to contact the whole list.')}</span>
            <button className={primary} disabled={!!busy} onClick={() => act('full', () => post(`${U}/full-run`), tt('Đã cho chạy toàn bộ', 'Full run started'))}>{tt('Duyệt chạy toàn bộ', 'Approve full run')}</button>
          </div>
        )}
      </div>

      {needHuman.length > 0 && (
        <div className={`${card} space-y-2 border-amber-200`}>
          <h3 className="text-sm font-bold text-amber-700">{tt('Cần bạn xử lý', 'Needs your attention')} ({needHuman.length})</h3>
          {needHuman.map((x) => (
            <div key={x.id} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold">{x.creator.displayName}</span>
              <span className="min-w-[160px] flex-1 truncate text-slate-500">{x.lastReply ?? tt('Chưa rõ tin gần nhất đã tới nơi chưa — hãy kiểm tra thủ công.', 'It is unclear whether the latest message arrived — please check manually.')}</span>
              {canWrite && (['confirmed', 'over_budget', 'declined'] as const).map((s) => (
                <button key={s} className={secondary} disabled={!!busy} onClick={() => act('resolve', () => post(`${U}/candidates/${x.id}/resolve`, { status: s }))}>{STATUS_VI[s]}</button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {board.columns.filter((c) => c.group === 'main').map((c) => <Col key={c.key} col={c} tone={c.key === 'confirmed' ? 'text-emerald-700' : 'text-slate-700'} />)}
      </div>
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Drop ({board.dropped})</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {board.columns.filter((c) => c.group === 'drop').map((c) => <Col key={c.key} col={c} tone="text-slate-500" />)}
        </div>
      </div>

      {canWrite && st.campaign.status === 'BOOKING' && (
        <details className={`${card} text-xs`}>
          <summary className="cursor-pointer font-semibold text-slate-500">{tt('Điều khiển gửi tin', 'Sending controls')}</summary>
          <div className="mt-3 space-y-2">
            <p className="text-slate-500">{b?.autoRun ? tt('Agent đang tự gửi theo lịch và giới hạn của từng kênh.', 'The agent is sending automatically within each channel\'s schedule and limits.') : tt('Tự gửi đang tắt; bấm "Chạy một lượt" để gửi thủ công.', 'Auto-send is off; click "Run one batch" to send manually.')}{(st.jobs.queued + st.jobs.running) > 0 && tt(` Đang xử lý ${st.jobs.queued + st.jobs.running} việc.`, ` Processing ${st.jobs.queued + st.jobs.running} job(s).`)}{st.jobs.failed > 0 && tt(` ${st.jobs.failed} việc lỗi.`, ` ${st.jobs.failed} job(s) failed.`)}</p>
            <div className="flex flex-wrap gap-2">
              <button className={primary} disabled={!!busy || !channelsReady} title={channelsReady ? undefined : tt('Kết nối ít nhất một kênh (Zalo, TikTok hoặc Gmail) trước', 'Connect at least one channel (Zalo, TikTok or Gmail) first')} onClick={() => act('tick', () => post(`${U}/booking/tick`), tt('Đã xếp lượt gửi', 'Batch queued'))}><Play className="h-3.5 w-3.5" /> {tt('Chạy một lượt', 'Run one batch')}</button>
              <button className={secondary} disabled={!!busy} onClick={() => act('auto', () => post(`${U}/booking/auto`, { autoRun: !b?.autoRun }))}><RefreshCw className="h-3.5 w-3.5" /> {b?.autoRun ? tt('Tắt tự chạy', 'Turn off auto-run') : tt('Bật tự chạy', 'Turn on auto-run')}</button>
            </div>
          </div>
        </details>
      )}
    </div>
  );
};
