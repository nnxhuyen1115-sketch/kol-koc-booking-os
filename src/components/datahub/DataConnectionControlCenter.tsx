import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Database, FileSpreadsheet, Mail, MessageCircle, RefreshCw, Sparkles, Upload, Workflow } from 'lucide-react';
import { Creator, ImportSession } from '../../types';
import { googleSheetSyncService } from '../../services/googleSheetSyncService';
import { buildDataControlSummary } from '../../services/dataControlCenter';

interface Props {
  creators: Creator[];
  imports: ImportSession[];
  onOpenSheet: () => void;
  onOpenFile: () => void;
  onOpenCopilot?: () => void;
}

type RemoteState = { gmailConnected: boolean; teamMessages: number; checking: boolean; checkedAt: Date | null };

const sourceTone = (ready: boolean) => ready
  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
  : 'border-amber-200 bg-amber-50 text-amber-700';

export const DataConnectionControlCenter: React.FC<Props> = ({ creators, imports, onOpenSheet, onOpenFile, onOpenCopilot }) => {
  const sheet = googleSheetSyncService.getConnectionConfig();
  const [remote, setRemote] = useState<RemoteState>({ gmailConnected: false, teamMessages: 0, checking: true, checkedAt: null });

  const refresh = useCallback(async () => {
    setRemote((value) => ({ ...value, checking: true }));
    const [gmailResult, chatResult] = await Promise.allSettled([
      fetch('/api/integrations/gmail/status').then((response) => response.ok ? response.json() : Promise.reject()),
      fetch('/api/booking-rooms/team:general').then((response) => response.ok ? response.json() : Promise.reject())
    ]);
    setRemote({
      gmailConnected: gmailResult.status === 'fulfilled' && Boolean(gmailResult.value.connected),
      teamMessages: chatResult.status === 'fulfilled' && Array.isArray(chatResult.value.messages) ? chatResult.value.messages.length : 0,
      checking: false,
      checkedAt: new Date()
    });
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const summary = useMemo(() => buildDataControlSummary({
    creators,
    imports,
    sheetConnected: sheet.isConnected,
    gmailConnected: remote.gmailConnected
  }), [creators, imports, remote.gmailConnected, sheet.isConnected]);

  const sources = [
    { label: 'Google Sheet', detail: sheet.isConnected ? (sheet.sheetTitle || 'Đã kết nối bảng theo dõi') : 'Chưa gắn link theo dõi', ready: sheet.isConnected, icon: FileSpreadsheet, action: onOpenSheet },
    { label: 'Excel / CSV', detail: imports.length ? `${summary.importedRows} dòng qua ${imports.length} phiên` : 'Chưa có file creator', ready: imports.length > 0, icon: Upload, action: onOpenFile },
    { label: 'Kalodata', detail: `${summary.syncedCreators}/${summary.totalCreators} creator đã enrich`, ready: summary.totalCreators > 0 && summary.needsReview === 0, icon: Sparkles },
    { label: 'Gmail', detail: remote.gmailConnected ? 'Sẵn sàng gửi outreach' : 'Chưa kết nối tài khoản', ready: remote.gmailConnected, icon: Mail }
  ];

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-slate-900 p-2.5 text-white"><Workflow className="h-5 w-5" /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-slate-900">Data & Communication Control Center</h2>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${summary.health === 'healthy' ? sourceTone(true) : sourceTone(false)}`}>
                {summary.health === 'healthy' ? 'Hệ thống ổn định' : 'Có mục cần kiểm tra'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Theo dõi luồng dữ liệu thật từ import tới liên hệ creator.</p>
          </div>
        </div>
        <button onClick={() => void refresh()} disabled={remote.checking} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          <RefreshCw className={`h-3.5 w-3.5 ${remote.checking ? 'animate-spin' : ''}`} />
          {remote.checking ? 'Đang kiểm tra' : 'Kiểm tra kết nối'}
        </button>
      </div>

      <div className="grid gap-4 p-5 xl:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {sources.map(({ label, detail, ready, icon: Icon, action }) => (
              <button key={label} type="button" onClick={action} className="rounded-2xl border border-slate-200 p-3 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm">
                <div className="flex items-center justify-between"><Icon className={`h-4 w-4 ${ready ? 'text-emerald-600' : 'text-amber-600'}`} />{ready ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <AlertTriangle className="h-4 w-4 text-amber-500" />}</div>
                <div className="mt-3 text-xs font-black text-slate-900">{label}</div>
                <div className="mt-1 line-clamp-2 text-[10px] leading-4 text-slate-500">{detail}</div>
              </button>
            ))}
          </div>

          <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="rounded-2xl bg-rose-50 p-3"><div className="text-[10px] font-bold uppercase tracking-wide text-rose-600">01 · Nguồn vào</div><div className="mt-1 text-xs font-semibold text-slate-800">Sheet tiến độ + file creator</div></div>
            <div className="hidden items-center text-slate-300 sm:flex">→</div>
            <div className="rounded-2xl bg-violet-50 p-3"><div className="text-[10px] font-bold uppercase tracking-wide text-violet-600">02 · Xử lý</div><div className="mt-1 text-xs font-semibold text-slate-800">Ghép trùng + enrich Kalodata</div></div>
            <div className="hidden items-center text-slate-300 sm:flex">→</div>
            <div className="rounded-2xl bg-emerald-50 p-3"><div className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">03 · Kết quả</div><div className="mt-1 text-xs font-semibold text-slate-800">Booking + outreach + báo cáo</div></div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between"><div className="text-xs font-black text-slate-900">Communication Workspace</div><Database className="h-4 w-4 text-slate-400" /></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-rose-100 bg-white p-3"><MessageCircle className="h-4 w-4 text-rose-500" /><div className="mt-2 text-lg font-black text-slate-900">{remote.teamMessages}</div><div className="text-[10px] text-slate-500">tin Team Chat đã lưu</div></div>
            <button onClick={onOpenCopilot} className="rounded-xl border border-violet-100 bg-white p-3 text-left hover:border-violet-300"><Bot className="h-4 w-4 text-violet-600" /><div className="mt-2 text-xs font-black text-slate-900">Trợ lý AI</div><div className="mt-1 text-[10px] text-slate-500">Lịch sử được lưu theo ngữ cảnh</div></button>
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400"><span>{summary.healthySources}/{summary.totalSources} nguồn sẵn sàng</span><span>{remote.checkedAt ? `Kiểm tra ${remote.checkedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : 'Đang kiểm tra'}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-2 border-t border-slate-100 sm:grid-cols-4">
        {[
          ['Creator trong kho', summary.totalCreators, 'text-slate-900'],
          ['Đã enrich', summary.syncedCreators, 'text-emerald-700'],
          ['Cần rà soát', summary.needsReview, 'text-amber-700'],
          ['Lỗi import', summary.importErrors, 'text-rose-700']
        ].map(([label, value, tone], index) => <div key={String(label)} className={`px-4 py-3 ${index ? 'border-l border-slate-100' : ''}`}><div className={`text-lg font-black ${tone}`}>{value}</div><div className="text-[10px] font-medium text-slate-500">{label}</div></div>)}
      </div>
    </section>
  );
};
