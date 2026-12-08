import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Database, FileSpreadsheet, LockKeyhole, Mail, MessageCircle, RefreshCw, ShieldCheck, Sparkles, Upload, Users } from 'lucide-react';
import { BookingRecord, Company, Creator, ImportSession, OutreachQueueItem } from '../types';
import { importRepository } from '../services/storage';
import { googleSheetSyncService } from '../services/googleSheetSyncService';

interface Props {
  activeCompany: Company;
  creators: Creator[];
  bookings: BookingRecord[];
  outreachQueue: OutreachQueueItem[];
  ownerName: string;
  onOpenCopilot: (prompt?: string) => void;
}

interface TeamMessage { id: string; senderName: string; message: string; createdAt: string }

export const OwnerControlCenterPage: React.FC<Props> = ({ activeCompany, creators, bookings, outreachQueue, ownerName, onOpenCopilot }) => {
  const [imports, setImports] = useState<ImportSession[]>([]);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [teamMessages, setTeamMessages] = useState<TeamMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [commTab, setCommTab] = useState<'team' | 'ai'>('team');
  const sheet = googleSheetSyncService.getConnectionConfig();

  const refresh = useCallback(async () => {
    setLoading(true);
    const [history, gmail, room] = await Promise.allSettled([
      importRepository.getHistory(),
      fetch('/api/integrations/gmail/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : Promise.reject()),
      fetch('/api/booking-rooms/team:general', { cache: 'no-store' }).then((response) => response.ok ? response.json() : Promise.reject())
    ]);
    if (history.status === 'fulfilled') setImports(history.value);
    setGmailConnected(gmail.status === 'fulfilled' && Boolean(gmail.value.connected));
    if (room.status === 'fulfilled') setTeamMessages(Array.isArray(room.value.messages) ? room.value.messages : []);
    setCheckedAt(new Date());
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const metrics = useMemo(() => {
    const importedRows = imports.reduce((sum, item) => sum + item.totalRows, 0);
    const errorRows = imports.reduce((sum, item) => sum + item.errorRows, 0);
    const syncedCreators = creators.filter((creator) => creator.kalodataSyncStatus === 'synced').length;
    const pendingKalodata = creators.filter((creator) => creator.kalodataSyncStatus !== 'synced').length;
    const bookingNeedsUpdate = bookings.filter((booking) => !booking.trackingCode || (!booking.plannedPostDate && !booking.publishedContentUrl)).length;
    const successRate = importedRows ? Math.max(0, ((importedRows - errorRows) / importedRows) * 100) : 0;
    return { importedRows, errorRows, syncedCreators, pendingKalodata, bookingNeedsUpdate, successRate };
  }, [bookings, creators, imports]);

  const sourceReady = [sheet.isConnected, imports.length > 0, gmailConnected];
  const systemHealthy = sourceReady.every(Boolean) && metrics.errorRows === 0 && metrics.pendingKalodata === 0;
  const recentMessages = teamMessages.slice(-4);

  return (
    <div className="space-y-5 pb-16">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="flex flex-col gap-4 bg-slate-950 px-5 py-5 text-white sm:flex-row sm:items-center sm:justify-between">
          <div><div className="flex items-center gap-2"><LockKeyhole className="h-5 w-5 text-violet-300" /><h1 className="text-lg font-black">CreatorFlow · Owner Operations Center</h1></div><p className="mt-1 text-xs text-slate-400">Workspace {activeCompany.name} · dữ liệu vận hành riêng của {ownerName}</p></div>
          <div className="flex items-center gap-3"><span className={`flex items-center gap-2 text-xs font-semibold ${systemHealthy ? 'text-emerald-300' : 'text-amber-300'}`}><span className={`h-2 w-2 rounded-full ${systemHealthy ? 'bg-emerald-400' : 'bg-amber-400'}`} />{systemHealthy ? 'Hệ thống hoạt động bình thường' : 'Có dữ liệu cần kiểm tra'}</span><button onClick={() => void refresh()} disabled={loading} className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button></div>
        </header>

        <div className="bg-slate-50 p-5">
          <div className="mb-3 text-[11px] font-black uppercase tracking-widest text-slate-500">Luồng dữ liệu thật</div>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-black text-slate-900">Nguồn dữ liệu</h2><div className="mt-3 divide-y divide-slate-100 text-xs">{[
              ['Google Sheet Booking', sheet.isConnected, sheet.isConnected ? 'Đã kết nối' : 'Chưa kết nối'],
              ['Excel Creator Pool', imports.length > 0, imports.length ? `${imports.length} phiên` : 'Chưa tải'],
              ['Gmail', gmailConnected, gmailConnected ? 'Đã kết nối' : 'Chưa kết nối']
            ].map(([label, ready, text]) => <div key={String(label)} className="flex items-center justify-between py-2"><span>{label}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ready ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{text}</span></div>)}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-black text-slate-900">Xử lý & kiểm tra</h2><div className="mt-3 divide-y divide-slate-100 text-xs"><div className="flex justify-between py-2"><span>Creator duy nhất</span><b>{creators.length}</b></div><div className="flex justify-between py-2"><span>Kalodata enrichment</span><b className={metrics.pendingKalodata ? 'text-amber-700' : 'text-emerald-700'}>{metrics.pendingKalodata} cần xem</b></div><div className="flex justify-between py-2"><span>Lỗi import</span><b className={metrics.errorRows ? 'text-rose-700' : 'text-emerald-700'}>{metrics.errorRows}</b></div></div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><h2 className="text-sm font-black text-slate-900">Kết quả sử dụng</h2><div className="mt-3 divide-y divide-slate-100 text-xs"><div className="flex justify-between py-2"><span>Booking Operations</span><b>{bookings.length} records</b></div><div className="flex justify-between py-2"><span>Candidate Pool</span><b>{creators.length} creators</b></div><div className="flex justify-between py-2"><span>Outreach Queue</span><b>{outreachQueue.length} sẵn sàng</b></div></div></div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Đồng bộ thành công', `${metrics.successRate.toFixed(1)}%`, `${metrics.importedRows - metrics.errorRows}/${metrics.importedRows} dòng`, 'text-slate-900'],
              ['Creator cần kiểm tra', metrics.pendingKalodata, 'Chưa khớp Kalodata', 'text-amber-700'],
              ['Booking cần cập nhật', metrics.bookingNeedsUpdate, 'Thiếu vận đơn hoặc lịch Air', 'text-rose-700'],
              ['Tin Team Chat', teamMessages.length, 'Đã lưu trên server', 'text-violet-700']
            ].map(([label, value, detail, tone]) => <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-[11px] font-medium text-slate-500">{label}</div><div className={`mt-2 text-2xl font-black ${tone}`}>{value}</div><div className="mt-1 text-[10px] text-slate-400">{detail}</div></div>)}
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div className="flex items-center gap-2 text-sm font-black text-slate-900"><Database className="h-4 w-4 text-rose-500" />Nhật ký đồng bộ</div><span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Dữ liệu thật</span></div><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-400"><tr><th className="px-4 py-3">Thời gian</th><th className="px-4 py-3">Nguồn</th><th className="px-4 py-3">Kết quả</th><th className="px-4 py-3">Trạng thái</th></tr></thead><tbody className="divide-y divide-slate-100">{imports.slice(0, 8).map((item) => <tr key={item.id}><td className="px-4 py-3 text-slate-500">{item.importedAt}</td><td className="px-4 py-3 font-semibold">{item.sourceType.toUpperCase()}</td><td className="px-4 py-3">{item.createdRows} mới · {item.updatedRows} cập nhật</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.errorRows ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{item.errorRows ? `${item.errorRows} lỗi` : 'Thành công'}</span></td></tr>)}{!imports.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-400">Chưa có phiên import thật.</td></tr>}</tbody></table></div></section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div className="text-sm font-black text-slate-900">Communication Workspace</div><div className="flex rounded-xl bg-slate-100 p-1 text-[10px] font-bold"><button onClick={() => setCommTab('team')} className={`rounded-lg px-2.5 py-1.5 ${commTab === 'team' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-500'}`}>Team Chat</button><button onClick={() => setCommTab('ai')} className={`rounded-lg px-2.5 py-1.5 ${commTab === 'ai' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'}`}>Trợ lý AI</button></div></div><div className="min-h-72 p-4">{commTab === 'team' ? <div className="space-y-3">{recentMessages.length ? recentMessages.map((message) => <div key={message.id} className="rounded-2xl bg-slate-50 p-3"><div className="flex justify-between text-[10px]"><b className="text-slate-700">{message.senderName}</b><span className="text-slate-400">{new Date(message.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></div><div className="mt-1 text-xs leading-5 text-slate-700">{message.message}</div></div>) : <div className="flex min-h-60 items-center justify-center text-xs text-slate-400">Chưa có tin nhắn Team Chat.</div>}</div> : <div className="flex min-h-64 flex-col items-center justify-center text-center"><div className="rounded-2xl bg-violet-100 p-3 text-violet-700"><Bot className="h-6 w-6" /></div><div className="mt-3 text-sm font-black text-slate-900">Phân tích dữ liệu vận hành</div><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">Trợ lý AI nhận ngữ cảnh từ dữ liệu đang hiển thị, không đọc Kho dữ liệu riêng.</p><button onClick={() => onOpenCopilot('Phân tích các mục cần xử lý trong Owner Operations Center.')} className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">Mở Trợ lý AI</button></div>}</div></section>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-xs text-violet-900 sm:flex-row sm:items-center sm:justify-between"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /><b>Owner-only:</b> màn hình này không xuất hiện với Admin, Member hoặc Viewer.</span><span className="text-[10px] text-violet-600">{checkedAt ? `Cập nhật ${checkedAt.toLocaleTimeString('vi-VN')}` : 'Đang kết nối dữ liệu'}</span></div>
    </div>
  );
};
