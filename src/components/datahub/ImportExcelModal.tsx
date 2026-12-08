import React, { useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  SlidersHorizontal,
  Check,
  Download,
  FileText,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Send,
  Database
} from 'lucide-react';
import {
  ColumnMappingItem,
  ImportPreviewRow,
  MOCK_COLUMN_MAPPINGS,
  MOCK_IMPORT_PREVIEW_ROWS
} from '../../data/mockDataHub';

interface ImportExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (count: number, duplicateAction: string) => void;
  onNavigateToKalodata?: () => void;
  onNavigateToOutreach?: () => void;
}

const SYSTEM_FIELDS_OPTIONS = [
  'Ignore',
  'Owner',
  'Creator ID',
  'Creator URL',
  'Creator Info',
  'GMV',
  'Quote',
  'Casting Date',
  'Booking Quantity',
  'Product',
  'Variant',
  'Tracking Code',
  'Shipping Date',
  'Received Date',
  'Planned Post Date',
  'Actual Post Date',
  'Published Content URL',
  'Ads Code',
  'Leader Approval',
  'Leader Note'
];

export const ImportExcelModal: React.FC<ImportExcelModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  onNavigateToKalodata,
  onNavigateToOutreach
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: string; rowsCount: number } | null>({
    name: 'KOC_Booking_Master_Sep2026.xlsx',
    size: '148 KB',
    rowsCount: 180
  });
  const [mappings, setMappings] = useState<ColumnMappingItem[]>(MOCK_COLUMN_MAPPINGS);
  const [duplicateOption, setDuplicateOption] = useState<'update' | 'skip' | 'create_new'>('update');
  const [filterPreviewStatus, setFilterPreviewStatus] = useState<string>('all');
  const [isImporting, setIsImporting] = useState(false);
  const [importCompleted, setImportCompleted] = useState(false);
  const [importProgress, setImportProgress] = useState(0);

  if (!isOpen) return null;

  const handleFieldChange = (fileField: string, newSystemField: string) => {
    setMappings((prev) =>
      prev.map((item) =>
        item.fileField === fileField
          ? {
              ...item,
              systemField: newSystemField,
              status: newSystemField === 'Ignore' ? 'ignored' : 'matched'
            }
          : item
      )
    );
  };

  const handleResetMapping = () => {
    setMappings(MOCK_COLUMN_MAPPINGS);
  };

  const handleStartImport = () => {
    setIsImporting(true);
    setImportProgress(10);
    const t1 = setTimeout(() => setImportProgress(45), 400);
    const t2 = setTimeout(() => setImportProgress(85), 900);
    const t3 = setTimeout(() => {
      setImportProgress(100);
      setIsImporting(false);
      setImportCompleted(true);
      onImportSuccess(180, duplicateOption);
    }, 1400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  };

  const filteredPreviewRows = MOCK_IMPORT_PREVIEW_ROWS.filter((r) => {
    if (filterPreviewStatus === 'all') return true;
    return r.status === filterPreviewStatus;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50">
      <div className="bg-white rounded-2xl border border-rose-100 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-rose-100/80 bg-gradient-to-r from-rose-50/80 via-purple-50/40 to-pink-50/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Import File Excel / CSV
                </h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                  .xlsx / .csv
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Quy trình 4 bước: Tải tệp → Map cột → Xem trước & Kiểm tra → Xử lý trùng & Import
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Progress Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 shrink-0">
          <div className="grid grid-cols-4 gap-2">
            {[
              { step: 1, title: '1. Upload Tệp', desc: 'Chọn .xlsx hoặc .csv' },
              { step: 2, title: '2. Mapping Cột', desc: 'Ghép nối trường dữ liệu' },
              { step: 3, title: '3. Xem Trước (Preview)', desc: 'Kiểm tra tính hợp lệ' },
              { step: 4, title: '4. Xử Lý Trùng & Import', desc: 'Update / Skip / Create' }
            ].map((s) => {
              const isCurrent = currentStep === s.step;
              const isDone = currentStep > s.step;
              return (
                <div
                  key={s.step}
                  onClick={() => {
                    if (!isImporting && !importCompleted && s.step <= currentStep) {
                      setCurrentStep(s.step as any);
                    }
                  }}
                  className={`flex items-center gap-2.5 p-2 rounded-xl transition-all ${
                    isCurrent
                      ? 'bg-white shadow-2xs border border-rose-200 text-rose-900'
                      : isDone
                      ? 'bg-emerald-50/70 border border-emerald-200/80 text-emerald-800 cursor-pointer'
                      : 'bg-transparent text-slate-400 opacity-70'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      isDone
                        ? 'bg-emerald-500 text-white'
                        : isCurrent
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.step}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{s.title}</div>
                    <div className="text-[10px] text-slate-500 truncate hidden sm:block">
                      {s.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Body Content by Step */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 space-y-5">
          
          {/* STEP 1: UPLOAD */}
          {currentStep === 1 && (
            <div className="space-y-5 animate-in fade-in-50">
              <div className="border-2 border-dashed border-rose-200 hover:border-rose-400 bg-rose-50/30 hover:bg-rose-50/60 rounded-2xl p-8 text-center transition-all">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-white shadow-xs border border-rose-200 flex items-center justify-center text-rose-600 mb-3">
                  <Upload className="w-7 h-7" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  Kéo thả file Excel hoặc click để tải lên
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Định dạng hỗ trợ: <strong>.xlsx</strong>, <strong>.csv</strong> (Dung lượng tối đa: 25MB)
                </p>

                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile({
                        name: 'KOC_Booking_Master_Sep2026.xlsx',
                        size: '148 KB',
                        rowsCount: 180
                      });
                    }}
                    className="px-4 py-2 text-xs font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Chọn tệp từ máy tính
                  </button>
                  <button
                    type="button"
                    className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải file template chuẩn (.xlsx)</span>
                  </button>
                </div>
              </div>

              {/* Selected File Card */}
              {selectedFile && (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <span>{selectedFile.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-200 text-emerald-800 text-[10px] font-semibold">
                          Sẵn sàng
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {selectedFile.size} • <strong>{selectedFile.rowsCount} dòng dữ liệu</strong> • Sheet: "Booking_KOC_Q3"
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(2)}
                      className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Tiếp tục sang Map Cột</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Tips */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 text-xs text-slate-600 space-y-1.5">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-slate-500" />
                  Mẹo cấu trúc file chuẩn:
                </div>
                <p>
                  • Cột bắt buộc nên có: <strong>ID nhà sáng tạo</strong> hoặc <strong>Link Creator</strong> để nhận diện trùng lặp.
                </p>
                <p>
                  • Định dạng ngày: <strong>DD/MM/YYYY</strong> (ví dụ: 24/09/2026).
                </p>
                <p>
                  • Tiền tệ: Có thể viết 145.000.000 hoặc 145000000, hệ thống tự động chuẩn hoá.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2: COLUMN MAPPING */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in-50">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    BẢNG GHÉP NỐI CỘT DỮ LIỆU (COLUMN MAPPING)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Hệ thống đã tự động nhận diện <strong>19/20 trường dữ liệu</strong>. Bạn có thể thay đổi bất kỳ trường nào.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetMapping}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tự động nhận diện lại</span>
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] z-10">
                    <tr>
                      <th className="p-3">Cột trong File Excel</th>
                      <th className="p-3">Giá trị mẫu dòng đầu</th>
                      <th className="p-3">Trường dữ liệu Hệ Thống (System Field)</th>
                      <th className="p-3 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mappings.map((item, idx) => (
                      <tr
                        key={idx}
                        className={`hover:bg-rose-50/30 transition-colors ${
                          item.systemField === 'Ignore' ? 'bg-slate-50/50 opacity-65' : ''
                        }`}
                      >
                        <td className="p-3 font-semibold text-slate-800">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] text-slate-400 w-5">
                              #{idx + 1}
                            </span>
                            <span>{item.fileField}</span>
                          </div>
                        </td>
                        <td className="p-3 text-slate-500 font-mono text-[11px] max-w-xs truncate">
                          {item.sampleValue}
                        </td>
                        <td className="p-3">
                          <select
                            value={item.systemField}
                            onChange={(e) => handleFieldChange(item.fileField, e.target.value)}
                            className={`w-full text-xs font-semibold rounded-lg px-2.5 py-1.5 border transition-all cursor-pointer ${
                              item.systemField === 'Ignore'
                                ? 'bg-slate-100 border-slate-200 text-slate-500'
                                : 'bg-white border-rose-200 text-rose-950 focus:border-rose-500 focus:ring-1 focus:ring-rose-400'
                            }`}
                          >
                            {SYSTEM_FIELDS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt === 'Ignore' ? '✕ Bỏ qua (Ignore)' : `➔ ${opt}`}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3 text-center">
                          {item.systemField === 'Ignore' ? (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-200 text-slate-600">
                              Bỏ qua
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded bg-emerald-100 text-emerald-800">
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>Đã map</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 3: DATA PREVIEW */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in-50">
              {/* Metrics bar */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center">
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[10px] text-slate-500 font-bold uppercase">Tổng Record</div>
                  <div className="text-base font-extrabold text-slate-900">180</div>
                </div>
                <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70">
                  <div className="text-[10px] text-emerald-700 font-bold uppercase">Hợp Lệ</div>
                  <div className="text-base font-extrabold text-emerald-700">154</div>
                </div>
                <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/70">
                  <div className="text-[10px] text-amber-700 font-bold uppercase">Trùng ID</div>
                  <div className="text-base font-extrabold text-amber-700">18</div>
                </div>
                <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/70">
                  <div className="text-[10px] text-rose-700 font-bold uppercase">Thiếu ID</div>
                  <div className="text-base font-extrabold text-rose-700">3</div>
                </div>
                <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/70">
                  <div className="text-[10px] text-rose-700 font-bold uppercase">Thiếu Contact</div>
                  <div className="text-base font-extrabold text-rose-700">5</div>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-100">
                  <div className="text-[10px] text-slate-600 font-bold uppercase">Thiếu GMV</div>
                  <div className="text-base font-extrabold text-slate-700">12</div>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto text-xs">
                  {[
                    { id: 'all', label: 'Tất cả xem trước (12 dòng)' },
                    { id: 'valid', label: 'Chỉ dòng Hợp Lệ (8)' },
                    { id: 'duplicate', label: 'Chỉ dòng Trùng ID (2)' },
                    { id: 'missing_contact', label: 'Thiếu Contact (1)' },
                    { id: 'missing_id', label: 'Thiếu Creator ID (1)' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setFilterPreviewStatus(tab.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${
                        filterPreviewStatus === tab.id
                          ? 'bg-rose-500 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400">
                  Hiển thị mẫu 12/180 dòng
                </span>
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[380px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] z-10">
                    <tr>
                      <th className="p-2.5 w-10 text-center">#</th>
                      <th className="p-2.5">Creator ID</th>
                      <th className="p-2.5">Tên / Username</th>
                      <th className="p-2.5">Thông tin liên hệ</th>
                      <th className="p-2.5">GMV 30 Days</th>
                      <th className="p-2.5">Sản phẩm</th>
                      <th className="p-2.5">Mã vận đơn</th>
                      <th className="p-2.5 text-center">Trạng thái dòng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPreviewRows.map((r) => (
                      <tr key={r.rowNum} className="hover:bg-rose-50/40">
                        <td className="p-2.5 text-center text-slate-400 font-mono text-[10px]">
                          {r.rowNum}
                        </td>
                        <td className="p-2.5 font-mono text-[11px]">
                          {r.creatorId ? (
                            <span className="font-semibold text-slate-800">{r.creatorId}</span>
                          ) : (
                            <span className="text-rose-500 font-bold italic">Chưa có ID</span>
                          )}
                        </td>
                        <td className="p-2.5">
                          <div className="font-bold text-slate-900">{r.creatorName}</div>
                          <div className="text-[11px] text-slate-500">{r.username}</div>
                        </td>
                        <td className="p-2.5 text-slate-600">
                          {r.contact !== '—' ? (
                            r.contact
                          ) : (
                            <span className="text-rose-500 italic">Trống</span>
                          )}
                        </td>
                        <td className="p-2.5 font-semibold text-slate-800">
                          {r.gmv !== '—' ? r.gmv : <span className="text-slate-400 italic">Chưa có</span>}
                        </td>
                        <td className="p-2.5 text-slate-700">{r.product}</td>
                        <td className="p-2.5 font-mono text-[11px] text-slate-600">{r.trackingCode}</td>
                        <td className="p-2.5 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === 'valid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'duplicate'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {r.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 4: DUPLICATE HANDLING & IMPORT */}
          {currentStep === 4 && (
            <div className="space-y-5 animate-in fade-in-50">
              {!importCompleted ? (
                <>
                  <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/60 via-rose-50/30 to-white p-5 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                      <h4 className="text-sm font-bold text-slate-900">
                        Phát hiện 18 Creator ID đã tồn tại trong hệ thống
                      </h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Lựa chọn hành vi xử lý khi gặp bản ghi trùng lặp (dựa trên Creator ID / TikTok Handle):
                    </p>

                    {/* Duplicate Options */}
                    <div className="space-y-2 pt-1">
                      {[
                        {
                          id: 'update',
                          title: 'Update existing creator (Khuyến nghị)',
                          desc: 'Cập nhật lại thông tin mới nhất: GMV, Báo giá, Sản phẩm, Mã vận đơn, Ngày Air cho 18 creator đã có.',
                          badge: 'Mặc định'
                        },
                        {
                          id: 'skip',
                          title: 'Skip duplicate records',
                          desc: 'Bỏ qua 18 bản ghi bị trùng lặp, chỉ import 162 creator mới.',
                          badge: 'An toàn'
                        },
                        {
                          id: 'create_new',
                          title: 'Create new records',
                          desc: 'Tạo thêm bản ghi mới riêng biệt (có thể tạo ra creator trùng tên).',
                          badge: 'Cẩn trọng'
                        }
                      ].map((opt) => (
                        <label
                          key={opt.id}
                          className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                            duplicateOption === opt.id
                              ? 'border-rose-400 bg-white shadow-xs ring-1 ring-rose-300'
                              : 'border-slate-200 hover:border-slate-300 bg-white/70'
                          }`}
                        >
                          <input
                            type="radio"
                            name="dupOption"
                            value={opt.id}
                            checked={duplicateOption === opt.id}
                            onChange={() => setDuplicateOption(opt.id as any)}
                            className="mt-0.5 text-rose-600 focus:ring-rose-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">{opt.title}</span>
                              <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-slate-100 text-slate-600">
                                {opt.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Clarification of records to update */}
                  {duplicateOption === 'update' && (
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-2">
                      <div className="font-bold text-slate-800">
                        Ví dụ bản ghi sẽ được cập nhật tự động:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2 rounded bg-white border border-slate-200">
                          <span className="font-semibold text-rose-700">@linh.chaau (koc-001):</span>
                          <span className="text-slate-500 ml-1">
                            Cập nhật Tracking Code: <code>GHN-88392104-VN</code>, Ngày Air: <code>22/09/2026</code>
                          </span>
                        </div>
                        <div className="p-2 rounded bg-white border border-slate-200">
                          <span className="font-semibold text-rose-700">@namtravels (koc-002):</span>
                          <span className="text-slate-500 ml-1">
                            Cập nhật GMV: <code>210.000.000 ₫</code>, Sản phẩm: <code>STARGO DIXON</code>
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Progress Indicator when running */}
                  {isImporting && (
                    <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/60 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-rose-900">
                        <span className="flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-rose-600" />
                          <span>Đang xử lý import 180 records...</span>
                        </span>
                        <span>{importProgress}%</span>
                      </div>
                      <div className="w-full bg-rose-200/80 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-rose-500 to-purple-600 h-2.5 rounded-full transition-all duration-300"
                          style={{ width: `${importProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Import Success State */
                <div className="py-8 px-4 text-center space-y-4 animate-in zoom-in-95">
                  <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-xs">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Import Dữ Liệu Thành Công!
                    </h3>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Đã xử lý xong <strong>180 records</strong> từ tệp{' '}
                      <code>KOC_Booking_Master_Sep2026.xlsx</code>.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <div>
                      Hợp lệ mới: <strong>162</strong>
                    </div>
                    <div className="w-px h-4 bg-slate-300" />
                    <div>
                      Đã cập nhật (Updated): <strong>18</strong>
                    </div>
                    <div className="w-px h-4 bg-slate-300" />
                    <div>
                      Lỗi bỏ qua: <strong>0</strong>
                    </div>
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onNavigateToKalodata) onNavigateToKalodata();
                      }}
                      className="px-4 py-2.5 text-xs font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 border border-purple-300 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      <span>Sang bước 2: Kalodata Enrichment</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onNavigateToOutreach) onNavigateToOutreach();
                      }}
                      className="px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>Chuyển sang Hàng đợi Outreach</span>
                    </button>

                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl transition-colors cursor-pointer"
                    >
                      Hoàn tất & Đóng
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {!importCompleted && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => {
                if (currentStep > 1) {
                  setCurrentStep((currentStep - 1) as any);
                } else {
                  onClose();
                }
              }}
              disabled={isImporting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{currentStep === 1 ? 'Hủy' : 'Quay lại'}</span>
            </button>

            <div className="flex items-center gap-2">
              {currentStep < 4 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((currentStep + 1) as any)}
                  className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {currentStep === 1
                      ? 'Tiếp tục: Map Cột'
                      : currentStep === 2
                      ? 'Tiếp tục: Xem Trước'
                      : 'Tiếp tục: Xử lý Trùng'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartImport}
                  disabled={isImporting}
                  className="px-6 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 hover:opacity-95 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Database className="w-4 h-4" />
                  <span>{isImporting ? 'Đang Import...' : 'Tiến hành Import 180 records'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
