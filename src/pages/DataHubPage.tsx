import React, { useState, useEffect } from 'react';
import {
  Database,
  FileSpreadsheet,
  Sparkles,
  Upload,
  RefreshCw,
  Clock,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  Send,
  ExternalLink,
  ChevronRight,
  Layers,
  History,
  ShieldCheck,
  Check,
  Search,
  Filter,
  ArrowRight,
  Download,
  Link,
  Trash2,
  Eye,
  FileText
} from 'lucide-react';
import {
  DataSource,
  NavigationRoute,
  OutreachQueueItem,
  Company,
  ImportSession
} from '../types';
import { KalodataCreator } from '../data/mockDataHub';
import { creatorRepository, importRepository } from '../services/storage';
import { ImportDataWizardModal } from '../components/datahub/ImportDataWizardModal';
import { ImportHistoryDetailModal } from '../components/datahub/ImportHistoryDetailModal';
import { ClearTestDataModal } from '../components/datahub/ClearTestDataModal';
import { KalodataEnrichmentTab } from '../components/datahub/KalodataEnrichmentTab';
import { TwoWaySyncCard } from '../components/datahub/TwoWaySyncCard';
import { DataConnectionControlCenter } from '../components/datahub/DataConnectionControlCenter';
import { generateSampleExcelBuffer } from '../utils/dataImportUtils';
import { kalodataAvatarService, normalizeKalodataCreatorDetail } from '../services/kalodataAvatarService';
import { Creator } from '../types';

interface DataHubPageProps {
  activeCompany?: Company;
  onNavigate: (route: NavigationRoute) => void;
  onReloadCreators?: () => Promise<void>;
  onAddOutreachItems?: (items: OutreachQueueItem[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  onOpenCopilot?: (prompt?: string, contextOverride?: any) => void;
  creators?: Creator[];
}

export const DataHubPage: React.FC<DataHubPageProps> = ({
  activeCompany = { id: 'travel-gear', name: 'STARGO GARDIS' } as Company,
  onNavigate,
  onReloadCreators,
  onAddOutreachItems,
  onShowToast,
  onOpenCopilot
  , creators = []
}) => {
  const [activeTab, setActiveTab] = useState<'sources' | 'history' | 'kalodata' | 'twoway'>('sources');
  const [sources, setSources] = useState<DataSource[]>([]);
  const [importHistory, setImportHistory] = useState<ImportSession[]>([]);
  const [totalDbCreators, setTotalDbCreators] = useState<number>(0);

  // Modals
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardSourceType, setWizardSourceType] = useState<'file' | 'sheets'>('file');
  const [selectedHistorySession, setSelectedHistorySession] = useState<ImportSession | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);

  // Load history and creator count from IndexedDB on mount
  const loadStorageData = async () => {
    try {
      const history = await importRepository.getHistory();
      setImportHistory(history);

      const allCreators = await creatorRepository.getAll();
      setTotalDbCreators(allCreators.length);

      // Update Excel source card with real count
      setSources((prev) =>
        prev.map((s) => {
          if (s.id === 'excel') {
            return {
              ...s,
              recordsCount: allCreators.length,
              lastSync: history[0]?.importedAt || s.lastSync
            };
          }
          return s;
        })
      );
    } catch (e) {
      console.warn('Storage read warning', e);
    }
  };

  useEffect(() => {
    loadStorageData();
  }, []);

  // Quick action: Open Wizard in File mode
  const handleOpenFileImport = () => {
    setWizardSourceType('file');
    setIsWizardOpen(true);
  };

  // Quick action: Open Wizard in Sheets mode
  const handleOpenSheetImport = () => {
    // Google Sheet is the operational booking tracker. Hand off to the
    // dedicated Booking Operations importer so rows become BookingRecords
    // (instead of being flattened into Creator candidates).
    sessionStorage.setItem('kol_open_google_sheet_booking_import', '1');
    onNavigate('booking-operations');
  };

  // Quick action: Download sample excel
  const handleDownloadSample = () => {
    const buffer = generateSampleExcelBuffer();
    const blob = new Blob([buffer as any], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'booking_sakos_sample.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Đã tải file mẫu', 'File Excel mẫu 2 sheet chuẩn 25 cột đã được tải về.', 'success');
  };

