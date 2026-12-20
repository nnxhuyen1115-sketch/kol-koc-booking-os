import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Share2,
  Bookmark,
  ExternalLink,
  MessageCircle,
  Mail,
  Instagram,
  Play,
  CheckCircle,
  CheckCircle2,
  Sparkles,
  Calendar,
  MapPin,
  TrendingUp,
  Clock,
  Eye,
  Heart,
  Plus,
  Send,
  MoreHorizontal,
  Copy,
  Phone,
  Video,
  FileText,
  Users,
  BarChart3,
  History,
  X,
  Truck,
  Database,
  ArrowRightLeft,
  FileSpreadsheet
} from 'lucide-react';
import { Creator, Company, NavigationRoute, ShippingInfo, ContentTracking, OptionalPerformance, BookingRecord } from '../types';
import { currentUser } from '../data/currentUser';
import { StatusBadge } from '../components/common/StatusBadge';
import { AIScoreBadge } from '../components/common/AIScoreBadge';
import { CreatorAvatar } from '../components/common/CreatorAvatar';
import { AIAnalysisPanel } from '../components/creators/AIAnalysisPanel';
import { AIOutreachGenerator } from '../components/creators/AIOutreachGenerator';
import { ShippingInfoSection } from '../components/creators/ShippingInfoSection';
import { ContentTrackingSection } from '../components/creators/ContentTrackingSection';
import { OptionalPerformanceSection } from '../components/creators/OptionalPerformanceSection';
import { getCreatorRelationshipData } from '../data/mockCollaborations';
import { CreatorRelationshipSection, CreatorRelationshipBadge } from '../components/creators/CreatorRelationshipSection';
import { UpdateAirContentModal } from '../components/creators/UpdateAirContentModal';
import { BOOKING_STATUS_CONFIG } from '../data/mockBookingOperations';
import { ProductBadge } from '../components/common/ProductBadge';

interface CreatorDetailPageProps {
  creator: Creator;
  activeCompany: Company;
  bookingRecords?: BookingRecord[];
  onBack: () => void;
  onNavigate: (route: NavigationRoute) => void;
  onMarkSent: (creatorId: string) => void;
  onUpdateAirContent?: (data: {
    creatorId: string;
    publishedContentUrl: string;
    actualPostDate: string;
    platform: 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';
    codeAds?: string;
    notes?: string;
  }) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
  onOpenCopilot?: (prompt?: string, contextOverride?: any) => void;
}

