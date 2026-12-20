import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calendar,
  DollarSign,
  Users,
  Send,
  MessageSquare,
  PackageCheck,
  Video,
  CheckCircle2,
  TrendingUp,
  Share2,
  Plus,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  ListFilter,
  X,
  CheckCircle,
  Truck,
  Award,
  BarChart3,
  Package,
  Sparkles,
  Wand2
} from 'lucide-react';
import { Campaign, Company, Creator, CreatorStatus, NavigationRoute, Product, OutreachQueueItem } from '../types';
import { currentUser } from '../data/currentUser';
import { StatusBadge } from '../components/common/StatusBadge';
import { KPICard } from '../components/common/KPICard';
import { KanbanBoard } from '../components/campaigns/KanbanBoard';
import { AIScoreBadge } from '../components/common/AIScoreBadge';
import { CampaignAnalyticsSection } from '../components/campaigns/CampaignAnalyticsSection';
import { ProductCampaignSection } from '../components/campaigns/ProductCampaignSection';
import { OutreachSetupWorkspace } from '../components/outreach/OutreachSetupWorkspace';

interface CampaignDetailPageProps {
  campaign: Campaign;
  company: Company;
  creators: Creator[];
  companies?: Company[];
  campaigns?: Campaign[];
  products?: Product[];
  onBack: () => void;
  onSelectCreator: (creator: Creator) => void;
  onUpdateCreatorStatus: (creatorId: string, newStatus: CreatorStatus) => void;
  onAddCreatorToCampaign?: (creatorId: string, campaignId: string) => void;
  onOpenAddCreator: () => void;
  onAddOutreachItems?: (items: OutreachQueueItem[]) => void;
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info') => void;
  onOpenCopilot?: (prompt?: string, contextOverride?: any) => void;
}