  // Wizard completed callback
  const handleImportComplete = async (session: ImportSession) => {
    await loadStorageData();
    if (onReloadCreators) {
      await onReloadCreators();
    }
    onShowToast(
      'Import thành công!',
      `Đã lưu ${session.createdRows} creator mới và cập nhật ${session.updatedRows} creator vào IndexedDB.`,
      'success'
    );
    if (session.sourceType === 'excel' || session.sourceType === 'csv') {
      const allCreators = await creatorRepository.getAll();
      const justImported = allCreators.filter((creator) =>
        creator.importType === 'creator_discovery' &&
        (creator.dataLineage?.sourceFile === session.fileName || creator.dataLineage?.importedAt === session.importedAt)
      );
      if (justImported.length > 0) {
        setActiveTab('kalodata');
        onShowToast('Đang tự động lọc Kalodata', `Hệ thống đang tìm và enrich ${justImported.length} KOL/KOC vừa import.`, 'info');
        void handleSyncAll(justImported);
      }
    }
  };

  // Clear test data handler
  const handleConfirmClear = async (clearHistory: boolean) => {
    await creatorRepository.clearImportedTestData([]);
    if (clearHistory) {
      await importRepository.clearAll();
    }
    await loadStorageData();
    if (onReloadCreators) {
      await onReloadCreators();
    }
    onShowToast(
      'Đã dọn dẹp dữ liệu thử nghiệm',
      'Dữ liệu Creator đã được xoá khỏi IndexedDB của trình duyệt.',
      'info'
    );
  };

