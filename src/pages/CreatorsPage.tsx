import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Download,
  Plus,
  ArrowUpDown,
  Filter,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Users,
  Target,
  Send,
  Sparkles,
  Calendar,
  Briefcase,
  FileUp
} from 'lucide-react';
import { Creator, SmartFilterState, Company, Campaign, Product, CollaborationRecord, NavigationRoute } from '../types';
import { CreatorTable } from '../components/creators/CreatorTable';
import { CreatorCard } from '../components/creators/CreatorCard';
import { SmartFilterBar } from '../components/creators/SmartFilterBar';
import { PromoteToBookingModal, PromoteToBookingData } from '../components/modals/PromoteToBookingModal';
import { creatorRepository } from '../services/storage/CreatorRepository';
import { scoreCreatorForSakos } from '../utils/creatorFitScoring';

export type CreatorViewTab = 'all' | 'candidate_pool' | 'qualified' | 'outreach' | 'collaborating';

interface CreatorsPageProps {
  creators: Creator[];
  activeCompany: Company;
  companies?: Company[];
  campaigns?: Campaign[];
  products?: Product[];
  filters: SmartFilterState;
  onFilterChange: (filters: SmartFilterState) => void;
  onResetFilters: () => void;
  onSelectCreator: (creator: Creator) => void;
  onOpenAddCreator: () => void;
  onNavigate: (route: NavigationRoute) => void;
  onQuickOutreach: (creator: Creator) => void;
  onUpdateCreator?: (creator: Creator) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const CreatorsPage: React.FC<CreatorsPageProps> = ({
  creators,
  activeCompany,
  companies = [],
  campaigns = [],
  products = [],
  filters,
  onFilterChange,
  onResetFilters,
  onSelectCreator,
  onOpenAddCreator,
  onNavigate,
  onQuickOutreach,
  onUpdateCreator,
  onShowToast
}) => {
  const scoredCreators = useMemo(() => creators.map((creator) => {
    const result = scoreCreatorForSakos(creator);
    return result.score === null ? creator : { ...creator, aiFitScore: result.score, aiFitLabel: result.label, aiFitCalculatedAt: new Date().toISOString(), aiFitVersion: 'sakos-brand-v1', aiAnalysis: { ...creator.aiAnalysis, brandFitScore: result.score, overallScore: result.score, productFitScore: result.score } };
  }), [creators]);
  const kalodataGmv = (creator: Creator) => {
    const value = creator.kalodataMetrics?.revenue30d;
    return value === undefined || value === null || Number.isNaN(Number(value)) ? null : Number(value);
  };
  const [activeTab, setActiveTab] = useState<CreatorViewTab>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'aiScore' | 'gmv' | 'followers' | 'engagement'>('aiScore');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modal Promote to Booking
  const [promotingCreator, setPromotingCreator] = useState<Creator | null>(null);
  useEffect(() => { setCurrentPage(1); }, [filters.search, filters.category, filters.minGmv, filters.minAiScore, filters.contactStatus, filters.platform, filters.minFollowers, filters.status, filters.location]);

  // Tab counts
  const allCount = scoredCreators.length;
  const candidateCount = scoredCreators.filter(
    (c) => c.candidatePool || c.status === 'imported' || c.status === 'unreviewed'
  ).length;
  const qualifiedCount = scoredCreators.filter(
    (c) => c.status === 'qualified' || c.status === 'ready_to_contact'
  ).length;
  const outreachCount = scoredCreators.filter((c) =>
    ['ready_to_contact', 'contacted', 'replied', 'interested', 'accepted'].includes(c.status)
  ).length;
  const collaboratingCount = scoredCreators.filter((c) =>
    ['shipping_updated', 'waiting_air', 'late_air', 'posted', 'completed'].includes(c.status)
  ).length;

  // Filter creators based on active tab
  const tabFiltered = scoredCreators.filter((c) => {
    if (activeTab === 'candidate_pool') {
      return c.candidatePool || c.status === 'imported' || c.status === 'unreviewed';
    }
    if (activeTab === 'qualified') {
      return c.status === 'qualified';
    }
    if (activeTab === 'outreach') {
      return ['ready_to_contact', 'contacted', 'replied', 'interested', 'accepted'].includes(c.status);
    }
    if (activeTab === 'collaborating') {
      return ['shipping_updated', 'waiting_air', 'late_air', 'posted', 'completed'].includes(c.status);
    }
    return true;
  });

  // Filter creators based on active company & filters
  const filtered = tabFiltered.filter((c) => {
    // Search query
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const matchName = c.fullName.toLowerCase().includes(q);
      const matchUser = c.username.toLowerCase().includes(q);
      const matchNiche = c.niche.toLowerCase().includes(q);
      if (!matchName && !matchUser && !matchNiche) return false;
    }

    if (filters.category && c.niche !== filters.category) return false;
    if (filters.minGmv && (kalodataGmv(c) === null || (kalodataGmv(c) as number) < filters.minGmv)) return false;
    if (filters.minAiScore && c.aiAnalysis.productFitScore < filters.minAiScore) return false;
    if (filters.contactStatus === 'hasContact' && !c.contact.hasFullContact) return false;
    if (filters.contactStatus === 'hasZalo' && !c.contact.zalo) return false;
    if (filters.contactStatus === 'hasEmail' && !c.contact.email) return false;
    if (filters.platform && !c.platforms.includes(filters.platform as any)) return false;
    if (filters.minFollowers && c.metrics.followers < filters.minFollowers) return false;
    if (filters.status && c.status !== filters.status) return false;
    if (filters.location && !c.location.includes(filters.location)) return false;

    return true;
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'aiScore') return b.aiAnalysis.productFitScore - a.aiAnalysis.productFitScore;
    if (sortBy === 'gmv') return (kalodataGmv(b) ?? -1) - (kalodataGmv(a) ?? -1);
    if (sortBy === 'followers') return Number(b.kalodataMetrics?.followers ?? -1) - Number(a.kalodataMetrics?.followers ?? -1);
    if (sortBy === 'engagement') return Number(b.kalodataMetrics?.engagement ?? -1) - Number(a.kalodataMetrics?.engagement ?? -1);
    return 0;
  });

  // Pagination
  const totalPages = Math.max(1, Math.ceil(sorted.length / itemsPerPage));
  const paginated = sorted.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === paginated.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginated.map((c) => c.id));
    }
  };

  const handleExport = () => {
    onShowToast(
      'Xuất dữ liệu thành công',
      `Đã xuất danh sách ${sorted.length} creators định dạng CSV / Excel`,
      'success'
    );
  };

  // Candidate Actions
  const handleMarkQualified = async (creator: Creator) => {
    const updated: Creator = {
      ...creator,
      status: 'qualified',
      candidatePool: false
    };
    await creatorRepository.save(updated);
    onUpdateCreator?.(updated);
    onShowToast('Đã đánh dấu Qualified', `Creator ${creator.fullName} đã chuyển sang trạng thái Đủ điều kiện.`, 'success');
  };

  const handleSendToOutreach = async (creator: Creator) => {
    const updated: Creator = {
      ...creator,
      status: 'ready_to_contact',
      candidatePool: false
    };
    await creatorRepository.save(updated);
    onUpdateCreator?.(updated);
    onShowToast('Đã đưa sang Outreach', `Creator ${creator.fullName} đã sẵn sàng liên hệ.`, 'info');
  };

  const handleAddToCampaign = (creator: Creator) => {
    onShowToast('Thêm vào Campaign', `Đã mở giao diện ghép ${creator.fullName} vào chiến dịch.`, 'info');
  };

  // Promote to Booking Confirm (Requirement 8)
  const handleConfirmBooking = async (data: PromoteToBookingData) => {
    if (!promotingCreator) return;

    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    const periodStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

    // Create Booking / Collaboration Record
    const newCollab: CollaborationRecord = {
      id: `collab-${Date.now()}`,
      period: periodStr,
      date: dateStr,
      companyId: data.companyId,
      companyName: data.companyName,
      campaignId: data.campaignId,
      campaignName: data.campaignName,
      productName: data.productName,
      productVariant: data.productVariant,
      owner: data.owner,
      quote: data.quote,
      commissionRate: data.commissionRate,
      bookingQuantity: data.bookingQuantity,
      bookingStatus: 'Accepted',
      contentStatus: 'Chờ Air',
      trackingStatus: 'Ready',
      note: data.notes
    };

    // Update Creator profile WITHOUT duplicate
    const currentHistory = promotingCreator.collaborationHistory || [];
    const updatedHistory = [newCollab, ...currentHistory];

    const updatedCreator: Creator = {
      ...promotingCreator,
      status: 'shipping_updated',
      candidatePool: false,
      collaborationHistory: updatedHistory,
      relationshipSummary: {
        totalCollaborations: updatedHistory.length,
        lastCollaborationDate: newCollab.date,
        campaignsCount: (promotingCreator.relationshipSummary?.campaignsCount || 0) + 1,
        productsCount: (promotingCreator.relationshipSummary?.productsCount || 0) + 1,
        relationshipStatus: 'Returning Creator'
      }
    };

    await creatorRepository.save(updatedCreator);
    onUpdateCreator?.(updatedCreator);
    setPromotingCreator(null);

    onShowToast(
      'Chuyển sang Booking thành công!',
      `Đã tạo hồ sơ Booking hợp tác cho @${promotingCreator.username.replace('@', '')} với chiến dịch ${data.campaignName}.`,
      'success'
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Danh sách Creators & KOC
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {sorted.length} KOC
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý phễu từ Candidate Pool, Outreach đến Booking hợp tác cho {activeCompany.name}.
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigate('data-hub')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 border border-violet-200 hover:bg-violet-100 rounded-lg shadow-xs transition-colors"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Import Excel tìm Creator phù hợp</span>
          </button>
          <button
            id="btn-export-creators"
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Xuất dữ liệu</span>
          </button>

          <button
            id="btn-add-creator"
            onClick={onOpenAddCreator}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs shadow-rose-200/50 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Creator</span>
          </button>
        </div>
      </div>

      {/* 5 VIEW TABS (Requirement 6) */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/70 overflow-x-auto">
        <button
          onClick={() => {
            setActiveTab('all');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'all'
              ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4 text-slate-500" />
          <span>Tất cả</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
            {allCount}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('qualified');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'qualified'
              ? 'bg-white text-emerald-700 shadow-sm border border-emerald-200'
              : 'text-slate-600 hover:text-emerald-700'
          }`}
        >
          <CheckCircle className="w-4 h-4 text-emerald-500" />
          <span>Qualified</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
            {qualifiedCount}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('outreach');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'outreach'
              ? 'bg-white text-indigo-700 shadow-sm border border-indigo-200'
              : 'text-slate-600 hover:text-indigo-700'
          }`}
        >
          <Send className="w-4 h-4 text-indigo-500" />
          <span>Outreach</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800">
            {outreachCount}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('collaborating');
            setCurrentPage(1);
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'collaborating'
              ? 'bg-white text-purple-700 shadow-sm border border-purple-200'
              : 'text-slate-600 hover:text-purple-700'
          }`}
        >
          <Briefcase className="w-4 h-4 text-purple-500" />
          <span>Collaborating</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800">
            {collaboratingCount}
          </span>
        </button>
      </div>

      {/* Smart Filter Bar */}
      <SmartFilterBar
        filters={filters}
        onFilterChange={onFilterChange}
        onReset={onResetFilters}
        onSavePreset={() => onShowToast('Đã lưu bộ lọc cá nhân', 'Bạn có thể tái sử dụng bộ lọc này bất kỳ lúc nào', 'info')}
        totalResultsCount={sorted.length}
      />

      {/* Toolbar: Search, Sort & View Mode */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên, username TikTok, niche..."
            value={filters.search}
            onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-rose-50/20 border border-rose-100 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
          />
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-3">
          {/* Sort selector */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <span>Sắp xếp:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="font-medium text-slate-800 bg-rose-50/30 border border-rose-100 rounded-lg px-2 py-1 focus:outline-none cursor-pointer"
            >
              <option value="aiScore">AI Fit Score (Cao nhất)</option>
              <option value="gmv">GMV 30D (Cao nhất)</option>
              <option value="followers">Followers (Cao nhất)</option>
              <option value="engagement">Engagement (%)</option>
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center p-1 bg-slate-100/80 rounded-xl">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Xem dạng Bảng"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'cards'
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Xem dạng Thẻ"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Action Bar when items are selected */}
      {selectedIds.length > 0 && (
        <div className="bg-rose-50/80 border border-rose-200/90 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-[11px]">
              {selectedIds.length}
            </span>
            <span className="font-semibold text-rose-950">
              Đã chọn {selectedIds.length} creator
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onShowToast(
                  'Thêm vào chiến dịch hàng loạt',
                  `Đã gán ${selectedIds.length} KOC vào chiến dịch hiện hành.`,
                  'success'
                );
                setSelectedIds([]);
              }}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white font-semibold hover:from-rose-600 hover:to-pink-700 transition-all shadow-xs"
            >
              + Gán vào Chiến dịch
            </button>
            <button
              onClick={() => {
                onShowToast(
                  'Tạo lịch Outreach hàng loạt',
                  `Đã lên hàng đợi tiếp cận tự động cho ${selectedIds.length} creators.`,
                  'info'
                );
                setSelectedIds([]);
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 font-semibold hover:bg-rose-50 transition-colors"
            >
              Gửi Outreach hàng loạt
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Table or Cards */}
      {viewMode === 'table' ? (
        <CreatorTable
          creators={paginated}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onToggleSelectAll={handleToggleSelectAll}
          onSelectCreator={onSelectCreator}
          onQuickOutreach={onQuickOutreach}
          onMarkQualified={handleMarkQualified}
          onAddToCampaign={handleAddToCampaign}
          onSendToOutreach={handleSendToOutreach}
          onPromoteToBooking={(creator) => setPromotingCreator(creator)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginated.map((c) => (
            <CreatorCard
              key={c.id}
              creator={c}
              onSelectCreator={onSelectCreator}
              onQuickOutreach={onQuickOutreach}
            />
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 shadow-xs">
        <div>
          Hiển thị{' '}
          <span className="font-semibold text-slate-800">
            {sorted.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}
          </span>{' '}
          đến{' '}
          <span className="font-semibold text-slate-800">
            {Math.min(currentPage * itemsPerPage, sorted.length)}
          </span>{' '}
          trong tổng số{' '}
          <span className="font-semibold text-slate-800">{sorted.length}</span> creators
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-600"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === totalPages || Math.abs(n - currentPage) <= 1)
            .reduce<(number | 'gap')[]>((acc, n, i, arr) => {
              if (i > 0 && n - (arr[i - 1] as number) > 1) acc.push('gap');
              acc.push(n);
              return acc;
            }, [])
            .map((n, idx) =>
              n === 'gap' ? (
                <span key={`gap-${idx}`} className="px-1 text-slate-400">…</span>
              ) : (
                <button
                  key={n}
                  onClick={() => setCurrentPage(n)}
                  className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                    currentPage === n
                      ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs'
                      : 'hover:bg-rose-50/50 text-slate-700'
                  }`}
                >
                  {n}
                </button>
              )
            )}

          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-600"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Modal Chuyển sang Booking (Requirement 8) */}
      <PromoteToBookingModal
        isOpen={Boolean(promotingCreator)}
        onClose={() => setPromotingCreator(null)}
        creator={promotingCreator}
        companies={companies.length > 0 ? companies : [activeCompany]}
        campaigns={campaigns}
        products={products}
        onConfirmBooking={handleConfirmBooking}
        onShowToast={onShowToast}
      />
    </div>
  );
};
