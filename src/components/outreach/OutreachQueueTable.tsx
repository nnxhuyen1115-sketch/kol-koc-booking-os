import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Send,
  Eye,
  Edit2,
  RotateCcw,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Mail,
  Instagram,
  Clock,
  AlertTriangle,
  Sparkles,
  Check,
  X,
  Search,
  SlidersHorizontal,
  Building2,
  Package,
  Layers,
  History,
  Phone,
  Coins,
  Percent,
  Database,
  ArrowRightLeft
} from 'lucide-react';
import {
  OutreachQueueItem,
  Company,
  MessageStatus,
  ContactQueueStatus,
  ActivityLogItem,
  Creator
} from '../../types';
import { currentUser } from '../../data/currentUser';
import { AppSelect } from '../common/AppSelect';

interface OutreachQueueTableProps {
  queueItems: OutreachQueueItem[];
  activeCompany: Company;
  activityLogs: ActivityLogItem[];
  onApproveItem: (id: string) => void;
  onRegenerateItem: (id: string) => void;
  onEditItem: (id: string, newContent: string) => void;
  onMarkSent: (id: string, channel: string) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  onOpenSetup: () => void;
}

export const OutreachQueueTable: React.FC<OutreachQueueTableProps> = ({
  queueItems,
  activeCompany,
  activityLogs,
  onApproveItem,
  onRegenerateItem,
  onEditItem,
  onMarkSent,
  onShowToast,
  onOpenSetup
}) => {
  // Filter states
  const [search, setSearch] = useState('');
  const [filterMessageStatus, setFilterMessageStatus] = useState<string>('all');
  const [filterContactStatus, setFilterContactStatus] = useState<string>('all');
  const [filterChannel, setFilterChannel] = useState<string>('all');

  // Selected for batch
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Response Update tracking (Reply Status) for Two-Way Sync
  const [responseStatuses, setResponseStatuses] = useState<
    Record<string, 'Interested' | 'Accepted' | 'Rejected' | 'Need Follow-up'>
  >({
    'outreach-1': 'Accepted',
    'outreach-2': 'Interested'
  });

  const handleUpdateReplyStatus = (
    itemId: string,
    creatorName: string,
    newStatus: 'Interested' | 'Accepted' | 'Rejected' | 'Need Follow-up'
  ) => {
    setResponseStatuses((prev) => ({ ...prev, [itemId]: newStatus }));
    onShowToast(
      `Đã cập nhật phản hồi: "${newStatus}"`,
      `Trạng thái của ${creatorName} đã sẵn sàng sync ngược về Google Sheet (Two-Way Sync).`,
      'success'
    );
  };

  // Modals state
  const [viewingItem, setViewingItem] = useState<OutreachQueueItem | null>(null);
  const [editingItem, setEditingItem] = useState<OutreachQueueItem | null>(null);
  const [editContent, setEditContent] = useState('');
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);
  const [emailConfirmItem, setEmailConfirmItem] = useState<OutreachQueueItem | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Lock body scroll while any modal or drawer is active
  const isAnyModalOpen = Boolean(viewingItem || editingItem || showActivityDrawer || emailConfirmItem);
  useEffect(() => {
    if (!isAnyModalOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isAnyModalOpen]);

  // Close modals on Escape key press
  useEffect(() => {
    if (!isAnyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewingItem(null);
        setEditingItem(null);
        setShowActivityDrawer(false);
        setEmailConfirmItem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnyModalOpen]);

  // Filter items by company and user filters
  const companyItems = queueItems.filter((i) => i.companyId === activeCompany.id);

  const filteredItems = companyItems.filter((item) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = item.creatorName.toLowerCase().includes(q);
      const matchUser = item.creatorUsername.toLowerCase().includes(q);
      const matchCampaign = item.campaignName.toLowerCase().includes(q);
      const matchProduct = item.productName.toLowerCase().includes(q);
      if (!matchName && !matchUser && !matchCampaign && !matchProduct) return false;
    }

    if (filterMessageStatus !== 'all' && item.messageStatus !== filterMessageStatus) {
      return false;
    }

    if (filterContactStatus !== 'all' && item.contactStatus !== filterContactStatus) {
      return false;
    }

    if (filterChannel !== 'all' && item.channel !== filterChannel) {
      return false;
    }

    return true;
  });

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((i) => i.id));
    }
  };

  const handleCopy = (content: string, name: string) => {
    navigator.clipboard?.writeText(content);
    onShowToast('Đã sao chép tin nhắn!', `Nội dung cho ${name} đã được lưu vào clipboard.`, 'success');
  };

  const handleOpenChannel = (channel: string, contactInfo: any, creatorName: string, message = '') => {
    if (channel === 'Zalo') {
      // Không có Zalo OA: copy lời mời rồi mở chat Zalo, người dùng dán và gửi thủ công.
      let digits = String(contactInfo.zalo || contactInfo.phone || '').replace(/[^\d+]/g, '');
      if (digits.startsWith('+84')) digits = '0' + digits.slice(3);
      else if (digits.startsWith('84') && digits.length >= 11) digits = '0' + digits.slice(2);
      if (!/^0\d{9}$/.test(digits)) {
        onShowToast('Thiếu số Zalo hợp lệ', `${creatorName} chưa có số điện thoại/Zalo hợp lệ (10 số, bắt đầu bằng 0).`, 'warning');
        return;
      }
      if (message) navigator.clipboard?.writeText(message);
      window.open(`https://zalo.me/${digits}`, '_blank', 'noopener,noreferrer');
      onShowToast('Đã mở Zalo', `Lời mời đã được sao chép. Dán vào chat với ${creatorName} (${digits}) và gửi.`, 'success');
      return;
    }

    const target =
      channel === 'TikTok' ? contactInfo.tiktok :
      channel === 'Email' ? contactInfo.email :
      channel === 'Instagram' ? contactInfo.instagram : '';
    if (!target) {
      onShowToast('Thiếu thông tin liên hệ', `${creatorName} chưa có ${channel}.`, 'warning');
      return;
    }
    if (channel === 'Email') {
      window.open(`mailto:${target}`, '_blank');
    } else if (channel === 'TikTok') {
      window.open(`https://www.tiktok.com/@${String(target).replace(/^@/, '')}`, '_blank', 'noopener,noreferrer');
    } else if (channel === 'Instagram') {
      window.open(`https://www.instagram.com/${String(target).replace(/^@/, '')}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    onEditItem(editingItem.id, editContent);
    setEditingItem(null);
    onShowToast('Đã cập nhật nội dung', 'Nội dung tin nhắn đã được lưu.', 'success');
  };

  const handleSendEmail = async () => {
    if (!emailConfirmItem) return;
    const to = emailConfirmItem.contactInfo.email?.trim();
    if (!to) {
      onShowToast('Chưa có email', `Creator ${emailConfirmItem.creatorName} chưa có địa chỉ email.`, 'warning');
      return;
    }
    setIsSendingEmail(true);
    try {
      const response = await fetch('/api/integrations/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          subject: `[${emailConfirmItem.companyName}] Lời mời hợp tác ${emailConfirmItem.campaignName}`,
          body: emailConfirmItem.personalizedMessage || emailConfirmItem.originalTemplate,
          creatorId: emailConfirmItem.creatorId
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Gmail chưa gửi được email.');
      onMarkSent(emailConfirmItem.id, 'Email');
      onShowToast('Đã gửi email', `Email đã được gửi tới ${to}.`, 'success');
      setEmailConfirmItem(null);
    } catch (error) {
      onShowToast('Không thể gửi email', error instanceof Error ? error.message : 'Vui lòng kiểm tra kết nối Gmail trong Cài đặt.', 'error');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const getMessageStatusBadge = (status: MessageStatus) => {
    switch (status) {
      case 'Chưa tạo':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      case 'Đã tạo':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Đã duyệt':
        return 'bg-purple-50 text-purple-700 border-purple-200 font-semibold';
      case 'Đã gửi':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const getContactStatusBadge = (status: ContactQueueStatus) => {
    switch (status) {
      case 'Chưa liên hệ':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      case 'Ready to Contact':
        return 'bg-rose-50 text-rose-700 border-rose-200 font-semibold';
      case 'Contacted':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold';
      case 'Cần Follow-up':
        return 'bg-red-50 text-red-700 border-red-200 font-bold animate-pulse';
      case 'Đã phản hồi':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const renderChannelIcon = (ch: string) => {
    switch (ch) {
      case 'Zalo':
        return <Phone className="w-3 h-3 text-blue-600" />;
      case 'TikTok':
        return <span className="text-[10px] font-bold text-slate-900">TT</span>;
      case 'Email':
        return <Mail className="w-3 h-3 text-amber-600" />;
      case 'Instagram':
        return <Instagram className="w-3 h-3 text-pink-600" />;
      default:
        return <AlertTriangle className="w-3 h-3 text-slate-400" />;
    }
  };

  return (
    <div className="space-y-5">
      {/* Human Review & Approval Notice Banner */}
      <div className="px-4 py-2.5 rounded-2xl bg-rose-50/60 border border-rose-200/80 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2 text-[11px] text-slate-600 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-rose-500 shrink-0" />
          <span>
            <strong className="text-slate-900">Duyệt trước khi gửi</strong> · không tự động gửi tin nhắn
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowActivityDrawer(!showActivityDrawer)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-slate-700 text-xs font-semibold border border-rose-200/80 hover:bg-rose-50 transition-all shadow-2xs"
          >
            <History className="w-3.5 h-3.5 text-rose-500" />
            <span>Activity Log ({activityLogs.length})</span>
          </button>

          <button
            type="button"
            onClick={onOpenSetup}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-bold hover:from-rose-600 hover:to-pink-700 transition-all shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Thiết lập tiếp cận mới</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm KOC, username, sản phẩm, chiến dịch..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>

            <AppSelect
              ariaLabel="Lọc trạng thái tin nhắn"
              value={filterMessageStatus}
              onChange={setFilterMessageStatus}
              className="w-[250px]"
              options={[
                { value: 'all', label: 'Tất cả Message Status' },
                { value: 'Chưa tạo', label: 'Chưa tạo' },
                { value: 'Đã tạo', label: 'Đã tạo' },
                { value: 'Đã duyệt', label: 'Đã duyệt' },
                { value: 'Đã gửi', label: 'Đã gửi' }
              ]}
            />

            <AppSelect
              ariaLabel="Lọc trạng thái liên hệ"
              value={filterContactStatus}
              onChange={setFilterContactStatus}
              className="w-[240px]"
              options={[
                { value: 'all', label: 'Tất cả Contact Status' },
                { value: 'Chưa liên hệ', label: 'Chưa liên hệ' },
                { value: 'Ready to Contact', label: 'Ready to Contact' },
                { value: 'Contacted', label: 'Contacted' },
                { value: 'Cần Follow-up', label: 'Cần Follow-up' },
                { value: 'Đã phản hồi', label: 'Đã phản hồi' }
              ]}
            />

            <AppSelect
              ariaLabel="Lọc kênh liên hệ"
              value={filterChannel}
              onChange={setFilterChannel}
              className="w-[190px]"
              options={[
                { value: 'all', label: 'Tất cả kênh' },
                { value: 'Zalo', label: 'Zalo' },
                { value: 'TikTok', label: 'TikTok' },
                { value: 'Email', label: 'Email' },
                { value: 'Instagram', label: 'Instagram' },
                { value: 'Không có kênh', label: 'Không có kênh' }
              ]}
            />
          </div>

          {/* Batch Actions if selected */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 px-3 py-1 rounded-xl text-xs">
              <span className="font-bold text-rose-800">Đã chọn {selectedIds.length} KOC</span>
              <button
                type="button"
                onClick={() => {
                  selectedIds.forEach((id) => onApproveItem(id));
                  onShowToast(
                    'Đã duyệt hàng loạt',
                    `Đã chuyển ${selectedIds.length} tin nhắn sang trạng thái Đã duyệt.`,
                    'success'
                  );
                  setSelectedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-semibold text-[11px] hover:bg-purple-700"
              >
                Duyệt tất cả
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-slate-500 hover:text-slate-800 text-[11px]"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Table: OUTREACH QUEUE */}
      <div className="bg-white rounded-2xl border border-rose-100/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-rose-100/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-rose-500" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              HÀNG ĐỢI TIẾP CẬN (OUTREACH QUEUE)
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {filteredItems.length} records
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Workspace: <strong>{activeCompany.name}</strong>
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs space-y-2">
            <div>Không có creator nào trong hàng đợi phù hợp với bộ lọc.</div>
            <button
              type="button"
              onClick={onOpenSetup}
              className="text-rose-600 hover:underline font-semibold"
            >
              Thiết lập kịch bản và tạo tin nhắn mới ngay →
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-rose-50/40 border-b border-rose-100/80 text-slate-600 font-semibold text-[11px]">
                  <th className="p-3.5 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={
                        selectedIds.length === filteredItems.length && filteredItems.length > 0
                      }
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-300 text-rose-600"
                    />
                  </th>
                  <th className="p-3.5">Creator</th>
                  <th className="p-3.5">Chiến dịch & Sản phẩm</th>
                  <th className="p-3.5">Kênh liên hệ</th>
                  <th className="p-3.5 text-center">Message Status</th>
                  <th className="p-3.5 text-center">Contact Status</th>
                  <th className="p-3.5 text-right">Hành động (Action)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/50">
                {filteredItems.map((item) => {
                  const isSelected = selectedIds.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-rose-50/30 transition-colors ${
                        isSelected ? 'bg-rose-50/50' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.id)}
                          className="rounded border-slate-300 text-rose-600"
                        />
                      </td>

                      {/* Creator */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={item.creatorAvatar || undefined}
                            alt={item.creatorName}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-rose-200"
                          />
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              {item.creatorName}
                              {item.personalizationLevel && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200 font-mono">
                                  AI {item.personalizationLevel}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              @{item.creatorUsername} • {item.creatorNiche}
                            </div>
                            {/* Data Lineage Indicator */}
                            <div className="mt-1 flex items-center gap-1.5 text-[9px] text-slate-400">
                              <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-medium">
                                Google Sheet
                              </span>
                              <span>•</span>
                              <span className="text-purple-600 font-semibold">Kalodata</span>
                              <span>•</span>
                              <span>Xuân Huyền</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Campaign & Product */}
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-900 truncate max-w-[220px]">
                          {item.campaignName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[220px] flex items-center gap-1 mt-0.5">
                          <Package className="w-3 h-3 text-rose-400 shrink-0" />
                          <span className="truncate">{item.productName}</span>
                        </div>
                        {item.compensationType && item.compensationType !== 'Chưa cấu hình' && (
                          <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px]">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-medium">
                              <Coins className="w-2.5 h-2.5 text-emerald-600" />
                              <span>{item.compensationType}</span>
                              {item.commissionRate && item.commissionRate !== '—' && (
                                <span className="font-bold font-mono">({item.commissionRate})</span>
                              )}
                              {item.bookingFee && item.bookingFee !== '—' && (
                                <span className="font-bold font-mono">({item.bookingFee})</span>
                              )}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Channel & Contact Method */}
                      <td className="p-3.5 whitespace-nowrap">
                        {item.hasContact ? (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md text-[10px] border ${
                                item.channel === 'Zalo'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : item.channel === 'TikTok'
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : item.channel === 'Email'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-pink-50 text-pink-700 border-pink-200'
                              }`}
                            >
                              {renderChannelIcon(item.channel)}
                              <span>{item.channel}</span>
                            </span>

                            {/* Additional channels icons */}
                            <div className="flex items-center gap-1 text-[10px] text-slate-400">
                              {item.availableChannels.map((ac) => (
                                <span key={ac} className="hover:text-slate-700" title={ac}>
                                  {renderChannelIcon(ac)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Chưa tìm thấy thông tin liên hệ</span>
                          </div>
                        )}
                      </td>

                      {/* Message Status */}
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] border ${getMessageStatusBadge(
                            item.messageStatus
                          )}`}
                        >
                          {item.messageStatus}
                        </span>
                      </td>

                      {/* Contact Status */}
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] border ${getContactStatusBadge(
                              item.contactStatus
                            )}`}
                          >
                            {item.contactStatus}
                          </span>
                          {item.contactStatus === 'Cần Follow-up' && item.followUpDueDate && (
                            <div className="text-[10px] text-rose-500 font-mono">
                              Hạn: {item.followUpDueDate}
                            </div>
                          )}

                          {/* Response Update Selector (Two-Way Sync to Sheet) */}
                          <div className="pt-0.5">
                            <select
                              value={responseStatuses[item.id] || ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleUpdateReplyStatus(item.id, item.creatorName, e.target.value as any);
                                }
                              }}
                              title="Cập nhật phản hồi KOC (Sẵn sàng đồng bộ ngược về Google Sheet)"
                              className={`text-[10px] font-bold rounded px-1.5 py-0.5 border cursor-pointer ${
                                responseStatuses[item.id] === 'Accepted'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : responseStatuses[item.id] === 'Interested'
                                  ? 'bg-purple-50 text-purple-800 border-purple-300'
                                  : responseStatuses[item.id] === 'Rejected'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : responseStatuses[item.id] === 'Need Follow-up'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <option value="">+ Phản hồi KOC</option>
                              <option value="Interested">Interested (Quan tâm)</option>
                              <option value="Accepted">Accepted (Đồng ý)</option>
                              <option value="Need Follow-up">Need Follow-up</option>
                              <option value="Rejected">Rejected (Từ chối)</option>
                            </select>
                          </div>

                          {responseStatuses[item.id] && (
                            <div className="text-[9px] text-emerald-600 font-semibold flex items-center justify-center gap-0.5 pt-0.5">
                              <ArrowRightLeft className="w-2.5 h-2.5" />
                              <span>Sync Sheet: OK</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Xem tin */}
                          <button
                            type="button"
                            onClick={() => setViewingItem(item)}
                            title="Xem tin nhắn"
                            className="p-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Chỉnh sửa */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setEditContent(item.personalizedMessage || item.originalTemplate);
                            }}
                            title="Chỉnh sửa nội dung"
                            className="p-1.5 rounded-lg bg-slate-50 hover:bg-purple-50 text-slate-600 hover:text-purple-600 border border-slate-200 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Regenerate */}
                          <button
                            type="button"
                            onClick={() => onRegenerateItem(item.id)}
                            title="Tạo lại bằng AI"
                            className="p-1.5 rounded-lg bg-slate-50 hover:bg-amber-50 text-slate-600 hover:text-amber-600 border border-slate-200 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          {/* Duyệt (Approve) */}
                          {item.messageStatus !== 'Đã duyệt' && item.messageStatus !== 'Đã gửi' && (
                            <button
                              type="button"
                              onClick={() => onApproveItem(item.id)}
                              title="Duyệt tin nhắn"
                              className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-colors font-semibold"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Copy */}
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                item.personalizedMessage || item.originalTemplate,
                                item.creatorName
                              )
                            }
                            title="Sao chép tin nhắn"
                            className="p-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {/* Mở kênh liên hệ */}
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenChannel(item.channel, item.contactInfo, item.creatorName, item.personalizedMessage || item.originalTemplate)
                            }
                            title={`Mở kênh ${item.channel}`}
                            disabled={!item.hasContact}
                            className="p-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 border border-slate-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>

                          {/* Đánh dấu đã gửi (Mark Sent) */}
                          {item.contactInfo.email && (
                            <button
                              type="button"
                              onClick={() => setEmailConfirmItem(item)}
                              disabled={item.messageStatus !== 'Đã duyệt'}
                              title={item.messageStatus === 'Đã duyệt' ? `Gửi email tới ${item.contactInfo.email}` : 'Duyệt nội dung trước khi gửi email'}
                              className="p-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onMarkSent(item.id, item.channel)}
                            title="Đánh dấu đã gửi (Mark Sent)"
                            className={`p-1.5 rounded-lg border transition-all ${
                              item.messageStatus === 'Đã gửi'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                : 'bg-rose-500 hover:bg-rose-600 text-white border-rose-600 shadow-2xs'
                            }`}
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* VIEW MESSAGE MODAL */}
      {viewingItem &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setViewingItem(null);
              }
            }}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-[110] bg-white rounded-2xl border border-rose-100 shadow-2xl p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-rose-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={viewingItem.creatorAvatar || undefined}
                    alt={viewingItem.creatorName}
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-rose-200"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{viewingItem.creatorName}</h3>
                    <p className="text-[11px] text-slate-400">
                      @{viewingItem.creatorUsername} • Kênh: {viewingItem.channel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingItem(null)}
                  className="text-slate-400 hover:text-slate-600"
                  aria-label="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Product & Compensation Context */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <Package className="w-3 h-3 text-rose-500" />
                    <span>{viewingItem.productName}</span>
                  </span>
                  {viewingItem.productPrice && (
                    <span className="text-slate-500 font-mono">({viewingItem.productPrice})</span>
                  )}
                  {viewingItem.compensationType && viewingItem.compensationType !== 'Chưa cấu hình' && (
                    <span className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                      <Coins className="w-3 h-3 text-emerald-600" />
                      <span>{viewingItem.compensationType}</span>
                      {viewingItem.commissionRate && viewingItem.commissionRate !== '—' && (
                        <span className="font-mono">({viewingItem.commissionRate})</span>
                      )}
                      {viewingItem.bookingFee && viewingItem.bookingFee !== '—' && (
                        <span className="font-mono">({viewingItem.bookingFee})</span>
                      )}
                    </span>
                  )}
                  {viewingItem.followUpDays && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-medium border border-purple-200/60">
                      <Clock className="w-2.5 h-2.5 text-purple-600" />
                      <span>Follow-up sau {viewingItem.followUpDays}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">Nội dung cá nhân hóa:</span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                    {viewingItem.messageStatus}
                  </span>
                </div>

                <div className="bg-rose-50/20 p-4 rounded-xl border border-rose-100 text-xs text-slate-800 whitespace-pre-line leading-relaxed max-h-72 overflow-y-auto font-sans">
                  {viewingItem.personalizedMessage || viewingItem.originalTemplate}
                </div>

                {viewingItem.note && (
                  <div className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <strong>Ghi chú:</strong> {viewingItem.note}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => {
                    handleCopy(
                      viewingItem.personalizedMessage || viewingItem.originalTemplate,
                      viewingItem.creatorName
                    );
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép</span>
                </button>

                <div className="flex items-center gap-2">
                  {viewingItem.messageStatus !== 'Đã duyệt' && (
                    <button
                      type="button"
                      onClick={() => {
                        onApproveItem(viewingItem.id);
                        setViewingItem((prev) => (prev ? { ...prev, messageStatus: 'Đã duyệt' } : null));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Duyệt tin nhắn
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onMarkSent(viewingItem.id, viewingItem.channel);
                      setViewingItem(null);
                    }}
                    className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Đánh dấu đã gửi
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {emailConfirmItem && createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Xác nhận gửi email</h3>
                <p className="mt-1 text-sm text-slate-600">Email sẽ được gửi thật bằng Gmail đã kết nối.</p>
              </div>
              <button type="button" onClick={() => setEmailConfirmItem(null)} aria-label="Đóng"><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm space-y-2">
              <div><span className="font-semibold text-slate-500">Đến:</span> <span className="font-mono text-slate-900">{emailConfirmItem.contactInfo.email}</span></div>
              <div><span className="font-semibold text-slate-500">Tiêu đề:</span> [{emailConfirmItem.companyName}] Lời mời hợp tác {emailConfirmItem.campaignName}</div>
              <div className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-slate-700">{emailConfirmItem.personalizedMessage || emailConfirmItem.originalTemplate}</div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEmailConfirmItem(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Hủy</button>
              <button type="button" disabled={isSendingEmail} onClick={handleSendEmail} className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50">
                {isSendingEmail ? 'Đang gửi...' : 'Xác nhận gửi email'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* EDIT MESSAGE MODAL */}
      {editingItem &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setEditingItem(null);
              }
            }}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-[110] bg-white rounded-2xl border border-rose-100 shadow-2xl p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-rose-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Chỉnh sửa tin nhắn cho {editingItem.creatorName}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="text-slate-400 hover:text-slate-600"
                  aria-label="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Context info for editor */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <Package className="w-3 h-3 text-rose-500" />
                  <span>{editingItem.productName}</span>
                </span>
                {editingItem.productPrice && (
                  <span className="text-slate-500 font-mono">({editingItem.productPrice})</span>
                )}
                {editingItem.compensationType && editingItem.compensationType !== 'Chưa cấu hình' && (
                  <span className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                    <Coins className="w-3 h-3 text-emerald-600" />
                    <span>{editingItem.compensationType}</span>
                    {editingItem.commissionRate && editingItem.commissionRate !== '—' && (
                      <span className="font-mono">({editingItem.commissionRate})</span>
                    )}
                    {editingItem.bookingFee && editingItem.bookingFee !== '—' && (
                      <span className="font-mono">({editingItem.bookingFee})</span>
                    )}
                  </span>
                )}
              </div>

              <textarea
                rows={8}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full bg-slate-50 border border-rose-200 rounded-xl p-3.5 text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-xs cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ACTIVITY LOG DRAWER / MODAL */}
      {showActivityDrawer &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowActivityDrawer(false);
              }
            }}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-[110] w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto flex flex-col justify-between animate-in slide-in-from-right duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="flex items-center justify-between border-b border-rose-100 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-rose-500" />
                    <h3 className="text-sm font-bold text-slate-900">Nhật Ký Tương Tác (Activity Log)</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowActivityDrawer(false)}
                    className="text-slate-400 hover:text-slate-600"
                    aria-label="Đóng"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {activityLogs.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      Chưa có hoạt động liên hệ nào được ghi nhận.
                    </div>
                  ) : (
                    activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-xl bg-rose-50/30 border border-rose-100 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-900">{log.userName}</span>
                          <span className="text-slate-400 font-mono">{log.timestamp}</span>
                        </div>
                        <div className="text-slate-700 font-medium">{log.action}</div>
                        <div className="text-[11px] text-slate-500">
                          KOC: <strong>{log.creatorName}</strong> {log.campaignName ? `• ${log.campaignName}` : ''}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => setShowActivityDrawer(false)}
                  className="w-full py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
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
