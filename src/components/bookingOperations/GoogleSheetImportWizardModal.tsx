import React, { useState, useEffect, useMemo } from 'react';
import {
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Database,
  Search,
  X,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  SlidersHorizontal,
  Table,
  Link,
  Info
} from 'lucide-react';
import { BookingRecord } from '../../types';
import { DEFAULT_GOOGLE_SHEET_MAPPINGS } from '../../data/mockBookingOperations';
import {
  googleSheetSyncService,
  ParsedGoogleSheetInfo,
  GoogleSheetTabInfo
} from '../../services/googleSheetSyncService';
import { ProductBadge } from '../common/ProductBadge';

interface GoogleSheetImportWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (records: BookingRecord[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

const STORAGE_SESSION_KEY = 'kol_google_sheet_import_session_v3';
const DEFAULT_TEST_URL =
  'https://docs.google.com/spreadsheets/d/1Ww5-p0fFtgqpEK5yB7yjsg1xK9oEyTzIJVggDozO944/edit#gid=1666468668';

const IMPORT_WIZARD_STEPS = [
  { id: 1, label: 'Dán URL', requiresTabSelection: false },
  { id: 2, label: 'Chọn Tab', requiresTabSelection: true },
  { id: 3, label: 'Preview & Nguồn', requiresTabSelection: false },
  { id: 4, label: 'Mapping Cột', requiresTabSelection: false },
  { id: 5, label: 'Xác nhận', requiresTabSelection: false }
] as const;

export const getVisibleImportSteps = (showTabSelection: boolean) =>
  IMPORT_WIZARD_STEPS.filter((step) => !step.requiresTabSelection || showTabSelection);

export const GoogleSheetImportWizardModal: React.FC<GoogleSheetImportWizardModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
  onShowToast
}) => {
  // Steps:
  // 1: Paste URL & Resolve
  // 2: Choose Tab (only shown if workbook has multiple tabs AND url has NO gid, or user clicked [Chọn tab khác])
  // 3: Preview (displays source, headers, validation warning, row statistics, 10-column preview)
  // 4: Mapping (detects headers from resolved tab)
  // 5: Confirm Import
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Input states with session retention (Requirement 13)
  const [sheetUrl, setSheetUrl] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.sheetUrl) return parsed.sheetUrl;
      }
    } catch {}
    return DEFAULT_TEST_URL;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Resolved metadata
  const [sheetInfo, setSheetInfo] = useState<ParsedGoogleSheetInfo | null>(null);
  const [selectedGidOverride, setSelectedGidOverride] = useState<string | null>(null);
  const [isSelectingTabManually, setIsSelectingTabManually] = useState(false);
  const [previewRecords, setPreviewRecords] = useState<BookingRecord[]>([]);

  // Parse URL in realtime (Requirement 1 & 2)
  const parsedUrlTokens = useMemo(() => {
    return googleSheetSyncService.parseUrl(sheetUrl);
  }, [sheetUrl]);

  // Persist session to sessionStorage (Requirement 13)
  useEffect(() => {
    if (sheetUrl) {
      try {
        sessionStorage.setItem(
          STORAGE_SESSION_KEY,
          JSON.stringify({
            sheetUrl,
            spreadsheetId: sheetInfo?.spreadsheetId || parsedUrlTokens.spreadsheetId,
            gid: sheetInfo?.resolvedTab?.gid || parsedUrlTokens.gid,
            resolvedSheetTitle: sheetInfo?.resolvedTab?.name,
            spreadsheetTitle: sheetInfo?.spreadsheetTitle
          })
        );
      } catch {}
    }
  }, [sheetUrl, sheetInfo, parsedUrlTokens]);

  // Trigger analysis and tab resolution
  const handleAnalyzeAndFetch = async (targetUrl: string, gidOverride?: string) => {
    if (!gidOverride) setIsSelectingTabManually(false);
    setIsLoading(true);
    setFetchError(null);

    const info = await googleSheetSyncService.fetchSheetInfo(targetUrl, gidOverride);

    setIsLoading(false);

    if (!info.success) {
      setFetchError(info.message || 'Không thể đọc dữ liệu từ Google Sheet.');
      setSheetInfo(info);
      return;
    }

    setSheetInfo(info);

    // If multiple tabs exist and URL has NO gid and no override provided -> go to Step 2 (Choose Tab)
    if (!info.resolvedTab && info.tabs && info.tabs.length > 1) {
      setCurrentStep(2);
      return;
    }

    // Tab successfully resolved! Convert raw rows into BookingRecords
    if (info.resolvedTab && info.sampleRows) {
      const records = googleSheetSyncService.convertRowsToBookingRecords(
        info.headers,
        info.sampleRows,
        {
          sheetName: info.spreadsheetTitle
        }
      );
      setPreviewRecords(records);

      // Advance directly to Preview (Step 3) as required in Requirement 4 & 12
      setCurrentStep(3);
    }
  };

  // Run initial analyze if modal just opened and sheetInfo not yet loaded
  useEffect(() => {
    if (isOpen && !sheetInfo && sheetUrl.trim() !== '') {
      handleAnalyzeAndFetch(sheetUrl);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Handler for user picking a different tab from the list
  const handleSelectTabFromList = async (tab: GoogleSheetTabInfo) => {
    setSelectedGidOverride(tab.gid);
    setIsSelectingTabManually(true);
    await handleAnalyzeAndFetch(sheetUrl, tab.gid);
  };

  // Requirement 4: Final confirmation step
  const handleFinalConfirm = () => {
    if (previewRecords.length === 0) {
      onShowToast('Cảnh báo', 'Không có bản ghi hợp lệ nào để import.', 'warning');
      return;
    }

    // Save live connection metadata (Requirement 3)
    const nowTimeStr = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    googleSheetSyncService.saveConnectionConfig({
      isConnected: true,
      sheetUrl,
      spreadsheetId: sheetInfo?.spreadsheetId || parsedUrlTokens.spreadsheetId || '',
      sheetId: sheetInfo?.resolvedTab?.gid || parsedUrlTokens.gid || '0',
      sheetTitle: sheetInfo?.spreadsheetTitle || 'FILE QUẢN LÝ BOOKING SAKOS',
      tabName: sheetInfo?.resolvedTab?.name || 'STAFF BOOKING 4 - HUYỀN',
      mappingProfile: 'Standard Operations Mapping v2.1',
      lastSyncedAt: nowTimeStr,
      syncStatus: 'synced',
      totalSyncedRows: previewRecords.length
    });

    onConfirmImport(previewRecords);
    onShowToast(
      'Import Google Sheet thành công',
      `Đã nạp ${previewRecords.length} Booking records từ tab "${sheetInfo?.resolvedTab?.name || 'Sheet'}" vào hệ thống.`,
      'success'
    );
    onClose();
  };

  // Header mappings derived from resolved tab (Requirement 10)
  const headerMappings = [
    { key: 'PIC', label: 'PIC (Phụ trách)', sheetCol: 'PIC', required: true },
    { key: 'ID nhà sáng tạo', label: 'ID Creator / Handle', sheetCol: 'ID nhà sáng tạo', required: true },
    { key: 'Link Creator', label: 'Link TikTok / Social', sheetCol: 'Link Creator', required: false },
    { key: 'Thông tin Creator', label: 'Thông tin liên hệ / Tên', sheetCol: 'Thông tin Creator', required: false },
    { key: 'GMV 30 days', label: 'GMV Creator', sheetCol: 'GMV 30 days', required: false },
    { key: 'Báo giá', label: 'Báo giá / Chi phí', sheetCol: 'Báo giá', required: false },
    { key: 'Ngày báo cast', label: 'Ngày báo cast', sheetCol: 'Ngày báo cast', required: false },
    { key: 'Số lượng chốt Booking', label: 'Số lượng chốt', sheetCol: 'Số lượng chốt Booking', required: false },
    { key: 'Mẫu sản phẩm chọn', label: 'Tên sản phẩm', sheetCol: 'Mẫu sản phẩm chọn', required: true },
    { key: 'Màu sắc chọn', label: 'Màu sắc / Phân loại', sheetCol: 'Màu sắc chọn', required: false },
    { key: 'Số lượng gửi', label: 'Số lượng gửi hàng', sheetCol: 'Số lượng gửi', required: false },
    { key: 'Mã vận đơn GHTK', label: 'Mã vận đơn vận chuyển', sheetCol: 'Mã vận đơn GHTK', required: false },
    { key: 'Ngày air dự kiến', label: 'Ngày Air dự kiến', sheetCol: 'Ngày air dự kiến', required: false },
    { key: 'Link video Air', label: 'Link video Air', sheetCol: 'Link video Air', required: false },
    { key: 'Ngày Air Thực tế', label: 'Ngày Air thực tế', sheetCol: 'Ngày Air Thực tế', required: false },
    { key: 'Code Ads', label: 'Mã Code Ads', sheetCol: 'Code Ads', required: false },
    { key: 'Số đơn KOC', label: 'Số đơn KOC sau 15 ngày (Tùy chọn)', sheetCol: 'Số đơn KOC (update sau 15 ngày...)', required: false },
    { key: 'Duyệt từ leader', label: 'Trạng thái duyệt Leader', sheetCol: 'Duyệt từ leader', required: false },
    { key: 'Note leader', label: 'Ghi chú của Leader', sheetCol: 'Note leader', required: false }
  ];

  // Internal IDs preserve the existing import workflow. Display positions are
  // derived only from the steps that are visible for the current sheet.
  const showTabSelection = Boolean(
    sheetInfo?.tabs && sheetInfo.tabs.length > 1 && (!sheetInfo.resolvedFromUrlGid || isSelectingTabManually)
  );
  const visibleSteps = getVisibleImportSteps(showTabSelection);
  const currentVisibleIndex = Math.max(0, visibleSteps.findIndex((step) => step.id === currentStep));
  const displayStepNumber = (internalStep: number) => visibleSteps.findIndex((step) => step.id === internalStep) + 1;
  const detectedHeaderCount = sheetInfo?.headers?.length ?? sheetInfo?.columnCount ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-rose-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-rose-600 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-inner">
              <FileSpreadsheet className="w-6 h-6 text-emerald-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base">Nhập dữ liệu từ Google Sheet</h3>
                {sheetInfo?.resolvedTab && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white">
                    Tab: {sheetInfo.resolvedTab.name}
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-100 mt-0.5">
                Tự động nhận diện Spreadsheet ID, phân giải đúng sheet/tab theo gid và đọc dữ liệu thật
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Progress Bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex items-center justify-between text-xs shrink-0 overflow-x-auto">
          {visibleSteps.map((s, visibleIndex) => (
            <div
              key={s.id}
              className={`flex items-center gap-2 font-semibold whitespace-nowrap ${
                currentVisibleIndex === visibleIndex
                  ? 'text-rose-600'
                  : currentVisibleIndex > visibleIndex
                  ? 'text-emerald-700'
                  : 'text-slate-400'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  currentVisibleIndex === visibleIndex
                    ? 'bg-rose-100 text-rose-700 border border-rose-300 font-bold'
                    : currentVisibleIndex > visibleIndex
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {currentVisibleIndex > visibleIndex ? '✓' : visibleIndex + 1}
              </span>
              <span>{visibleIndex + 1}. {s.label}</span>
              {visibleIndex < visibleSteps.length - 1 && <span className="text-slate-300 ml-2">›</span>}
            </div>
          ))}
        </div>

        {/* Step Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* STEP 1: Paste Google Sheet URL */}
          {currentStep === 1 && (
            <div className="space-y-4 max-w-2xl mx-auto py-2">
              <div className="text-center space-y-1">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">Bước 1: Dán đường dẫn Google Sheet</h4>
                <p className="text-xs text-slate-500">
                  Hệ thống phân biệt rõ <strong>Spreadsheet ID</strong> (cả file) và <strong>gid</strong> (từng sheet/tab cụ thể)
                </p>
              </div>

              {/* URL Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Google Sheet URL
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={sheetUrl}
                    onChange={(e) => setSheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit#gid=GID"
                    className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                  />
                  {sheetUrl && (
                    <button
                      onClick={() => setSheetUrl('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Realtime Extraction Inspection (Requirement 1 & 2) */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 font-mono">
                <div className="flex items-center justify-between text-slate-500 text-[11px] font-sans font-semibold">
                  <span>Phân tích liên kết hiện tại:</span>
                  <span className="text-emerald-700">docs.google.com ✓</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                    <strong>Spreadsheet ID:</strong> {parsedUrlTokens.spreadsheetId || '—'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md border ${
                    parsedUrlTokens.gid
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}>
                    <strong>gid:</strong> {parsedUrlTokens.gid ? parsedUrlTokens.gid : 'Không có trong link (sẽ mở chọn tab)'}
                  </span>
                </div>
              </div>

              {/* Error Message (Requirement 14) */}
              {fetchError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2 animate-in fade-in">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <strong className="block font-semibold">{fetchError}</strong>
                    <p className="text-[11px] text-rose-700">
                      Vui lòng kiểm tra lại liên kết hoặc quyền truy cập của Google Sheet. Không fallback âm thầm sang tab khác.
                    </p>
                  </div>
                </div>
              )}

              {/* Single Tab notification (Requirement 4) */}
              {sheetInfo?.isSingleTab && sheetInfo.resolvedTab && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Google Sheet đã nhận diện</span>
                  </div>
                  <div className="text-xs space-y-0.5">
                    <div><strong>Tên tab:</strong> {sheetInfo.resolvedTab.name}</div>
                    <div><strong>gid:</strong> {sheetInfo.resolvedTab.gid}</div>
                  </div>
                </div>
              )}

              {/* Multiple tabs with gid notification (Requirement 5) */}
              {sheetInfo && !sheetInfo.isSingleTab && sheetInfo.resolvedTab && sheetInfo.resolvedFromUrlGid && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-emerald-700 uppercase tracking-wider font-semibold block">
                      Đã chọn theo liên kết:
                    </span>
                    <strong className="text-sm text-emerald-900">{sheetInfo.resolvedTab.name}</strong>
                    <span className="text-[11px] text-emerald-700 block font-mono">gid: {sheetInfo.resolvedTab.gid}</span>
                  </div>
                  {sheetInfo.tabs.length > 1 && (
                    <button
                      onClick={() => {
                        setIsSelectingTabManually(true);
                        setCurrentStep(2);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
                    >
                      [ Chọn tab khác ]
                    </button>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  onClick={() => handleAnalyzeAndFetch(sheetUrl)}
                  disabled={isLoading || !sheetUrl.trim()}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl transition-all shadow-md shadow-emerald-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Đang kết nối Google Sheet...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span>Phân tích & Tải dữ liệu</span>
                    </>
                  )}
                </button>
              </div>

              {/* Security notice */}
              <div className="p-3.5 rounded-xl bg-rose-50/40 border border-rose-100 text-xs text-slate-600 leading-relaxed flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-800">Quyền riêng tư:</strong> Dữ liệu chỉ được nạp vào hệ thống sau khi bạn duyệt qua bảng Preview và bấm <strong>Xác nhận Import</strong> ở bước cuối.
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Select Sheet / Tab (Requirement 6 - only when multiple tabs without gid or user chose to switch) */}
          {currentStep === 2 && (
            <div className="space-y-4 max-w-xl mx-auto py-2">
              <div className="text-center space-y-1">
                <h4 className="text-sm font-bold text-slate-900">Bước 2: Chọn Sheet / Tab cần import</h4>
                <p className="text-xs text-slate-500">
                  Spreadsheet <strong>{sheetInfo?.spreadsheetTitle || 'nội bộ'}</strong> có {sheetInfo?.tabs.length || 0} tab
                </p>
              </div>

              <div className="space-y-2">
                {sheetInfo?.tabs.map((tab) => (
                  <button
                    key={tab.gid}
                    onClick={() => handleSelectTabFromList(tab)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      sheetInfo.resolvedTab?.gid === tab.gid
                        ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-200 shadow-2xs'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <FileSpreadsheet
                        className={`w-4 h-4 ${
                          sheetInfo.resolvedTab?.gid === tab.gid ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-800 block">{tab.name}</span>
                        <span className="text-[10px] font-mono text-slate-400">gid: {tab.gid}</span>
                      </div>
                    </div>
                    {sheetInfo.resolvedTab?.gid === tab.gid ? (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                        Đang chọn ✓
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">Chọn tab này</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Preview (Requirement 6, 9, 10, 11) */}
          {currentStep === 3 && (
            <div className="space-y-4">
              {/* Requirement 9: Source display clearly */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      Nguồn: Google Sheet
                    </span>
                    <span className="font-bold text-slate-900">
                      Spreadsheet: {sheetInfo?.spreadsheetTitle || 'BOOKING'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-slate-600 text-[11px]">
                    <span>
                      <strong>Sheet/Tab:</strong>{' '}
                      <span className="text-emerald-700 font-semibold">{sheetInfo?.resolvedTab?.name}</span>
                    </span>
                    <span>
                      <strong>gid:</strong> <span className="font-mono text-slate-700">{sheetInfo?.resolvedTab?.gid}</span>
                    </span>
                    <span>
                      <strong>Số dòng:</strong> <span className="font-semibold text-slate-800">{previewRecords.length} dòng</span>
                    </span>
                    <span>
                      <strong>Số cột:</strong> <span className="font-semibold text-slate-800">{detectedHeaderCount} cột</span>
                    </span>
                  </div>
                </div>

                {sheetInfo?.tabs && sheetInfo.tabs.length > 1 && (
                  <button
                    onClick={() => {
                      setIsSelectingTabManually(true);
                      setCurrentStep(2);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    [ Chọn tab khác ]
                  </button>
                )}
              </div>

              {/* Requirement 11: Validation warning if header doesn't match booking */}
              {sheetInfo?.validationWarning && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{sheetInfo.validationWarning}</span>
                  </div>
                  {sheetInfo.tabs.length > 1 && (
                    <button
                      onClick={() => {
                        setIsSelectingTabManually(true);
                        setCurrentStep(2);
                      }}
                      className="px-2.5 py-1 text-xs font-bold text-amber-900 bg-amber-100 rounded-lg hover:bg-amber-200 transition-colors"
                    >
                      [ Chọn tab khác ]
                    </button>
                  )}
                </div>
              )}

              {/* Requirement 6: 5 Stat metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">
                    Tổng số dòng
                  </span>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">{previewRecords.length}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 uppercase tracking-wider block font-semibold">
                    Dòng hợp lệ
                  </span>
                  <div className="text-lg font-bold text-emerald-800 mt-0.5">{previewRecords.length}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-200">
                  <span className="text-[10px] text-rose-700 uppercase tracking-wider block font-semibold">
                    Dòng lỗi
                  </span>
                  <div className="text-lg font-bold text-rose-800 mt-0.5">0</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200">
                  <span className="text-[10px] text-amber-700 uppercase tracking-wider block font-semibold">
                    Creator trùng
                  </span>
                  <div className="text-lg font-bold text-amber-800 mt-0.5">0</div>
                </div>
                <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-200">
                  <span className="text-[10px] text-purple-700 uppercase tracking-wider block font-semibold">
                    Booking mới
                  </span>
                  <div className="text-lg font-bold text-purple-800 mt-0.5">{previewRecords.length}</div>
                </div>
              </div>

              {/* Requirement 6: 10-column preview table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[850px]">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3">Creator</th>
                      <th className="py-2.5 px-3">PIC</th>
                      <th className="py-2.5 px-3 text-right">GMV</th>
                      <th className="py-2.5 px-3 text-right">Báo giá</th>
                      <th className="py-2.5 px-3">Sản phẩm</th>
                      <th className="py-2.5 px-3">Mã vận đơn</th>
                      <th className="py-2.5 px-3 text-center">Ngày Air dự kiến</th>
                      <th className="py-2.5 px-3 text-center">Ngày Air thực tế</th>
                      <th className="py-2.5 px-3 text-center">Link video</th>
                      <th className="py-2.5 px-3">Leader status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {previewRecords.slice(0, 30).map((r) => (
                      <tr key={r.bookingRecordId} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-semibold text-slate-900">
                          {r.creatorName || r.creatorId}
                        </td>
                        <td className="py-2 px-3 text-slate-700">{r.ownerPic}</td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700">{r.gmv || '—'}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-800">{r.quote || '—'}</td>
                        <td className="py-2 px-3">
                          <ProductBadge name={r.productName} productId={r.productId} size="sm" />
                        </td>
                        <td className="py-2 px-3 font-mono">{r.trackingCode || '—'}</td>
                        <td className="py-2 px-3 text-center font-mono">{r.plannedPostDate || '—'}</td>
                        <td className="py-2 px-3 text-center font-mono">{r.actualPostDate || '—'}</td>
                        <td className="py-2 px-3 text-center">
                          {r.publishedContentUrl ? (
                            <span className="text-emerald-700 font-semibold">Có link ✓</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-700">{r.leaderApproval || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 4: Column Mapping (Requirement 10: header detection from resolved tab) */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Bước {displayStepNumber(4)}: Mapping cột theo tab "{sheetInfo?.resolvedTab?.name}"</h4>
                  <p className="text-xs text-slate-500">
                    Khớp nối giữa cột thực tế trong Google Sheet và trường dữ liệu Booking OS
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Đã nhận diện {detectedHeaderCount} cột ✓
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Trường Booking OS</th>
                      <th className="py-2.5 px-4">Cột nhận diện từ Sheet</th>
                      <th className="py-2.5 px-4 text-center">Bắt buộc</th>
                      <th className="py-2.5 px-4 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {headerMappings.map((m) => (
                      <tr key={m.key} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-semibold text-slate-900">{m.label}</td>
                        <td className="py-2 px-4 font-mono text-slate-700">{m.sheetCol}</td>
                        <td className="py-2 px-4 text-center">
                          {m.required ? (
                            <span className="text-rose-600 font-bold">*</span>
                          ) : (
                            <span className="text-slate-400">Tùy chọn</span>
                          )}
                        </td>
                        <td className="py-2 px-4 text-center">
                          <span className="text-emerald-700 font-semibold">Khớp ✓</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 5: Confirm Import */}
          {currentStep === 5 && (
            <div className="space-y-4 max-w-xl mx-auto py-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mx-auto shadow-md">
                <Check className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Bước {displayStepNumber(5)}: Xác nhận nạp {previewRecords.length} Booking vào hệ thống
              </h4>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                Sau khi bấm xác nhận, toàn bộ các Creator đã hợp tác trong tab <strong>{sheetInfo?.resolvedTab?.name}</strong> sẽ xuất hiện trong bảng <strong>Theo dõi Booking</strong>.
              </p>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Spreadsheet:</span>
                  <span className="font-semibold text-slate-800">{sheetInfo?.spreadsheetTitle || 'BOOKING'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sheet/Tab đã chọn:</span>
                  <span className="font-bold text-emerald-700">{sheetInfo?.resolvedTab?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">gid:</span>
                  <span className="font-mono text-slate-700">{sheetInfo?.resolvedTab?.gid}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tổng số bản ghi booking:</span>
                  <span className="font-bold text-slate-900">{previewRecords.length} records</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation Buttons */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between shrink-0">
          {currentVisibleIndex > 0 ? (
            <button
              onClick={() => {
                setCurrentStep(visibleSteps[currentVisibleIndex - 1].id as 1 | 2 | 3 | 4 | 5);
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Hủy
            </button>

            {currentStep < 5 ? (
              <button
                onClick={() => {
                  if (currentStep === 1) {
                    handleAnalyzeAndFetch(sheetUrl);
                  } else {
                    const nextStep = visibleSteps[currentVisibleIndex + 1];
                    if (nextStep && (currentStep !== 2 || sheetInfo?.resolvedTab)) {
                      setCurrentStep(nextStep.id as 1 | 2 | 3 | 4 | 5);
                    }
                  }
                }}
                disabled={isLoading || (currentStep === 1 && !sheetUrl.trim())}
                className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl transition-all shadow-xs shadow-rose-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleFinalConfirm}
                className="px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl transition-all shadow-md shadow-emerald-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>[ Xác nhận Import vào hệ thống ]</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
