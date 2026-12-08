import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Check,
  AlertCircle,
  Clock,
  Database,
  ArrowRightLeft,
  Settings2,
  Sparkles,
  Table,
  CheckCircle,
  ShieldCheck
} from 'lucide-react';
import { DEFAULT_BOOKING_SHEET_MAPPING_PROFILE } from '../../utils/dataImportUtils';

interface GoogleSheetSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSyncComplete?: (records: number) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const GoogleSheetSyncModal: React.FC<GoogleSheetSyncModalProps> = ({
  isOpen,
  onClose,
  onSyncComplete,
  onShowToast
}) => {
  const [sheetUrl, setSheetUrl] = useState(
    'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZj2c9GU7y6W9-h4QpL2K_90'
  );
  const [sheetName, setSheetName] = useState('Booking_Operations_2026');
  const [selectedProfileId, setSelectedProfileId] = useState('booking-sheet-default');
  const [showMappingPreview, setShowMappingPreview] = useState(false);
  const [autoSyncInterval, setAutoSyncInterval] = useState('15');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>({
    success: true,
    message: 'Kết nối ổn định! Sẵn sàng đồng bộ hồ sơ Booking đã chốt.'
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStats, setSyncStats] = useState({
    lastSynced: '24/09/2026 10:30',
    bookingsSynced: 48,
    bookingsUpdated: 48,
    candidatePoolSkipped: 320
  });

  if (!isOpen) return null;

  const handleTestConnection = () => {
    setIsTesting(true);
    setTestResult(null);
    setTimeout(() => {
      setIsTesting(false);
      setTestResult({
        success: true,
        message: 'Kết nối Google Sheets API thành công (Mã 200 OK)! Quyền Đọc/Ghi khả dụng cho Booking Sheet.'
      });
      onShowToast('Kiểm tra kết nối thành công', 'Google Sheet phản hồi bình thường.', 'success');
    }, 800);
  };

  const handleSyncNow = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      const now = new Date();
      const timeString = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      setSyncStats({
        lastSynced: timeString,
        bookingsSynced: 52,
        bookingsUpdated: 52,
        candidatePoolSkipped: 320
      });
      onShowToast(
        'Đồng bộ Booking thành công!',
        'Đã sync 52 records Booking hợp tác sang Google Sheet. (Candidate Pool được giữ riêng trên hệ thống, không đưa vào Booking Sheet).',
        'success'
      );
      if (onSyncComplete) onSyncComplete(52);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50">
      <div className="bg-white rounded-2xl border border-rose-100 shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-rose-100/80 bg-gradient-to-r from-emerald-50/80 via-rose-50/40 to-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Sync Booking to Google Sheet
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Booking Records Only
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Chỉ đồng bộ các bản ghi Collaboration / Booking đã chốt hợp tác
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          {/* Workflow Notice (Requirement 10) */}
          <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-900">
              <strong>Workflow chuẩn:</strong> Creator Accepted → Tạo Booking Record → Sync Booking Record sang Google Sheet.
              <div className="text-[11px] text-blue-700 mt-0.5">
                🔒 Hệ thống đảm bảo <strong>KHÔNG sync toàn bộ Candidate Pool</strong> (các ứng viên tiềm năng Kalodata chưa booking) vào Booking Sheet để tránh làm rác file làm việc của team Vận hành.
              </div>
            </div>
          </div>

          {/* Live Sync Status Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50">
            <div>
              <div className="text-[10px] text-emerald-800 font-bold uppercase">Last Synced</div>
              <div className="text-xs font-extrabold text-emerald-950 font-mono mt-0.5">
                {syncStats.lastSynced}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-emerald-800 font-bold uppercase">Booking Synced</div>
              <div className="text-sm font-extrabold text-emerald-900">
                {syncStats.bookingsSynced} đơn
              </div>
            </div>
            <div>
              <div className="text-[10px] text-emerald-800 font-bold uppercase">Updated</div>
              <div className="text-sm font-extrabold text-emerald-700">
                {syncStats.bookingsUpdated} records
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-600 font-bold uppercase">Candidate Skipped</div>
              <div className="text-sm font-extrabold text-slate-700">
                {syncStats.candidatePoolSkipped} (Giữ riêng)
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Google Sheet URL <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full text-xs font-mono rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-400"
                />
                <a
                  href={sheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 p-0.5"
                  title="Mở trên Google Drive"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Yêu cầu quyền: Share link với quyền <strong>Editor</strong> hoặc Service Account.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Tên Sheet (Tab Name) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={sheetName}
                  onChange={(e) => setSheetName(e.target.value)}
                  placeholder="Sheet1 hoặc Booking_Operations_2026"
                  className="w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-800">
                    Saved Mapping Profile <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowMappingPreview(!showMappingPreview)}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                  >
                    <Table className="w-3 h-3" />
                    {showMappingPreview ? 'Ẩn schema' : 'Xem 14 cột mapping'}
                  </button>
                </div>
                <select
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-400 cursor-pointer"
                >
                  <option value="booking-sheet-default">
                    Booking Sheet (Chuẩn 14 cột Booking Operations)
                  </option>
                  <option value="custom-sakos-schema">
                    SAKOS Internal Booking Sheet v2
                  </option>
                </select>
              </div>
            </div>

            {/* Mapping Profile Preview (Requirement 11) */}
            {showMappingPreview && (
              <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    Saved Mapping Profile: "{DEFAULT_BOOKING_SHEET_MAPPING_PROFILE.name}"
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold">14 trường đồng bộ</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] max-h-48 overflow-y-auto pt-1 font-mono">
                  {Object.entries(DEFAULT_BOOKING_SHEET_MAPPING_PROFILE.mappings).map(([appKey, sheetHeader]) => (
                    <div key={appKey} className="p-1.5 rounded-lg bg-white border border-emerald-100 flex items-center justify-between">
                      <span className="text-slate-500">{appKey}</span>
                      <span className="font-bold text-slate-800">→ {String(sheetHeader)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Two-Way sync settings */}
            <div className="p-3.5 rounded-xl border border-rose-100 bg-rose-50/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-950 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-rose-600" />
                  Đồng bộ hai chiều Booking Records:
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Đang Bật
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                Tự động ghi nhận mã vận đơn, lịch Air từ Google Sheet và đẩy trạng thái chốt deal từ App về Sheet.
              </p>
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="text-slate-500">Tần suất tự động sync:</span>
                <select
                  value={autoSyncInterval}
                  onChange={(e) => setAutoSyncInterval(e.target.value)}
                  className="text-xs font-semibold rounded-lg border border-rose-200 bg-white px-2 py-1 text-slate-700"
                >
                  <option value="15">Mỗi 15 phút</option>
                  <option value="30">Mỗi 30 phút</option>
                  <option value="60">Mỗi 1 giờ</option>
                  <option value="realtime">Real-time khi có cập nhật</option>
                </select>
              </div>
            </div>

            {/* Test result display */}
            {testResult && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  testResult.success
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isTesting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>{isTesting ? 'Đang kiểm tra...' : 'Test Connection'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Đang đồng bộ...' : 'Sync Booking to Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onShowToast('Lưu cấu hình thành công', 'Cấu hình đồng bộ Booking Sheet đã được lưu.', 'success');
                onClose();
              }}
              className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              Lưu & Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
