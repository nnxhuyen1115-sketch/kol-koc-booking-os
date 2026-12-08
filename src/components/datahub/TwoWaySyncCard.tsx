import React, { useState } from 'react';
import {
  ArrowRightLeft,
  ArrowRight,
  ArrowLeft,
  Database,
  FileSpreadsheet,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Sliders,
  Check,
  Clock,
  ShieldCheck,
  Layers
} from 'lucide-react';

interface TwoWaySyncCardProps {
  onSyncAll: () => void;
  onOpenSheetModal: () => void;
}

export const TwoWaySyncCard: React.FC<TwoWaySyncCardProps> = ({
  onSyncAll,
  onOpenSheetModal
}) => {
  const [autoSync, setAutoSync] = useState(true);
  const [syncFreq, setSyncFreq] = useState<'15m' | '30m' | 'realtime'>('15m');
  const [sheetToAppFields] = useState([
    { name: 'Creator info', desc: 'Tên, Username, Link Profile, Contact' },
    { name: 'GMV', desc: 'Doanh số 30 ngày từ TikTok Shop' },
    { name: 'Quote', desc: 'Báo giá casting / booking' },
    { name: 'Product', desc: 'Sản phẩm chọn & màu sắc variant' },
    { name: 'Tracking', desc: 'Mã vận đơn bưu cục gửi hàng' },
    { name: 'Post data', desc: 'Lịch Air dự kiến & thực tế' }
  ]);

  const [appToSheetFields] = useState([
    { name: 'Booking Status', desc: 'Trạng thái chuyển đổi (Đang booking / Đã chốt)' },
    { name: 'Contacted Date', desc: 'Ngày giờ nhân sự đã gửi tin nhắn' },
    { name: 'Reply Status', desc: 'Quan tâm / Từ chối / Chờ duyệt' },
    { name: 'Accepted', desc: 'KOC đã đồng ý nhận sample & ký cast' },
    { name: 'Tracking Updated', desc: 'Cập nhật mã vận đơn khi kho xuất' },
    { name: 'Posted', desc: 'Xác nhận video đã lên sóng' },
    { name: 'Published URL', desc: 'Đường link video thực tế & Code Ads' },
    { name: 'Notes', desc: 'Ghi chú duyệt từ Leader & Admin' }
  ]);

  return (
    <div className="rounded-2xl border border-rose-200/90 bg-gradient-to-br from-white via-rose-50/30 to-purple-50/20 p-6 shadow-xs space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-rose-100/70 pb-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 via-pink-500 to-purple-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <ArrowRightLeft className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Kiến Trúc Đồng Bộ Hai Chiều (Two-Way Sync Engine)
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                Live Concept
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-xl">
              Cơ chế đồng bộ 2 chiều đảm bảo dữ liệu luôn nhất quán giữa Google Sheet nội bộ và CreatorFlow mà không cần nhập liệu thủ công lặp lại.
            </p>
          </div>
        </div>

        {/* Sync Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-600 font-medium">Tự động sync:</span>
            <button
              onClick={() => setAutoSync(!autoSync)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                autoSync ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  autoSync ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            onClick={onSyncAll}
            className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Kích Hoạt Sync Ngay</span>
          </button>
        </div>
      </div>

      {/* Two-Way Flow Diagram */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: SHEET -> APP */}
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>FROM SHEET TO APP</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-200 text-emerald-900">
              Inbound (Nhận dữ liệu)
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            Dữ liệu khởi tạo hoặc cập nhật từ file Google Sheet gốc sẽ được tự động đổ về Booking OS:
          </p>

          <div className="space-y-1.5 pt-1">
            {sheetToAppFields.map((f, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2 rounded-lg bg-white border border-emerald-100 text-xs"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="font-bold text-slate-800">{f.name}</span>
                </div>
                <span className="text-[11px] text-slate-500 truncate max-w-xs">{f.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: APP -> SHEET */}
        <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-purple-950">
              <Database className="w-4 h-4 text-purple-600" />
              <span>FROM APP TO SHEET</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-200 text-purple-900">
              Outbound (Đẩy ngược lại)
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            Mọi thao tác của team Booking (Gửi tin, Phản hồi, Vận đơn, Duyệt bài, Link Air) tự động ghi đè ngược về Sheet:
          </p>

          <div className="space-y-1.5 pt-1">
            {appToSheetFields.map((f, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2 rounded-lg bg-white border border-purple-100 text-xs"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  <span className="font-bold text-slate-800">{f.name}</span>
                </div>
                <span className="text-[11px] text-slate-500 truncate max-w-xs">{f.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Info Footnote */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>
            Hệ thống áp dụng cơ chế <strong>Conflict Resolution</strong>: Dữ liệu vận đơn và link bài Air từ App luôn ưu tiên ghi đè để bảo toàn tính thời sự.
          </span>
        </div>
        <button
          onClick={onOpenSheetModal}
          className="text-xs font-bold text-rose-700 hover:underline cursor-pointer shrink-0 ml-2"
        >
          Cấu hình chi tiết Google Sheet →
        </button>
      </div>
    </div>
  );
};
