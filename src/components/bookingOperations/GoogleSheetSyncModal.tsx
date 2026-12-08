import React, { useState } from 'react';
import {
  FileSpreadsheet,
  RefreshCw,
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Save,
  Layers,
  ArrowDownToLine,
  ArrowUpFromLine,
  X,
  Link,
  Database,
  Table
} from 'lucide-react';
import { DEFAULT_GOOGLE_SHEET_MAPPINGS, DEFAULT_GOOGLE_SHEET_CONFIG } from '../../data/mockBookingOperations';
import { googleSheetSyncService } from '../../services/googleSheetSyncService';

interface GoogleSheetSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPullFromSheet: () => Promise<void>;
  onPushToSheet: () => Promise<void>;
  needsSyncCount: number;
  totalCount: number;
  lastSyncTime?: string;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const GoogleSheetSyncModal: React.FC<GoogleSheetSyncModalProps> = ({
  isOpen,
  onClose,
  onPullFromSheet,
  onPushToSheet,
  needsSyncCount,
  totalCount,
  lastSyncTime,
  onShowToast
}) => {
  const currentConfig = googleSheetSyncService.getConfig();
  const [sheetUrl, setSheetUrl] = useState(currentConfig.sheetUrl);
  const [sheetName, setSheetName] = useState(currentConfig.sheetName);
  const [tabName, setTabName] = useState(currentConfig.tabName);
  const [activeTab, setActiveTab] = useState<'sync' | 'mapping' | 'settings'>('sync');
  const [isPulling, setIsPulling] = useState(false);
  const [isPushing, setIsPushing] = useState(false);

  if (!isOpen) return null;

  const handleSaveConfig = () => {
    googleSheetSyncService.updateConfig({
      sheetUrl,
      sheetName,
      tabName
    });
    onShowToast('Đã lưu cấu hình Google Sheet', 'Cập nhật URL bảng tính và mapping thành công', 'success');
  };

  const handlePull = async () => {
    setIsPulling(true);
    try {
      await onPullFromSheet();
    } finally {
      setIsPulling(false);
    }
  };

  const handlePush = async () => {
    setIsPushing(true);
    try {
      await onPushToSheet();
    } finally {
      setIsPushing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-rose-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-rose-600 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-inner">
              <FileSpreadsheet className="w-6 h-6 text-emerald-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base">Google Sheet Sync Center</h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white">
                  Two-Way 2 Chiều
                </span>
              </div>
              <p className="text-xs text-emerald-100 mt-0.5">
                Đồng bộ hai chiều dữ liệu Booking Operations với Google Sheet nội bộ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-rose-100/80 px-6 bg-rose-50/20 text-xs font-semibold shrink-0">
          <button
            onClick={() => setActiveTab('sync')}
            className={`py-3 px-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'sync'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Đồng bộ (2-Way Sync)
          </button>
          <button
            onClick={() => setActiveTab('mapping')}
            className={`py-3 px-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'mapping'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            Mapping Profile (25 Cột)
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`py-3 px-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'settings'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Link className="w-3.5 h-3.5" />
            Cấu hình liên kết Sheet
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'sync' && (
            <div className="space-y-5">
              {/* Status Overview Card */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-slate-50 to-rose-50/40 border border-rose-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-bold text-slate-900">
                      Google Sheet: {sheetName} ({tabName})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                    <span>Lần đồng bộ gần nhất:</span>
                    <strong className="text-slate-800">{lastSyncTime || '28/09/2026 12:10'}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={sheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                  >
                    <span>Mở Sheet</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Two Direction Sync Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. SHEET -> APP */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 transition-all shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <ArrowDownToLine className="w-4 h-4" />
                    </div>
                    <div>
                      <div>SHEET → APP</div>
                      <div className="text-[10px] text-slate-400 font-normal">Kéo dữ liệu mới từ Sheet</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Đọc dữ liệu cập nhật từ Google Sheet nội bộ, tự động khớp record qua <strong className="text-slate-800">bookingRecordId</strong> hoặc <strong className="text-slate-800">creatorId + campaign/product</strong> để tránh trùng lặp.
                  </p>
                  <button
                    onClick={handlePull}
                    disabled={isPulling}
                    className="w-full py-2 px-3 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isPulling ? 'animate-spin' : ''}`} />
                    <span>{isPulling ? 'Đang đọc Sheet...' : '[ Đồng bộ từ Google Sheet ]'}</span>
                  </button>
                </div>

                {/* 2. APP -> SHEET */}
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/20 hover:border-rose-300 transition-all shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                        <ArrowUpFromLine className="w-4 h-4" />
                      </div>
                      <div>
                        <div>APP → SHEET</div>
                        <div className="text-[10px] text-slate-400 font-normal">Đẩy thay đổi lên Sheet</div>
                      </div>
                    </div>
                    {needsSyncCount > 0 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                        {needsSyncCount} chờ sync
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Cập nhật các bản ghi vừa chỉnh sửa trên hệ thống lên các dòng tương ứng trên Google Sheet, giữ nguyên cấu trúc cột của team nội bộ.
                  </p>
                  <button
                    onClick={handlePush}
                    disabled={isPushing}
                    className="w-full py-2 px-3 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs shadow-rose-200 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isPushing ? 'animate-spin' : ''}`} />
                    <span>{isPushing ? 'Đang đẩy lên Sheet...' : '[ Sync Google Sheet ]'}</span>
                  </button>
                </div>
              </div>

              {/* Sync Integrity Notice */}
              <div className="p-3.5 rounded-xl bg-purple-50/50 border border-purple-100 flex items-start gap-2.5 text-xs text-purple-900">
                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="font-semibold">Cơ chế bảo vệ dữ liệu (Conflict Detection):</strong> Nếu cùng một trường bị sửa đổi ở cả App và Google Sheet sau lần sync cuối, hệ thống sẽ mở modal giải quyết xung đột để bạn chủ động chọn giữ dữ liệu bên nào, tuyệt đối không tự ý ghi đè.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mapping' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Profile: <strong className="text-slate-800">Booking Operations Standard Mapping</strong></span>
                <span className="text-[11px] text-slate-400">25 trường thông tin</span>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
                      <th className="py-2.5 px-3">Field Hệ Thống (App)</th>
                      <th className="py-2.5 px-3">Chiều mapping</th>
                      <th className="py-2.5 px-3">Cột Google Sheet</th>
                      <th className="py-2.5 px-3">Mô tả</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {Object.entries(DEFAULT_GOOGLE_SHEET_MAPPINGS).map(([sysKey, mapping]) => (
                      <tr key={sysKey} className="hover:bg-rose-50/30 transition-colors">
                        <td className="py-2 px-3 font-mono font-medium text-rose-700">{sysKey}</td>
                        <td className="py-2 px-3 text-slate-400">
                          <ArrowRightLeft className="w-3 h-3 text-slate-400" />
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-800 bg-emerald-50/30">
                          {mapping.sheetHeader}
                        </td>
                        <td className="py-2 px-3 text-slate-500">{mapping.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Đường dẫn Google Sheet (Spreadsheet URL)
                </label>
                <input
                  type="text"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                />
                {(() => {
                  const { spreadsheetId, gid } = googleSheetSyncService.parseUrl(sheetUrl);
                  return (
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 font-mono text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        Spreadsheet ID: {spreadsheetId || '—'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                        gid: {gid || 'Không có trong URL (mặc định tab 1)'}
                      </span>
                    </div>
                  );
                })()}
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Sheet nội bộ hiện tại dùng để theo dõi toàn bộ quá trình booking của team
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Tên Sheet / Sổ tính
                  </label>
                  <input
                    type="text"
                    value={sheetName}
                    onChange={(e) => setSheetName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Tên Tab (Worksheet)
                  </label>
                  <input
                    type="text"
                    value={tabName}
                    onChange={(e) => setTabName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 leading-relaxed text-[11px]">
                <strong className="text-slate-800">Quyền kết nối:</strong> Thiết kế chuẩn kiến trúc mở sẵn sàng tích hợp Google Sheets API qua service account hoặc backend token. Tuyệt đối không lưu OAuth token nhạy cảm trong client frontend.
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={handleSaveConfig}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Lưu cấu hình</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Google Sheet Sync Engine sẵn sàng • {totalCount} records</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