export const CreatorDetailPage: React.FC<CreatorDetailPageProps> = ({
  creator,
  activeCompany,
  bookingRecords,
  onBack,
  onNavigate,
  onMarkSent,
  onUpdateAirContent,
  onShowToast,
  onOpenCopilot
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'shipping' | 'content' | 'metrics' | 'audience' | 'history' | 'notes'>('overview');
  const [creatorStatus, setCreatorStatus] = useState(creator.status);
  const [showUpdateAirModal, setShowUpdateAirModal] = useState(false);
  const [notesText, setNotesText] = useState(creator.notes || 'Creator rất hào hứng với sản phẩm. Đã liên hệ sơ bộ qua Zalo, theo dõi tiếp nhận mã vận đơn từ bộ phận fulfillment.');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(creator.campaignName || 'Summer Travel 2026');

  // Lock body scroll while campaign modal is active
  useEffect(() => {
    if (!showCampaignModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showCampaignModal]);

  // Close on Escape key press
  useEffect(() => {
    if (!showCampaignModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCampaignModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCampaignModal]);

  // Creator relationship data is derived from the real imported booking rows.
  const relationshipData = React.useMemo(() => {
    const handle = creator.username.replace(/^@/, '').toLowerCase();
    const records = (bookingRecords || []).filter((record) => record.creatorId.replace(/^@/, '').toLowerCase() === handle);
    const history = records.map((record) => ({
      id: record.bookingRecordId,
      period: record.castingDate || record.createdAt || '',
      date: record.castingDate || record.createdAt || '',
      companyName: record.companyId || '', companyId: record.companyId,
      campaignName: record.campaignName || '', productName: record.productName || '',
      productVariant: record.productVariant || '', bookingStatus: record.bookingStatus || 'Accepted',
      contentStatus: record.contentStatus || (record.publishedContentUrl ? 'Posted' : 'Chờ Air'),
      trackingStatus: record.shippingStatus || (record.trackingCode ? 'Shipped' : 'Pending'),
      publishedLink: record.publishedContentUrl || '', compensationType: 'Chưa cập nhật',
      commissionRate: record.commissionRate || '—', bookingFee: record.quote || '—', note: record.leaderNote || ''
    })) as any;
    return getCreatorRelationshipData({ ...creator, collaborationHistory: history });
  }, [bookingRecords, creator]);
  const sourceBooking = React.useMemo(() => {
    const handle = creator.username.replace(/^@/, '').toLowerCase();
    return (bookingRecords || []).filter((record) => record.creatorId.replace(/^@/, '').toLowerCase() === handle)
      .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))[0];
  }, [bookingRecords, creator.username]);

  // Workflow sections state
  const [shippingInfo, setShippingInfo] = useState<ShippingInfo>(
    creator.shippingInfo || sourceBooking ? {
      ...(creator.shippingInfo || {}),
      carrier: 'GHTK',
      trackingCode: creator.shippingInfo?.trackingCode || sourceBooking?.trackingCode || creator.sampleTrackingCode || '',
      status: (creator.status === 'shipping_updated' || creator.status === 'posted' || creator.status === 'completed') ? 'has_tracking' : 'has_tracking',
      updatedDate: sourceBooking?.updatedAt || sourceBooking?.shippingDate || '',
      notes: sourceBooking?.leaderNote || ''
    } : {
      carrier: 'GHTK', trackingCode: '', status: 'no_tracking', updatedDate: '', notes: ''
    }
  );

  const [contentTracking, setContentTracking] = useState<ContentTracking>(
    creator.contentTracking || sourceBooking ? {
      ...(creator.contentTracking || {}),
      scheduledAirDate: sourceBooking?.plannedPostDate || '',
      draftVideoUrl: '',
      leaderApproval: 'pending',
      liveVideoUrl: '',
      actualAirDate: sourceBooking?.actualPostDate || '',
      adsCode: sourceBooking?.adsCode || '',
      status: (creator.status === 'posted' || creator.status === 'completed') ? 'live' : 'approved',
      notes: sourceBooking?.leaderNote || ''
    } : { scheduledAirDate: '', draftVideoUrl: '', leaderApproval: 'pending', liveVideoUrl: '', actualAirDate: '', adsCode: '', status: 'waiting_video', notes: '' }
  );

  const [optionalPerformance, setOptionalPerformance] = useState<OptionalPerformance>(
    creator.optionalPerformance || sourceBooking ? {
      ...(creator.optionalPerformance || {}),
      gmv: undefined,
      orders: undefined,
      revenue: undefined,
      conversionRate: undefined,
      roi: undefined,
      adsCode: undefined,
      leaderNote: sourceBooking?.leaderNote || ''
    } : {}
  );

  const handleUpdateShipping = (newInfo: ShippingInfo) => {
    setShippingInfo(newInfo);
    if (creatorStatus === 'accepted' || creatorStatus === 'qualified' || creatorStatus === 'contacted' || creatorStatus === 'new') {
      setCreatorStatus('shipping_updated');
    }
    if (onMarkSent) {
      onMarkSent(creator.id);
    }
  };

  const availableCampaigns = [
    'Summer Travel 2026',
    'Mega Sale TikTok Shop Q3',
    'KOL/KOC Seeding Launch',
    'Back To School Essentials',
    'Cozy Home Winter Collection'
  ];

  const handleCopyMessage = (text: string) => {
    navigator.clipboard?.writeText(text);
    onShowToast('Đã sao chép tin nhắn AI!', 'Nội dung outreach đã được lưu vào bộ nhớ tạm.', 'success');
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    onShowToast(`Đã sao chép ${label}!`, text, 'success');
  };

  const handleSaveNotes = () => {
    onShowToast('Đã lưu ghi chú!', 'Thông tin lịch sử trao đổi đã được cập nhật thành công.', 'success');
  };

  const handleAssignCampaign = (camp: string) => {
    setSelectedCampaign(camp);
    setShowCampaignModal(false);
    onShowToast('Đã thêm KOC vào Campaign!', `Gán creator @${creator.username} vào "${camp}"`, 'success');
  };

  const handleContactNow = () => {
    // Smooth scroll down to AI Outreach section
    const el = document.getElementById('ai-outreach-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
    onShowToast('Chuyển tới tin nhắn AI Outreach', 'Vui lòng chọn kênh (Zalo, TikTok, Email) để bắt đầu.', 'info');
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại danh sách</span>
        </button>

        <div className="flex items-center gap-2">
          <StatusBadge status={creatorStatus} size="md" />

          {/* Action: Hỏi AI */}
          <button
            onClick={() => onOpenCopilot?.(undefined, { type: 'creator', creator })}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-800 bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 hover:bg-rose-100 rounded-lg shadow-2xs transition-all cursor-pointer"
            title="Mở Trợ lý AI cho KOC này"
          >
            <Sparkles className="w-3.5 h-3.5 text-rose-600" />
            <span>Hỏi AI</span>
          </button>

          {/* Action: Cập nhật bài đã Air */}
          <button
            onClick={() => setShowUpdateAirModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Video className="w-3.5 h-3.5 text-rose-600" />
            <span>Cập nhật bài đã Air</span>
          </button>

          {/* Action: Thêm vào Campaign */}
          <button
            onClick={() => setShowCampaignModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-indigo-600" />
            <span>Thêm vào Campaign</span>
          </button>

          {/* Action: Liên hệ ngay */}
          <button
            onClick={handleContactNow}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Liên hệ ngay</span>
          </button>

          {/* Action: More Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs transition-colors"
              title="Tùy chọn khác"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30 text-xs text-slate-700 animate-in fade-in">
                <button
                  onClick={() => {
                    handleCopyText(`https://tiktok.com/@${creator.username}`, 'link profile');
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2"
                >
                  <Share2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Sao chép link KOC</span>
                </button>
                <button
                  onClick={() => {
                    onShowToast('Đã lưu KOC vào danh sách quan tâm', undefined, 'info');
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2"
                >
                  <Bookmark className="w-3.5 h-3.5 text-slate-400" />
                  <span>Lưu vào Bookmark</span>
                </button>
                <button
                  onClick={() => {
                    onShowToast('Xuất báo cáo PDF KOC', 'Đang tải về bản tóm tắt phân tích hiệu suất KOC...', 'info');
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>Xuất báo cáo KOC (PDF)</span>
                </button>
                <div className="border-t border-slate-100 my-1" />
                <button
                  onClick={() => {
                    onShowToast('Đã chuyển KOC vào danh sách từ chối/loại', undefined, 'info');
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                >
                  <span>Loại bỏ (Reject)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Left Main Content (7 cols) + Right AI Analysis (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT / MAIN CONTENT */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-5">
          {/* Creator Profile Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="relative shrink-0">
                <CreatorAvatar
                  avatarUrl={creator.avatar_url ?? creator.avatar}
                  avatarSource={creator.avatar_source}
                  name={creator.fullName}
                  username={creator.username}
                  size="2xl"
                  shape="rounded"
                  showSourceBadge
                />
                <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-xs">
                  <CheckCircle2 className="w-5 h-5 text-blue-500 fill-blue-50" />
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      {creator.fullName}
                      <span title="Tài khoản Creator đã xác thực">
                        <CheckCircle2 className="w-4 h-4 text-blue-500 fill-blue-100 inline" />
                      </span>
                      <AIScoreBadge score={creator.aiAnalysis.productFitScore} size="sm" />
                      <CreatorRelationshipBadge status={relationshipData.summary.relationshipStatus} size="sm" />
                    </h1>
                    <div className="text-xs text-slate-400 font-mono mt-0.5">
                      @{creator.username}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-md">
                  {!['koc', 'travel', 'koc travel', 'koc / travel'].includes((creator.niche || '').trim().toLowerCase()) ? creator.niche : 'Chưa có dữ liệu'}
                    </span>
                    <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {creator.location}
                    </span>
                  </div>
                </div>

                {/* Bio */}
                <p className="mt-3 text-xs text-slate-600 leading-relaxed italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  "{creator.bio}"
                </p>

                {/* Tags */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {creator.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Statistics: 5 Key Metrics */}
            <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-[11px] text-slate-400 font-medium">Followers</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {creator.kalodataMetrics?.followers !== undefined && creator.kalodataMetrics?.followers !== null ? Number(creator.kalodataMetrics.followers).toLocaleString('vi-VN') : 'Chưa đồng bộ'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-[11px] text-slate-400 font-medium">GMV 30D</div>
                <div className="text-base font-bold text-emerald-600 mt-0.5">
                  {creator.kalodataMetrics?.revenue30d !== undefined && creator.kalodataMetrics?.revenue30d !== null
                    ? `${Number(creator.kalodataMetrics.revenue30d).toLocaleString('vi-VN')} đ`
                    : 'Chưa đồng bộ'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-[11px] text-slate-400 font-medium">Engagement</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {creator.kalodataMetrics?.engagement !== undefined && creator.kalodataMetrics?.engagement !== null
                    ? `${creator.kalodataMetrics.engagement}%` : '—'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-[11px] text-slate-400 font-medium">Avg Views</div>
                <div className="text-base font-bold text-indigo-600 mt-0.5">
                  {creator.metrics.avgViewsDisplay}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 col-span-2 sm:col-span-1">
                <div className="text-[11px] text-slate-400 font-medium">Videos 30D</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {creator.metrics.postsCount || 12} videos
                </div>
              </div>
            </div>

            {/* Contact Channels Block */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  THÔNG TIN LIÊN HỆ (CONTACT)
                </span>
                <span className="text-[11px] text-slate-400">Click để sao chép thông tin</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {/* TikTok */}
                <button
                  onClick={() => handleCopyText(creator.contact.tiktok, 'TikTok ID')}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 font-medium block">TikTok</span>
                    <span className="text-xs font-semibold text-slate-800 truncate block">
                      {creator.contact.tiktok}
                    </span>
                  </div>
                  <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                </button>

                {/* Instagram */}
                <button
                  onClick={() => {
                    if (creator.contact.instagram) {
                      handleCopyText(creator.contact.instagram, 'Instagram handle');
                    } else {
                      onShowToast('Chưa có thông tin Instagram', undefined, 'info');
                    }
                  }}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 font-medium block">Instagram</span>
                    <span className="text-xs font-semibold text-slate-800 truncate block">
                      {creator.contact.instagram || 'Chưa cập nhật'}
                    </span>
                  </div>
                  <Instagram className="w-3.5 h-3.5 text-pink-500 shrink-0 ml-1" />
                </button>

                {/* Email */}
                <button
                  onClick={() => {
                    if (creator.contact.email) {
                      handleCopyText(creator.contact.email, 'Email');
                    } else {
                      onShowToast('Chưa có thông tin Email', undefined, 'info');
                    }
                  }}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 font-medium block">Email</span>
                    <span className="text-xs font-semibold text-slate-800 truncate block">
                      {creator.contact.email || 'Chưa cập nhật'}
                    </span>
                  </div>
                  <Mail className="w-3.5 h-3.5 text-indigo-500 shrink-0 ml-1" />
                </button>

                {/* Zalo */}
                <button
                  onClick={() => {
                    if (creator.contact.zalo) {
                      handleCopyText(creator.contact.zalo, 'Zalo SĐT');
                    } else {
                      onShowToast('Chưa có thông tin Zalo', undefined, 'info');
                    }
                  }}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50/60 hover:bg-blue-100/60 border border-blue-200/80 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] text-blue-500 font-medium block">Zalo</span>
                    <span className="text-xs font-semibold text-blue-800 truncate block">
                      {creator.contact.zalo || 'Chưa cập nhật'}
                    </span>
                  </div>
                  <MessageCircle className="w-3.5 h-3.5 text-blue-600 shrink-0 ml-1" />
                </button>
              </div>
            </div>

            {/* Data Lineage Info Strip */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 bg-rose-50/30 p-2.5 rounded-xl border border-rose-100/60">
              <div className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-rose-500" />
                <span className="font-bold text-slate-700">Data Lineage:</span>
                <span>
                  Source: <strong className="text-slate-800">{creator.dataLineage?.source || 'Google Sheet'}</strong>
                </span>
                <span>•</span>
                <span>
                  Last Synced: <strong className="text-slate-800">{creator.dataLineage?.lastSynced || creator.kalodataLastSyncedAt || '—'}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span>
                  Enriched By: <strong className="text-purple-700 font-semibold">{creator.dataLineage?.enrichedBy || (creator.kalodataSyncStatus === 'synced' ? 'Kalodata' : '—')}</strong>
                </span>
                <span>•</span>
                <span>
                  Last Updated By: <strong className="text-slate-800">{creator.dataLineage?.lastUpdatedBy || 'Xuân Huyền'}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="flex border-b border-slate-200 bg-slate-50/60 px-2 pt-1 gap-1 overflow-x-auto">
              {[
                { id: 'overview', label: 'Tổng quan' },
                { id: 'history', label: 'Lịch sử hợp tác' },
                { id: 'shipping', label: 'Vận chuyển & Bài đăng' },
                { id: 'content', label: 'Nội dung' },
                { id: 'metrics', label: 'Chỉ số' },
                { id: 'audience', label: 'Audience' },
                { id: 'notes', label: 'Ghi chú' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
                    activeTab === tab.id
                      ? 'border-indigo-600 text-indigo-600 bg-white'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5">
              {/* Tab: Overview */}
              {activeTab === 'overview' && (
                <div className="space-y-4 text-xs text-slate-600">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <h4 className="font-semibold text-slate-800 mb-1">Chiến dịch gán hiện tại</h4>
                      <p className="text-indigo-600 font-bold text-sm">
                        {selectedCampaign}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Workspace: <span className="font-medium text-slate-600">{activeCompany.name}</span>
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <h4 className="font-semibold text-slate-800 mb-1">Lần tương tác gần nhất</h4>
                      <p className="text-slate-800 font-bold text-sm">
                        {creator.lastContactDate || 'Hôm nay lúc 10:30'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">Kênh: Zalo Official / SĐT</p>
                    </div>
                  </div>

                  {/* CREATOR RELATIONSHIP & COLLABORATION HISTORY */}
                  <CreatorRelationshipSection
                    summary={relationshipData.summary}
                    history={relationshipData.history}
                    products={relationshipData.products}
                    onShowToast={onShowToast}
                  />

                  {/* THÔNG TIN VẬN CHUYỂN */}
                  <ShippingInfoSection
                    shippingInfo={shippingInfo}
                    creatorStatus={creatorStatus}
                    onUpdateShipping={handleUpdateShipping}
                    onShowToast={onShowToast}
                  />

                  {/* THEO DÕI NỘI DUNG */}
                  <ContentTrackingSection
                    contentTracking={contentTracking}
                    onUpdateContentTracking={setContentTracking}
                    onShowToast={onShowToast}
                  />

                  {/* CHỈ SỐ HIỆU SUẤT (OPTIONAL METRICS) */}
                  <OptionalPerformanceSection
                    performance={optionalPerformance}
                    onUpdatePerformance={setOptionalPerformance}
                    onShowToast={onShowToast}
                  />
                </div>
              )}

              {/* Tab: Dedicated Shipping & Content Tracking */}
              {activeTab === 'shipping' && (
                <div className="space-y-4">
                  <ShippingInfoSection
                    shippingInfo={shippingInfo}
                    creatorStatus={creatorStatus}
                    onUpdateShipping={handleUpdateShipping}
                    onShowToast={onShowToast}
                  />

                  <ContentTrackingSection
                    contentTracking={contentTracking}
                    onUpdateContentTracking={setContentTracking}
                    onShowToast={onShowToast}
                  />

                  <OptionalPerformanceSection
                    performance={optionalPerformance}
                    onUpdatePerformance={setOptionalPerformance}
                    onShowToast={onShowToast}
                  />
                </div>
              )}

              {/* Tab: Content (MAIN CONTENT: Video Cards) */}
              {(activeTab === 'content' || activeTab === 'overview') && (
                <div className={activeTab === 'overview' ? 'mt-4 pt-4 border-t border-slate-100' : ''}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      NỘI DUNG GẦN ĐÂY (MOCK RECENT VIDEOS)
                    </h3>
                    <span className="text-[11px] text-slate-400">Video reels & shorts tiêu biểu</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {creator.recentVideos && creator.recentVideos.length > 0 ? (
                      creator.recentVideos.map((v) => (
                        <div
                          key={v.id}
                          onClick={() => onShowToast('Mở xem video demo', v.title, 'info')}
                          className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 cursor-pointer shadow-xs hover:shadow-md transition-all flex flex-col"
                        >
                          <div className="aspect-9/14 relative overflow-hidden bg-slate-800">
                            <img
                              src={v.thumbnail || undefined}
                              alt={v.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90"
                            />
                            {/* Play overlay badge */}
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center group-hover:bg-black/10 transition-colors">
                              <div className="w-8 h-8 rounded-full bg-white/80 backdrop-blur-xs flex items-center justify-center text-slate-900">
                                <Play className="w-4 h-4 fill-slate-900 ml-0.5" />
                              </div>
                            </div>

                            {/* Platform badge */}
                            <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-xs text-[10px] text-white font-medium">
                              {v.platform || 'TikTok'}
                            </div>

                            {/* Views badge */}
                            <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-xs text-[10px] text-white font-medium flex items-center gap-1">
                              <Eye className="w-3 h-3 text-slate-300" />
                              {v.views}
                            </div>

                            {/* Engagement badge */}
                            <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-xs text-[10px] text-white font-mono flex items-center gap-0.5">
                              <Heart className="w-2.5 h-2.5 text-rose-400 fill-rose-400" />
                              {v.engagement || `${creator.metrics.engagementRate}%`}
                            </div>
                          </div>

                          <div className="p-2.5 bg-white text-left flex-1 flex flex-col justify-between">
                            <p className="text-[11px] font-semibold text-slate-800 line-clamp-2 leading-tight">
                              {v.title}
                            </p>
                            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                              <span>{v.date}</span>
                              <span className="text-indigo-600 font-medium">{v.category}</span>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-4 py-8 text-center text-xs text-slate-400">
                        Chưa đồng bộ danh sách video.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab: Detailed Metrics */}
              {activeTab === 'metrics' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[11px]">Tỷ lệ hoàn thành video</span>
                      <div className="font-bold text-slate-800 text-sm mt-0.5">42.8%</div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[11px]">Tỷ lệ click link (CTR)</span>
                      <div className="font-bold text-indigo-600 text-sm mt-0.5">5.4%</div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[11px]">Doanh số TB/video</span>
                      <div className="font-bold text-emerald-600 text-sm mt-0.5">₫26.5M</div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-indigo-50/50 rounded-xl border border-indigo-100 text-slate-700 leading-relaxed">
                    <p className="font-semibold text-indigo-900 mb-1">Đánh giá hiệu suất tổng thể</p>
                    <p className="text-[11px]">
                      Creator duy trì phong độ ra video đều đặn 3 video/tuần. Thời lượng người xem giữ chân cao nhất ở 15 giây đầu tiên khi mở đầu bằng vấn đề thực tế hoặc thử thách.
                    </p>
                  </div>
                </div>
              )}

              {/* Tab: Audience */}
              {activeTab === 'audience' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="font-bold text-slate-800 block mb-2.5">Nhóm tuổi khán giả</span>
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span>18–24 tuổi</span>
                            <span className="font-bold text-slate-900">48%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-indigo-600 h-full rounded-full" style={{ width: '48%' }} />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span>25–34 tuổi</span>
                            <span className="font-bold text-slate-900">39%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-indigo-500 h-full rounded-full" style={{ width: '39%' }} />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span>35+ tuổi</span>
                            <span className="font-bold text-slate-900">13%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-slate-400 h-full rounded-full" style={{ width: '13%' }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="font-bold text-slate-800 block mb-2.5">Giới tính & Khu vực</span>
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span>Nữ giới</span>
                            <span className="font-bold text-slate-900">58%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-pink-500 h-full rounded-full" style={{ width: '58%' }} />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span>Nam giới</span>
                            <span className="font-bold text-slate-900">42%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-blue-500 h-full rounded-full" style={{ width: '42%' }} />
                          </div>
                        </div>
                        <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-500 flex justify-between">
                          <span>Khu vực chính:</span>
                          <span className="font-semibold text-slate-800">Hà Nội (38%), TP.HCM (32%)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: History (Lịch sử hợp tác & Dòng thời gian) */}
              {activeTab === 'history' && (
                <div className="space-y-5">
                  {/* BOOKING OPERATIONS RECORDS TABLE (Requirement 13) */}
                  <div className="bg-white rounded-2xl border border-rose-100/90 p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/60 pb-3 mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center text-xs shadow-2xs">
                          <FileSpreadsheet className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                            LỊCH SỬ HỢP TÁC (BOOKING RECORDS)
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Đồng bộ Google Sheet
                            </span>
                          </h4>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Chi tiết các Booking record đã được chốt và quản lý trong module Booking Operations
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => onNavigate('booking-operations')}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 rounded-xl transition-colors cursor-pointer"
                      >
                        <span>Mở module Theo dõi Booking</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Booking Records Table */}
                    {(() => {
                      const allBookings = bookingRecords || [];
                      const creatorBookingList = allBookings.filter(
                        (b) =>
                          b.creatorProfileId === creator.id ||
                          b.creatorId === `@${creator.username}` ||
                          b.creatorId === creator.username ||
                          b.creatorName === creator.fullName
                      );

                      if (creatorBookingList.length === 0) {
                        return (
                          <div className="py-10 px-4 rounded-2xl bg-slate-50/50 border border-dashed border-slate-200 text-center space-y-3">
                            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                              <Calendar className="w-5 h-5" />
                            </div>
                            <div className="space-y-0.5">
                              <h4 className="text-sm font-bold text-slate-800">Chưa có lịch sử Booking</h4>
                              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                                Creator này chưa có bản ghi booking nào trong hệ thống.
                              </p>
                            </div>
                            <button
                              onClick={() => onNavigate('booking-operations')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors cursor-pointer shadow-2xs"
                            >
                              <span>Đến module Theo dõi Booking</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div className="overflow-x-auto -mx-5 px-5">
                          <table className="w-full text-left text-xs border-collapse min-w-[750px]">
                            <thead>
                              <tr className="border-b border-rose-100/80 bg-rose-50/40 text-slate-600 text-[11px] font-semibold">
                                <th className="py-2.5 px-3 rounded-l-lg">Mã Booking</th>
                                <th className="py-2.5 px-3">Product</th>
                                <th className="py-2.5 px-3">Campaign</th>
                                <th className="py-2.5 px-3 text-right">Quote</th>
                                <th className="py-2.5 px-3 text-center">Commission</th>
                                <th className="py-2.5 px-3">Tracking</th>
                                <th className="py-2.5 px-3 text-center">Air Date</th>
                                <th className="py-2.5 px-3 text-center">Content Link</th>
                                <th className="py-2.5 px-3 rounded-r-lg text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-rose-100/50">
                              {creatorBookingList.map((rec: BookingRecord, idx: number) => {
                                const statusCfg = (BOOKING_STATUS_CONFIG as any)[rec.bookingStatus] || {
                                  label: rec.bookingStatus,
                                  bg: 'bg-slate-100',
                                  text: 'text-slate-700',
                                  border: 'border-slate-200',
                                  dot: 'bg-slate-400'
                                };
                                return (
                                  <tr key={idx} className="hover:bg-rose-50/30 transition-colors">
                                    <td className="py-3 px-3 font-mono font-bold text-rose-700 whitespace-nowrap">
                                      {rec.bookingRecordId}
                                    </td>
                                    <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                      <ProductBadge
                                        name={rec.productName || 'Sản phẩm'}
                                        colorKey={rec.colorKey}
                                        productId={rec.productId}
                                        variant={rec.productVariant}
                                        size="sm"
                                      />
                                    </td>
                                    <td className="py-3 px-3 text-slate-600">
                                      {rec.campaignName}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-slate-800 whitespace-nowrap">
                                      {rec.quote || '—'}
                                    </td>
                                    <td className="py-3 px-3 text-center text-slate-700 whitespace-nowrap">
                                      {rec.commissionRate || '10% – 12%'}
                                    </td>
                                    <td className="py-3 px-3 whitespace-nowrap">
                                      {rec.trackingCode ? (
                                        <span className="font-mono text-slate-800 text-[11px] bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200">
                                          {rec.trackingCode}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 italic">Chưa có</span>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 text-center font-mono text-slate-700 whitespace-nowrap">
                                      {rec.actualPostDate || rec.plannedPostDate || '—'}
                                    </td>
                                    <td className="py-3 px-3 text-center whitespace-nowrap">
                                      {rec.publishedContentUrl ? (
                                        <a
                                          href={rec.publishedContentUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="text-rose-600 hover:underline inline-flex items-center gap-1 font-medium"
                                        >
                                          <span>Video</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      ) : (
                                        <span className="text-slate-400">—</span>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 text-center whitespace-nowrap">
                                      <span
                                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                                        {statusCfg.label}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                  </div>

                  <CreatorRelationshipSection
                    summary={relationshipData.summary}
                    history={relationshipData.history}
                    products={relationshipData.products}
                    onShowToast={onShowToast}
                  />

                  {/* Workflow Log */}
                  <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-rose-100/60 pb-3 mb-4">
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                        NHẬT KÝ TƯƠNG TÁC GẦN ĐÂY
                      </h4>
                      <span className="text-[11px] text-slate-400">Dòng thời gian hoạt động</span>
                    </div>

                    <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-rose-100">
                      <div className="relative">
                        <div className="absolute -left-6 top-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-4 ring-white" />
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-700">Gửi mẫu trải nghiệm thành công</span>
                            <span>Hôm qua, 14:30</span>
                          </div>
                          <p className="text-slate-600 mt-1">Đã đóng gói và phát hành mã vận đơn qua đối tác giao hàng.</p>
                          <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="w-4 h-4 rounded-full bg-rose-500 text-white font-bold flex items-center justify-center text-[9px]">
                              {currentUser.initials}
                            </span>
                            <span>Người thực hiện: <strong className="text-slate-700">{currentUser.name}</strong> ({currentUser.role})</span>
                          </div>
                        </div>
                      </div>

                      <div className="relative">
                        <div className="absolute -left-6 top-0.5 w-3.5 h-3.5 rounded-full bg-purple-500 ring-4 ring-white" />
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-700">KOC phản hồi quan tâm</span>
                            <span>19/05/2026, 11:20</span>
                          </div>
                          <p className="text-slate-600 mt-1">Creator đồng ý nhận sample để quay video review thực tế.</p>
                        </div>
                      </div>

                      <div className="relative">
                        <div className="absolute -left-6 top-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 ring-4 ring-white" />
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-700">Outreach qua Zalo</span>
                            <span>18/05/2026, 09:15</span>
                          </div>
                          <p className="text-slate-600 mt-1">Gửi tin nhắn mẫu mời hợp tác chiến dịch mới.</p>
                          <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="w-4 h-4 rounded-full bg-rose-500 text-white font-bold flex items-center justify-center text-[9px]">
                              {currentUser.initials}
                            </span>
                            <span>Người thực hiện: <strong className="text-slate-700">{currentUser.name}</strong> ({currentUser.role})</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: Notes */}
              {activeTab === 'notes' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span>Ghi chú nội bộ</span>
                    <span>Người ghi chú: <strong className="text-slate-700">{currentUser.name} ({currentUser.role})</strong></span>
                  </div>
                  <textarea
                    rows={5}
                    value={notesText}
                    onChange={(e) => setNotesText(e.target.value)}
                    className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed"
                    placeholder="Ghi lại lịch sử trao đổi, báo giá, yêu cầu riêng của KOC, lưu ý trang phục, phụ kiện..."
                  />
                  <div className="flex justify-end">
                    <button
                      onClick={handleSaveNotes}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
                    >
                      Lưu ghi chú
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: AI Analysis & AI Outreach Generator (5 cols) */}
        <div id="ai-outreach-section" className="lg:col-span-5 xl:col-span-5 space-y-5">
          {/* Ask AI about this creator interactive card */}
          <div className="rounded-2xl border border-rose-200/90 bg-gradient-to-br from-rose-50/90 via-purple-50/60 to-pink-50/80 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 via-pink-500 to-purple-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Ask AI about @{creator.username}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Tra cứu lịch sử hợp tác & phân tích góc tiếp cận
                  </p>
                </div>
              </div>
              <button
                onClick={() => onOpenCopilot?.(undefined, { type: 'creator', creator })}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-600 hover:to-purple-700 rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Hỏi AI</span>
              </button>
            </div>

            {/* Quick questions chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                'Lịch sử hợp tác?',
                'Creator này phù hợp sản phẩm nào?',
                'Có nên book lại không?',
                'Tạo tin nhắn outreach',
                'Đang thuộc campaign nào?'
              ].map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => onOpenCopilot?.(q, { type: 'creator', creator })}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white/95 hover:bg-rose-100/90 text-rose-900 border border-rose-200/80 shadow-2xs transition-colors cursor-pointer text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Section: AI Creator Analysis */}
          <AIAnalysisPanel
            analysis={creator.aiAnalysis}
            relationshipInsight={relationshipData.aiInsight}
          />

          {/* Section: AI Outreach Generator */}
          <AIOutreachGenerator
            creator={creator}
            activeCompany={activeCompany}
            onMarkSent={onMarkSent}
            onCopyMessage={handleCopyMessage}
            onShowToast={onShowToast}
          />
        </div>
      </div>

      {/* Modal: Thêm vào Campaign */}
      {showCampaignModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowCampaignModal(false);
              }
            }}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-[110] bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[85vh] p-5 space-y-4 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
                <h3 className="text-sm font-bold text-slate-900">Thêm KOC vào Campaign</h3>
                <button
                  type="button"
                  onClick={() => setShowCampaignModal(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600"
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600 shrink-0">
                Chọn chiến dịch muốn gán cho KOC <strong className="text-slate-900">{creator.fullName}</strong> (@{creator.username}):
              </p>

              <div className="space-y-2 max-h-60 overflow-y-auto flex-1">
                {availableCampaigns.map((camp) => (
                  <button
                    key={camp}
                    type="button"
                    onClick={() => handleAssignCampaign(camp)}
                    className={`w-full text-left p-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      selectedCampaign === camp
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{camp}</span>
                      {selectedCampaign === camp && (
                        <CheckCircle className="w-4 h-4 text-indigo-600" />
                      )}
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCampaignModal(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