  // Sync All Mock Action
  async function handleSyncAll(targetCreators: Creator[] = creators) {
    setIsSyncingAll(true);
    const unique = Array.from(new Map(targetCreators.map((c) => [c.username.replace(/^@/, '').toLowerCase(), c])).values());
    let synced = 0; let errors = 0;
    for (const creator of unique) {
      if (creator.kalodataSyncStatus === 'synced' && creator.kalodataLastSyncedAt && Date.now() - Date.parse(creator.kalodataLastSyncedAt) < 12 * 60 * 60 * 1000) continue;
      const result = await kalodataAvatarService.resolveCreatorFromKalodata(creator.kalodataUrl || creator.username);
      if (result?.syncStatus === 'synced' && result.detail) {
        const metrics = normalizeKalodataCreatorDetail(result.detail);
        const followerValue = metrics?.followers;
        const followerNumber = typeof followerValue === 'number' ? followerValue : Number(String(followerValue || '').replace(/[, ]/g, '').replace(/k$/i, '000').replace(/m$/i, '000000'));
        const withAvatar = kalodataAvatarService.updateCreatorFromKalodataResponse(creator, result.detail);
        const updated: Creator = { ...withAvatar, kalodataCreatorId: result.matchedCreatorId, kalodataResolvedHandle: result.detailCreatorHandle, kalodataResolvedAt: new Date().toISOString(), kalodataSyncStatus: 'synced', kalodataLastSyncedAt: new Date().toISOString(), kalodataMetrics: metrics ? { ...creator.kalodataMetrics, followers: metrics.followers, revenue30d: metrics.revenue30d, salesVolume30d: metrics.salesVolume30d, videoRevenue30d: metrics.videoRevenue30d, liveRevenue30d: metrics.liveRevenue30d, videoViews30d: metrics.videoViews30d, liveViews30d: metrics.liveViews30d, videoGpm30d: metrics.videoGpm30d, liveGpm30d: metrics.liveGpm30d, newFollowers30d: metrics.newFollowers30d, videos30d: metrics.videos30d, lives30d: metrics.lives30d, shops30d: metrics.shops30d, products30d: metrics.products30d, revenueTrend: metrics.revenueTrend, topProductIds: metrics.topProductIds } : creator.kalodataMetrics, metrics: { ...creator.metrics, followers: Number.isFinite(followerNumber) ? followerNumber : creator.metrics.followers, followersDisplay: followerValue ? String(followerValue) : creator.metrics.followersDisplay } };
        await creatorRepository.save(updated); synced++;
      } else {
        const status = result?.syncStatus === 'unresolved' ? 'not_found' : result?.syncStatus === 'ambiguous' ? 'ambiguous' : 'error';
        await creatorRepository.save({ ...creator, kalodataSyncStatus: status, kalodataLastSyncedAt: new Date().toISOString() });
        errors++;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    setIsSyncingAll(false);
    await loadStorageData(); onReloadCreators?.();
    onShowToast('Đồng bộ Kalodata hoàn tất', `${synced} creator đã đồng bộ, ${errors} creator cần kiểm tra.`, errors ? 'info' : 'success');
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner & Header */}
      <div className="bg-slate-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-slate-300/40 relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 h-full w-2 bg-rose-500" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/10 text-xs font-semibold text-emerald-300 border border-emerald-400/20">
              <Database className="w-3.5 h-3.5" />
              <span>Import Center • Sẵn sàng nhận dữ liệu</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Đưa dữ liệu vào hệ thống
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Chọn Google Sheet để đồng bộ nhanh bằng đường link, hoặc tải Excel/CSV từ máy. Hệ thống sẽ cho xem trước, ghép cột và kiểm tra lỗi trước khi lưu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleOpenFileImport}
              className="px-4 py-2.5 rounded-2xl bg-rose-500 text-white font-bold text-xs shadow-lg hover:bg-rose-600 transition-all flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Import Excel / CSV
            </button>
            <button
              onClick={handleOpenSheetImport}
              className="px-4 py-2.5 rounded-2xl bg-white hover:bg-emerald-50 text-slate-900 font-bold text-xs border border-white transition-all flex items-center gap-2"
            >
              <Link className="w-4 h-4" />
              Import từ Google Sheet
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('sources')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'sources'
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Database className="w-4 h-4" />
            Nguồn dữ liệu ({sources.length})
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'history'
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <History className="w-4 h-4" />
            Lịch sử Import ({importHistory.length})
          </button>

          <button
            onClick={() => setActiveTab('kalodata')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'kalodata'
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Kalodata Enrichment
          </button>

          <button
            onClick={() => setActiveTab('twoway')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'twoway'
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <ArrowRightLeft className="w-4 h-4" />
            Two-Way Sync Schema
          </button>
        </div>

        {/* Discreet Reset Button */}
        <button
          type="button"
          onClick={() => setIsClearModalOpen(true)}
          className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 p-1.5 rounded-xl hover:bg-rose-50 transition-colors flex items-center gap-1"
          title="Xóa dữ liệu import thử nghiệm và khôi phục về mặc định"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Dọn dẹp data test</span>
        </button>
      </div>

      {/* TAB 1: DATA SOURCES */}
      {activeTab === 'sources' && (
        <div className="space-y-6">
          <DataConnectionControlCenter
            creators={creators}
            imports={importHistory}
            onOpenSheet={handleOpenSheetImport}
            onOpenFile={handleOpenFileImport}
            onOpenCopilot={() => onOpenCopilot?.('Kiểm tra sức khỏe dữ liệu và các mục cần xử lý.', { type: 'datahub' })}
          />
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Tổng Creator trong DB</span>
              <div className="text-xl font-extrabold text-slate-800 mt-1">{totalDbCreators}</div>
              <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                <Check className="w-3 h-3" /> IndexedDB Active
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Phiên Import thành công</span>
              <div className="text-xl font-extrabold text-slate-800 mt-1">{importHistory.length}</div>
              <span className="text-[10px] text-slate-400 font-medium mt-0.5">Ghi nhận đầy đủ log</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Trường Mapping hỗ trợ</span>
              <div className="text-xl font-extrabold text-purple-700 mt-1">25 Cột</div>
              <span className="text-[10px] text-purple-600 font-medium mt-0.5">Chuẩn SAKOS & E-com</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs">
              <span className="text-xs text-slate-500 font-medium">Bảo mật dữ liệu</span>
              <div className="text-xl font-extrabold text-emerald-700 mt-1">Client Only</div>
              <span className="text-[10px] text-emerald-600 font-medium mt-0.5">Không rò rỉ SĐT/Đ/C</span>
            </div>
          </div>

          {/* Cards for Data Sources */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {/* 1. Google Sheet */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Sẵn sàng đọc
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-800">Dán link Google Sheet</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Dùng làm bảng theo dõi Booking: PIC, vận đơn, lịch Air, link video và trạng thái.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Điều kiện:</span>
                    <strong className="text-slate-800">Ai có link đều xem được</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Mục đích:</span>
                    <strong className="text-emerald-700 font-semibold">Theo dõi tiến độ</strong>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100 mt-4 flex items-center gap-2">
                <button
                  onClick={handleOpenSheetImport}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <Link className="w-3.5 h-3.5" />
                  Dán link & kiểm tra dữ liệu
                </button>
              </div>
            </div>

            {/* 2. Excel / CSV */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                    <Upload className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    File Parser Thật
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-800">Tải file Excel / CSV</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Đẩy dữ liệu creator thô vào Candidate Pool để tìm kiếm và lọc theo dữ liệu Kalodata.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Định dạng:</span>
                    <strong className="text-slate-800">.xlsx, .xls, .csv</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Mục đích:</span>
                    <strong className="text-rose-600 font-semibold">Lọc Creator Kalodata</strong>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100 mt-4 flex items-center gap-2">
                <button
                  onClick={handleOpenFileImport}
                  className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Chọn file từ máy
                </button>
                <button
                  onClick={handleDownloadSample}
                  title="Tải file mẫu .xlsx chuẩn 2 sheet"
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold transition-colors"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 3. Kalodata */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                    Intelligence API
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-800">Kalodata Enrichment</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Làm giàu dữ liệu creator với GMV 30 ngày, ngành hàng và tỷ lệ tương tác.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Đã làm giàu:</span>
                    <strong className="text-slate-800">48 KOCs</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Chuyển sang:</span>
                    <strong className="text-purple-700 font-semibold">Outreach Queue</strong>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100 mt-4 flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('kalodata')}
                  className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Mở Enrichment Hub
                </button>
              </div>
            </div>
          </div>

          {/* Real Import History Section on main tab */}
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <History className="w-5 h-5 text-rose-500" />
                  Lịch sử Import gần nhất
                </h3>
                <p className="text-xs text-slate-500">
                  Lưu trữ vĩnh viễn trong IndexedDB • Ghi nhận số dòng tạo mới, cập nhật và báo cáo lỗi
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('history')}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                >
                  Xem toàn bộ lịch sử <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {importHistory.length > 0 ? (
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="p-3">Thời gian</th>
                      <th className="p-3">Nguồn</th>
                      <th className="p-3">Tên file / Sheet</th>
                      <th className="p-3 text-center">Tổng dòng</th>
                      <th className="p-3 text-center">Tạo mới</th>
                      <th className="p-3 text-center">Cập nhật</th>
                      <th className="p-3 text-center">Lỗi</th>
                      <th className="p-3">Người import</th>
                      <th className="p-3 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importHistory.slice(0, 5).map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                          {h.importedAt}
                        </td>
                        <td className="p-3 font-semibold uppercase text-slate-700">
                          {h.sourceType}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-800">{h.fileName}</div>
                          <div className="text-[10px] text-slate-400">Sheet: {h.sheetName}</div>
                        </td>
                        <td className="p-3 text-center font-bold text-slate-800">
                          {h.totalRows}
                        </td>
                        <td className="p-3 text-center font-bold text-emerald-700">
                          +{h.createdRows}
                        </td>
                        <td className="p-3 text-center font-bold text-purple-700">
                          {h.updatedRows}
                        </td>
                        <td className="p-3 text-center font-bold text-rose-700">
                          {h.errorRows}
                        </td>
                        <td className="p-3 text-slate-700 font-medium">
                          {h.importedBy}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedHistorySession(h)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-[11px] transition-colors"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-200 space-y-2">
                <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-xs font-bold text-slate-700">Chưa có phiên import nào được ghi lại</div>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  Hãy bấm "Import Excel / CSV" hoặc tải file mẫu để kiểm tra ngay quá trình đọc dữ liệu và lưu vào IndexedDB.
                </p>
                <button
                  onClick={handleOpenFileImport}
                  className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold shadow-xs hover:bg-rose-600"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Bắt đầu Import thử ngay
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FULL IMPORT HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Toàn bộ Lịch sử Import ({importHistory.length} phiên)
              </h3>
              <p className="text-xs text-slate-500">
                Lưu trữ vĩnh viễn trong IndexedDB • Cho phép xem lại chi tiết lỗi và tải file CSV báo cáo lỗi
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleOpenFileImport}
                className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Import File Mới
              </button>
            </div>
          </div>

          {importHistory.length > 0 ? (
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="p-3">Thời gian</th>
                    <th className="p-3">Nguồn</th>
                    <th className="p-3">Tên file / Sheet</th>
                    <th className="p-3 text-center">Số dòng</th>
                    <th className="p-3 text-center">Tạo mới</th>
                    <th className="p-3 text-center">Cập nhật</th>
                    <th className="p-3 text-center">Lỗi</th>
                    <th className="p-3">Người import</th>
                    <th className="p-3 text-center">Trạng thái</th>
                    <th className="p-3 text-center">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                        {h.importedAt}
                      </td>
                      <td className="p-3 font-semibold uppercase text-slate-700">
                        {h.sourceType}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{h.fileName}</div>
                        <div className="text-[10px] text-slate-400">Sheet: {h.sheetName}</div>
                      </td>
                      <td className="p-3 text-center font-bold text-slate-800">
                        {h.totalRows}
                      </td>
                      <td className="p-3 text-center font-bold text-emerald-700">
                        +{h.createdRows}
                      </td>
                      <td className="p-3 text-center font-bold text-purple-700">
                        {h.updatedRows}
                      </td>
                      <td className="p-3 text-center font-bold text-rose-700">
                        {h.errorRows}
                      </td>
                      <td className="p-3 text-slate-700 font-medium">
                        {h.importedBy}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            h.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : h.status === 'Partial'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {h.status === 'Completed' ? 'Thành công' : h.status === 'Partial' ? 'Một phần' : 'Lỗi'}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedHistorySession(h)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-[11px] transition-colors"
                        >
                          Xem chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-10 text-center text-slate-400 text-xs">
              Chưa có lịch sử import nào trong cơ sở dữ liệu.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: KALODATA ENRICHMENT */}
      {activeTab === 'kalodata' && (
        <KalodataEnrichmentTab
          realCreators={creators}
          onSendToOutreach={(creators) => {
            if (onAddOutreachItems) {
              const items: OutreachQueueItem[] = creators.map((c) => ({
                id: `queue-${c.id}-${Date.now()}`,
                creatorId: c.id,
                creatorName: c.fullName,
                creatorUsername: c.username.replace('@', ''),
                creatorAvatar: c.avatar,
                creatorNiche: c.category,
                creatorCategory: c.category,
                companyId: activeCompany.id,
                companyName: activeCompany.name,
                campaignId: 'camp-travel-sep-2026',
                campaignName: 'Chiến dịch Q4 2026',
                productName: 'Vali STARGO GARDIS',
                channel: 'Zalo',
                availableChannels: ['Zalo', 'TikTok'],
                contactInfo: {
                  zalo: '0901234567',
                  phone: '0901234567',
                  tiktok: c.username
                },
                hasContact: true,
                messageStatus: 'Đã tạo',
                contactStatus: 'Ready to Contact',
                originalTemplate: `Chào ${c.fullName}, mình từ team Booking...`,
                personalizedMessage: `Chào ${c.fullName}, mình từ team ${activeCompany.name}. Bên mình rất ấn tượng với kênh ${c.username} và muốn mời bạn hợp tác trải nghiệm sản phẩm.`,
                personalizationLevel: 'Vừa',
                approved: false
              }));
              onAddOutreachItems(items);
            }
            onShowToast('Đã gửi vào hàng chờ liên hệ', `Đã chuyển ${creators.length} creator sang Outreach`, 'success');
          }}
          onShowToast={onShowToast}
          onSyncAll={handleSyncAll}
        />
      )}

      {/* TAB 4: TWO-WAY SYNC ARCHITECTURE */}
      {activeTab === 'twoway' && (
        <TwoWaySyncCard
          onSyncAll={handleSyncAll}
          onOpenSheetModal={handleOpenSheetImport}
        />
      )}

      {/* 6-STEP REAL IMPORT WIZARD MODAL */}
      <ImportDataWizardModal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        activeCompany={activeCompany}
        initialSourceType={wizardSourceType}
        onImportComplete={handleImportComplete}
        onNavigateToCreators={() => onNavigate('creators')}
        onShowToast={onShowToast}
      />

      {/* IMPORT HISTORY DETAIL MODAL */}
      <ImportHistoryDetailModal
        session={selectedHistorySession}
        onClose={() => setSelectedHistorySession(null)}
        onShowToast={onShowToast}
      />

      {/* CLEAR TEST DATA CONFIRMATION MODAL */}
      <ClearTestDataModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onConfirmClear={handleConfirmClear}
      />
    </div>
  );
};