export const CampaignDetailPage: React.FC<CampaignDetailPageProps> = ({
  campaign,
  company,
  creators,
  companies = [],
  campaigns = [],
  products = [],
  onBack,
  onSelectCreator,
  onUpdateCreatorStatus,
  onAddCreatorToCampaign,
  onOpenAddCreator,
  onAddOutreachItems,
  onShowToast,
  onOpenCopilot
}) => {
  const [currentCampaign, setCurrentCampaign] = useState<Campaign>(campaign);
  const [viewMode, setViewMode] = useState<'kanban' | 'table' | 'analytics' | 'product_info' | 'outreach_setup'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState<'ALL' | 'High' | 'Medium' | 'Low'>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);

  // Lock body scroll while modal is active
  useEffect(() => {
    if (!showAddModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showAddModal]);

  // Close on Escape key press
  useEffect(() => {
    if (!showAddModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAddModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal]);

  // Booking Quota & Target Management
  const [bookingTarget, setBookingTarget] = useState(currentCampaign.targetCreators || 50);
  const [baseAcceptedCount, setBaseAcceptedCount] = useState(currentCampaign.acceptedCount ?? 42);
  const [currentCampaignStatus, setCurrentCampaignStatus] = useState(currentCampaign.status);

  const handleUpdateCampaignSales = (updatedSales: {
    hasSalesData: boolean;
    gmv?: string;
    orders?: number;
    revenue?: string;
    roi?: string;
    conversionRate?: string;
  }) => {
    setCurrentCampaign((prev) => ({
      ...prev,
      hasSalesData: updatedSales.hasSalesData,
      salesPerformance: {
        ...prev.salesPerformance,
        ...updatedSales
      }
    }));
  };

  // Filter creators belonging to this campaign or company
  const campaignCreators = creators.filter(
    (c) => c.companyId === company.id && (c.campaignId === campaign.id || !c.campaignId)
  );

  // Count accepted creators from reactive creator list
  const countAcceptedFromCreators = campaignCreators.filter((c) =>
    ['accepted', 'interested', 'sample_sent', 'posted', 'completed'].includes(c.status)
  ).length;

  const acceptedCreators = Math.max(baseAcceptedCount, countAcceptedFromCreators);
  const remainingCreators = Math.max(0, bookingTarget - acceptedCreators);
  const percentBooking = Math.min(100, Math.round((acceptedCreators / bookingTarget) * 100));
  const isQuotaReached = acceptedCreators >= bookingTarget;

  // Apply search and priority filters
  const filteredCreators = campaignCreators.filter((c) => {
    const matchesSearch =
      c.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.niche.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPriority = filterPriority === 'ALL' || c.priority === filterPriority;
    return matchesSearch && matchesPriority;
  });

  // Creators in workspace not yet explicitly in this campaign
  const availableWorkspaceCreators = creators.filter(
    (c) => c.companyId === company.id
  );

  const handleAddCreatorToCampaign = (creator: Creator) => {
    setShowAddModal(false);
    if (onAddCreatorToCampaign) {
      onAddCreatorToCampaign(creator.id, campaign.id);
    }
    if (onShowToast) {
      onShowToast('Đã thêm KOC vào chiến dịch!', `${creator.fullName} (@${creator.username}) đã được bổ sung vào ${campaign.name}.`, 'success');
    }
  };

  const handleSimulateOneAccepted = () => {
    setBaseAcceptedCount((prev) => prev + 1);
    if (onShowToast) {
      onShowToast(
        'Đã ghi nhận 01 Creator Đồng Ý',
        `Tiến độ booking hiện tại: ${acceptedCreators + 1} / ${bookingTarget}`,
        'info'
      );
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Breadcrumb & Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại danh sách Chiến dịch</span>
        </button>

        <div className="flex items-center gap-2.5">
          {/* Booking Status Badge */}
          {isQuotaReached ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Đã đủ booking
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
              Đang booking
            </span>
          )}

          <StatusBadge status={currentCampaignStatus} size="md" />

          {/* Action: Ask AI */}
          <button
            type="button"
            onClick={() => onOpenCopilot?.(undefined, { type: 'campaign', campaign: currentCampaign })}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-800 bg-gradient-to-r from-rose-50 via-purple-50 to-pink-50 hover:bg-rose-100 border border-rose-200 rounded-lg shadow-2xs transition-all cursor-pointer"
            title="Mở Trợ lý AI hỗ trợ chiến dịch"
          >
            <Sparkles className="w-3.5 h-3.5 text-rose-600" />
            <span>✨ Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('outreach_setup')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-lg shadow-xs transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Thiết lập tiếp cận (Outreach)</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm KOC vào Campaign</span>
          </button>
        </div>
      </div>

      {/* Quick AI Campaign Copilot Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-50/70 via-purple-50/50 to-pink-50/60 border border-rose-100/90 text-xs">
        <div className="flex items-center gap-2 text-rose-950 font-medium">
          <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
          <span className="font-bold">Gợi ý AI cho Campaign:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            'Tóm tắt campaign',
            'Tìm creator còn thiếu',
            'Ai cần follow-up?',
            'Ai chưa có tracking?',
            'Ai chưa Air?'
          ].map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => onOpenCopilot?.(prompt, { type: 'campaign', campaign: currentCampaign })}
              className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-rose-100/80 text-rose-800 text-[11px] font-medium border border-rose-200/70 shadow-2xs transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================= */}
      {/* NOTIFICATION BANNER: WHEN QUOTA IS REACHED (USER REQUIREMENT) */}
      {/* ========================================================= */}
      {isQuotaReached ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-4 shadow-xs animate-in fade-in-50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-xs">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-emerald-950 flex items-center gap-2">
                <span>Đã đạt mục tiêu {bookingTarget}/{bookingTarget} creator!</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900">
                  100% Quota
                </span>
              </div>
              <p className="text-xs text-emerald-800 mt-0.5">
                Đã đạt mục tiêu {bookingTarget}/{bookingTarget} creator. Có thể tạm dừng booking sản phẩm này và chuyển sang sản phẩm khác.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setBookingTarget((prev) => prev + 10);
                if (onShowToast) {
                  onShowToast('Mở rộng hạn ngạch Booking', `Đã nâng mục tiêu lên ${bookingTarget + 10} creators để tiếp tục tiếp nhận.`, 'info');
                }
              }}
              className="px-3.5 py-2 text-xs font-bold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-100/80 rounded-lg shadow-2xs transition-all flex items-center gap-1.5"
            >
              <span>Tiếp tục booking (+10)</span>
            </button>

            <button
              onClick={() => {
                setCurrentCampaignStatus('completed');
                if (onShowToast) {
                  onShowToast('Chiến dịch hoàn thành', 'Đã chuyển trạng thái chiến dịch sang Hoàn thành!', 'success');
                }
              }}
              className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Đánh dấu hoàn thành</span>
            </button>
          </div>
        </div>
      ) : (
        /* Helpful helper bar when in progress */
        <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-indigo-900">
            <span className="w-2 h-2 rounded-full bg-indigo-600" />
            <span>
              Hạn ngạch mục tiêu: <strong>{bookingTarget}</strong> creators. Hiện có <strong>{acceptedCreators}</strong> creators đồng ý hợp tác. Còn thiếu <strong>{remainingCreators}</strong> creators.
            </span>
          </div>

          <button
            onClick={handleSimulateOneAccepted}
            className="px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-100/60 rounded-md transition-colors shadow-2xs flex items-center gap-1"
          >
            <span>+ Ghi nhận 1 KOC Đồng Ý ({acceptedCreators + 1}/{bookingTarget})</span>
          </button>
        </div>
      )}

      {/* Campaign Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
              <span className="font-semibold text-slate-700">{company.name}</span>
              <span>•</span>
              <span className="text-indigo-600 font-semibold">{campaign.productCategory}</span>
              <span>•</span>
              <span className="text-slate-500 flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[9px]">
                  {currentUser.initials}
                </span>
                <span>Quản lý chiến dịch: <strong className="text-slate-800 font-semibold">{currentUser.name}</strong> ({currentUser.role})</span>
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">{campaign.name}</h1>
            <p className="text-xs text-slate-600 mt-2 max-w-2xl leading-relaxed">
              {campaign.description}
            </p>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-400">Thời gian triển khai</div>
            <div className="text-xs font-bold text-slate-800 mt-1 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>{campaign.startDate} – {campaign.endDate}</span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* BOOKING TARGET & PROGRESS BAR (Core User Requirement) */}
        {/* ========================================================= */}
        <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tiến Độ Booking Quota:
              </span>
              <span className="text-sm font-bold text-slate-900">
                {acceptedCreators} / {bookingTarget} creators
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                isQuotaReached ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'
              }`}>
                {percentBooking}%
              </span>
            </div>

            <div className="text-xs text-slate-600">
              Còn lại cần booking: <strong className={remainingCreators === 0 ? 'text-emerald-600 font-bold' : 'text-indigo-600 font-bold'}>
                {remainingCreators}
              </strong> creators
            </div>
          </div>

          <div className="w-full bg-slate-200 h-3 rounded-full overflow-hidden shadow-inner">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isQuotaReached ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${percentBooking}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
            <span>Booking Target: <strong>{bookingTarget} creators</strong></span>
            <span>Accepted: <strong>{acceptedCreators}</strong></span>
            <span>Remaining: <strong>{remainingCreators}</strong></span>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 8 CAMPAIGN KPIS (Target Creators, Qualified, Contacted, Replied, Accepted, Sample Sent, Posted, GMV) */}
        {/* ========================================================= */}
        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Target Creators */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Target Creators</span>
              <div className="p-1 rounded bg-slate-100 text-slate-700 shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">{bookingTarget}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Mục tiêu hợp tác</div>
            </div>
          </div>

          {/* 2. Qualified */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Qualified</span>
              <div className="p-1 rounded bg-blue-100 text-blue-700 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">{campaign.qualifiedCount ?? 185}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Đủ điều kiện</div>
            </div>
          </div>

          {/* 3. Contacted */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Contacted</span>
              <div className="p-1 rounded bg-indigo-100 text-indigo-700 shrink-0">
                <Send className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">{campaign.contactedCount}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Đã liên hệ</div>
            </div>
          </div>

          {/* 4. Replied */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Replied</span>
              <div className="p-1 rounded bg-purple-100 text-purple-700 shrink-0">
                <MessageSquare className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-purple-700">{campaign.repliedCount ?? 68}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{campaign.replyRate}% tỷ lệ reply</div>
            </div>
          </div>

          {/* 5. Accepted (User Highlight: 42 / 50, Remaining: 8) */}
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-emerald-700 mb-1">
              <span className="text-xs font-bold text-emerald-800 leading-snug break-words">Accepted</span>
              <div className="p-1 rounded bg-emerald-100 text-emerald-700 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-emerald-700">{acceptedCreators} / {bookingTarget}</div>
              <div className="text-[10px] font-semibold text-emerald-800 mt-0.5">
                Remaining: {remainingCreators}
              </div>
            </div>
          </div>

          {/* 6. Shipping Updated */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Đã cập nhật vận đơn</span>
              <div className="p-1 rounded bg-teal-100 text-teal-700 shrink-0">
                <Truck className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-teal-700">{campaign.shippingUpdatedCount || campaign.sampleSentCount || 36}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Mã vận đơn bưu cục</div>
            </div>
          </div>

          {/* 7. Posted */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Posted</span>
              <div className="p-1 rounded bg-emerald-100 text-emerald-700 shrink-0">
                <Video className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">{campaign.postedCount}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Đã lên video</div>
            </div>
          </div>

          {/* 8. Completed (CORE METRIC) */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs min-w-0 min-h-[105px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 text-slate-400 mb-1">
              <span className="text-xs font-medium text-slate-600 leading-snug break-words">Completed</span>
              <div className="p-1 rounded bg-indigo-100 text-indigo-700 shrink-0">
                <Award className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-indigo-700">{currentCampaign.completedCount ?? 14}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Hoàn tất hợp tác</div>
            </div>
          </div>
        </div>
      </div>

      {/* Section: Kanban Pipeline & Filtering Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <span>KANBAN PIPELINE TIẾP CẬN KOC</span>
              <span className="text-xs font-normal text-slate-400">
                ({filteredCreators.length} / {campaignCreators.length} KOCs)
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              Kéo thả thẻ trực tiếp giữa các cột hoặc bấm nút Chuyển để cập nhật trạng thái
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search filter */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm KOC trong campaign..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-52 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Priority filter */}
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value as any)}
              className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none"
            >
              <option value="ALL">Mọi độ ưu tiên</option>
              <option value="High">Ưu tiên cao (High)</option>
              <option value="Medium">Trung bình (Medium)</option>
              <option value="Low">Thấp (Low)</option>
            </select>

            {/* View switcher */}
            <div className="flex flex-wrap items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 gap-0.5">
              <button
                onClick={() => setViewMode('kanban')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>Bảng danh sách</span>
              </button>
              <button
                id="btn-switch-campaign-analytics"
                onClick={() => setViewMode('analytics')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  viewMode === 'analytics'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Báo cáo hiệu quả</span>
              </button>
              <button
                onClick={() => setViewMode('product_info')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  viewMode === 'product_info'
                    ? 'bg-white text-rose-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-rose-500" />
                <span>Thông tin sản phẩm</span>
              </button>
              <button
                onClick={() => setViewMode('outreach_setup')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  viewMode === 'outreach_setup'
                    ? 'bg-white text-rose-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                <span>Thiết lập tiếp cận</span>
              </button>
            </div>
          </div>
        </div>

        {/* Content Container: Kanban vs Table vs Analytics */}
        {viewMode === 'kanban' ? (
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <KanbanBoard
              creators={filteredCreators}
              onSelectCreator={onSelectCreator}
              onUpdateStatus={onUpdateCreatorStatus}
            />
          </div>
        ) : viewMode === 'table' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="p-3.5">Creator</th>
                    <th className="p-3.5">Ngành hàng</th>
                    <th className="p-3.5">Trạng thái</th>
                    <th className="p-3.5">Followers</th>
                    <th className="p-3.5">GMV 30D</th>
                    <th className="p-3.5">AI Fit Score</th>
                    <th className="p-3.5">Ưu tiên</th>
                    <th className="p-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCreators.map((creator) => (
                    <tr
                      key={creator.id}
                      onClick={() => onSelectCreator(creator)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                    >
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={creator.avatar || undefined}
                            alt={creator.fullName}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200"
                          />
                          <div>
                            <div className="font-bold text-slate-900 hover:text-indigo-600">
                              {creator.fullName}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              @{creator.username}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium text-[11px]">
                          {creator.niche}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <StatusBadge status={creator.status} size="sm" />
                      </td>
                      <td className="p-3.5 font-medium text-slate-700">
                        {creator.metrics.followersDisplay}
                      </td>
                      <td className="p-3.5 font-bold text-emerald-600">
                        {creator.metrics.gmv30DDisplay}
                      </td>
                      <td className="p-3.5">
                        <AIScoreBadge score={creator.aiAnalysis.productFitScore} size="sm" />
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            creator.priority === 'High'
                              ? 'bg-rose-50 text-rose-700'
                              : creator.priority === 'Medium'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {creator.priority}
                        </span>
                      </td>
                      <td className="p-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onSelectCreator(creator)}
                          className="px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                        >
                          Chi tiết & Outreach
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : viewMode === 'analytics' ? (
          <CampaignAnalyticsSection
            campaign={currentCampaign}
            onUpdateCampaignSales={handleUpdateCampaignSales}
            onShowToast={onShowToast}
          />
        ) : viewMode === 'product_info' ? (
          <ProductCampaignSection
            initialInfo={currentCampaign.productInfo}
            companyProducts={products.filter((p) => p.companyId === company.id)}
            company={company}
            onSave={(updatedInfo) => {
              setCurrentCampaign((prev) => ({ ...prev, productInfo: updatedInfo }));
              onShowToast?.('Đã lưu thông tin sản phẩm', 'Dữ liệu đã được cập nhật cho chiến dịch.', 'success');
            }}
          />
        ) : (
          <OutreachSetupWorkspace
            activeCompany={company}
            companies={companies.length ? companies : [company]}
            campaigns={campaigns.length ? campaigns : [currentCampaign]}
            products={products}
            creators={campaignCreators}
            onGenerateSuccess={(newItems) => {
              if (onAddOutreachItems) onAddOutreachItems(newItems);
              onShowToast?.(
                'Tạo tin nhắn thành công!',
                `Đã chuyển ${newItems.length} KOC sang hàng đợi Outreach Queue.`,
                'success'
              );
            }}
            onShowToast={(title, desc, typ) => onShowToast?.(title, desc, typ)}
          />
        )}
      </div>

      {/* Campaign Activity History Log */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Nhật ký hoạt động chiến dịch (Campaign Activity History)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Người phụ trách chính: <strong className="text-slate-700">{currentUser.name}</strong> ({currentUser.role})
          </span>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors">
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
              {currentUser.initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-800">
                  {currentUser.name} đã cập nhật pipeline KOC và duyệt danh sách gửi mẫu trải nghiệm
                </span>
                <span className="text-slate-400">Hôm nay, 10:15</span>
              </div>
              <p className="text-slate-500 text-[11px] mt-0.5">
                Chuyển 2 Creator sang trạng thái &quot;Đã gửi mẫu&quot; và kích hoạt theo dõi vận đơn bưu cục.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors">
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
              {currentUser.initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-800">
                  {currentUser.name} đã điều chỉnh KPI và cấu hình AI Brand Knowledge
                </span>
                <span className="text-slate-400">Hôm qua, 16:30</span>
              </div>
              <p className="text-slate-500 text-[11px] mt-0.5">
                Thiết lập thông số target KOC ({campaign.targetCreators} Creators) và tiêu chuẩn fit score tối thiểu 80%.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors">
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
              {currentUser.initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-800">
                  {currentUser.name} đã khởi tạo chiến dịch {campaign.name}
                </span>
                <span className="text-slate-400">{campaign.startDate}</span>
              </div>
              <p className="text-slate-500 text-[11px] mt-0.5">
                Chiến dịch được phê duyệt và phân bổ ngân sách triển khai cho ngành {campaign.productCategory}.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Thêm KOC vào Campaign */}
      {showAddModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowAddModal(false);
              }
            }}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-[110] bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[85vh] p-5 space-y-4 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Thêm KOC vào {campaign.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Chọn từ danh sách Creator trong workspace {company.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600"
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1 flex-1">
                {availableWorkspaceCreators.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={c.avatar || undefined}
                        alt={c.fullName}
                        className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">{c.fullName}</div>
                        <div className="text-[11px] text-slate-400">@{c.username} • {c.niche}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddCreatorToCampaign(c)}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
