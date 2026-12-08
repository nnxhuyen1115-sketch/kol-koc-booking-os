import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  Edit3,
  Save,
  Check,
  Truck,
  Video,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  User,
  Package,
  Layers,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Lock,
  Calendar,
  Tag,
  DollarSign
} from 'lucide-react';
import { BookingRecord, BookingStatus } from '../../types';
import { BOOKING_STATUS_CONFIG } from '../../data/mockBookingOperations';
import { currentUser } from '../../data/currentUser';
import { CreatorAvatar } from '../common/CreatorAvatar';
import { ProductBadge } from '../common/ProductBadge';
import { googleSheetSyncService } from '../../services/googleSheetSyncService';

interface BookingDetailDrawerProps {
  booking: BookingRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveBooking: (updatedBooking: BookingRecord) => void;
  onSyncSingleBooking: (booking: BookingRecord) => Promise<void>;
  onOpenConflictModal?: (booking: BookingRecord) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const BookingDetailDrawer: React.FC<BookingDetailDrawerProps> = ({
  booking,
  isOpen,
  onClose,
  onSaveBooking,
  onSyncSingleBooking,
  onOpenConflictModal,
  onShowToast
}) => {
  const [activeEditingSection, setActiveEditingSection] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<BookingRecord>>({});
  const [isSyncing, setIsSyncing] = useState(false);

  if (!isOpen || !booking) return null;

  // Permissions Check (Requirement 16)
  const isOwnerOrAdmin = currentUser.isOwner || currentUser.role === 'OWNER' || currentUser.role === 'ADMIN';
  const isAssignedMember = currentUser.name === booking.ownerPic;
  const canEdit = isOwnerOrAdmin || (currentUser.role === 'MEMBER' && isAssignedMember);

  const startEditing = (section: string) => {
    if (!canEdit) {
      onShowToast(
        'Không có quyền chỉnh sửa',
        currentUser.role === 'VIEWER'
          ? 'Tài khoản Viewer chỉ có quyền xem dữ liệu nội bộ.'
          : 'Bạn chỉ có quyền chỉnh sửa các booking record được phân công cho mình.',
        'warning'
      );
      return;
    }
    setFormData({ ...booking });
    setActiveEditingSection(section);
  };

  const cancelEditing = () => {
    setActiveEditingSection(null);
    setFormData({});
  };

  const saveSection = () => {
    const nowFormatted = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const updated: BookingRecord = {
      ...booking,
      ...formData,
      updatedAt: nowFormatted,
      lastUpdatedBy: currentUser.name || 'Xuân Huyền',
      syncStatus: 'needs_sync'
    };

    onSaveBooking(updated);
    setActiveEditingSection(null);
    onShowToast(
      'Đã lưu thông tin booking',
      `Cập nhật bởi: ${currentUser.name} lúc ${nowFormatted}. Trạng thái: Chờ đồng bộ Google Sheet.`,
      'success'
    );
  };

  const handleQuickSync = async () => {
    setIsSyncing(true);
    try {
      await onSyncSingleBooking(booking);
    } finally {
      setIsSyncing(false);
    }
  };

  const statusConfig = BOOKING_STATUS_CONFIG[booking.bookingStatus] || {
    label: booking.bookingStatus,
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    dot: 'bg-slate-400'
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-2xs animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-rose-100 animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-5 border-b border-rose-100 bg-gradient-to-r from-rose-50/60 via-purple-50/40 to-pink-50/50 flex items-start justify-between shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <CreatorAvatar
              avatarUrl={booking.avatar_url ?? booking.creatorAvatar}
              avatarSource={booking.avatar_source}
              name={booking.creatorName}
              username={booking.creatorId}
              size="lg"
              shape="rounded"
              showSourceBadge
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {booking.creatorId || 'Chưa có ID'}
                </h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-700 font-semibold shadow-2xs">
                  {booking.bookingRecordId}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusConfig.bg} ${statusConfig.text} ${statusConfig.border}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
                  {statusConfig.label}
                </span>
              </div>
              {booking.creatorName && <p className="mt-1 text-sm text-slate-600 break-words">{booking.creatorName}</p>}
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                <span>Chiến dịch: <strong className="text-slate-700">{booking.campaignName || 'Chiến dịch du lịch'}</strong></span>
                <span>•</span>
                <span>PIC: <strong className="text-rose-700">{booking.ownerPic}</strong></span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sync Status Banner */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
            {booking.syncStatus === 'synced' && (
              <span className="text-emerald-700 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Google Sheet: <strong className="font-semibold">Đã đồng bộ</strong> ({booking.lastSyncedAt || '28/09/2026 12:10'})
              </span>
            )}
            {booking.syncStatus === 'needs_sync' && (
              <span className="text-amber-700 font-medium flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                Google Sheet: <strong className="font-semibold">Chờ đồng bộ</strong> (Dữ liệu App vừa sửa)
              </span>
            )}
            {booking.syncStatus === 'conflict' && (
              <span className="text-rose-700 font-medium flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                Google Sheet: <strong className="font-semibold">Có thay đổi ở cả hai bên</strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {booking.syncStatus === 'conflict' && onOpenConflictModal && (
              <button
                onClick={() => onOpenConflictModal(booking)}
                className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
              >
                Giải quyết xung đột
              </button>
            )}
            {booking.syncStatus === 'needs_sync' && (
              <button
                onClick={handleQuickSync}
                disabled={isSyncing}
                className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3 h-3" />
                <span>{isSyncing ? 'Đang sync...' : '[ Sync Google Sheet ]'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Permission Notice if Viewer */}
        {!canEdit && (
          <div className="px-5 py-2 bg-amber-50/70 border-b border-amber-200 text-xs text-amber-800 flex items-center gap-2 shrink-0">
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Chế độ chỉ xem (Viewer). Không có quyền sửa đổi dữ liệu booking nội bộ.</span>
          </div>
        )}

        {/* Drawer Body - Exactly 7 Clear Sections (Requirement 9) */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* SECTION 1: CREATOR */}
          <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100/70 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                <User className="w-4 h-4 text-rose-500" />
                1. Creator
              </div>
              {canEdit && (
                activeEditingSection === 'creator' ? (
                  <div className="flex items-center gap-2">
                    <button onClick={cancelEditing} className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Hủy</button>
                    <button onClick={saveSection} className="px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded-lg flex items-center gap-1">
                      <Save className="w-3 h-3" /> Lưu
                    </button>
                  </div>
                ) : (
                  <button onClick={() => startEditing('creator')} className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> [ Chỉnh sửa ]
                  </button>
                )
              )}
            </div>

            {activeEditingSection === 'creator' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">PIC</label>
                  <input
                    type="text"
                    value={formData.ownerPic || ''}
                    onChange={(e) => setFormData({ ...formData, ownerPic: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">ID nhà sáng tạo</label>
                  <input
                    type="text"
                    value={formData.creatorId || ''}
                    onChange={(e) => setFormData({ ...formData, creatorId: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Link Creator</label>
                  <input
                    type="text"
                    value={formData.creatorUrl || ''}
                    onChange={(e) => setFormData({ ...formData, creatorUrl: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">GMV 30 days</label>
                  <input
                    type="text"
                    value={formData.gmv || ''}
                    onChange={(e) => setFormData({ ...formData, gmv: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">Thông tin Creator</label>
                  <textarea
                    rows={2}
                    value={formData.creatorInfoRaw || ''}
                    onChange={(e) => setFormData({ ...formData, creatorInfoRaw: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="text-[11px] text-slate-400 block">PIC:</span>
                  <span className="font-semibold text-slate-800">{booking.ownerPic || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">ID nhà sáng tạo:</span>
                  <span className="font-mono font-medium text-rose-700">{booking.creatorId || '—'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400 block">Link Creator:</span>
                  {booking.creatorUrl ? (
                    <a href={booking.creatorUrl} target="_blank" rel="noreferrer" className="text-rose-600 hover:underline flex items-center gap-1 truncate font-medium">
                      <span className="truncate">{booking.creatorUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400 block">Thông tin Creator:</span>
                  <p className="text-slate-700 leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-100">
                    {booking.creatorInfoRaw || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">GMV 30 days:</span>
                  <span className="font-bold text-emerald-700">{booking.gmv || '—'}</span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: BOOKING */}
          <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100/70 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                <Tag className="w-4 h-4 text-purple-500" />
                2. Booking
              </div>
              {canEdit && (
                activeEditingSection === 'booking' ? (
                  <div className="flex items-center gap-2">
                    <button onClick={cancelEditing} className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Hủy</button>
                    <button onClick={saveSection} className="px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded-lg flex items-center gap-1">
                      <Save className="w-3 h-3" /> Lưu
                    </button>
                  </div>
                ) : (
                  <button onClick={() => startEditing('booking')} className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> [ Chỉnh sửa ]
                  </button>
                )
              )}
            </div>

            {activeEditingSection === 'booking' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Báo giá</label>
                  <input
                    type="text"
                    value={formData.quote || ''}
                    onChange={(e) => setFormData({ ...formData, quote: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Ngày báo cast</label>
                  <input
                    type="text"
                    value={formData.castingDate || ''}
                    onChange={(e) => setFormData({ ...formData, castingDate: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Số lượng chốt Booking</label>
                  <input
                    type="number"
                    value={formData.bookingQuantity ?? 1}
                    onChange={(e) => setFormData({ ...formData, bookingQuantity: Number(e.target.value) })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Nhóm Creator</label>
                  <input
                    type="text"
                    value={formData.creatorGroup || ''}
                    onChange={(e) => setFormData({ ...formData, creatorGroup: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">Ngày bắt đầu trao đổi</label>
                  <input
                    type="text"
                    value={formData.firstContactDate || ''}
                    onChange={(e) => setFormData({ ...formData, firstContactDate: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="text-[11px] text-slate-400 block">Báo giá:</span>
                  <span className="font-bold text-slate-900">{booking.quote || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Ngày báo cast:</span>
                  <span className="text-slate-700">{booking.castingDate || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Số lượng chốt Booking:</span>
                  <span className="font-semibold text-purple-700">{booking.bookingQuantity ?? 1}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Nhóm Creator:</span>
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 font-medium text-[11px] inline-block">
                    {booking.creatorGroup || '—'}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400 block">Ngày bắt đầu trao đổi:</span>
                  <span className="text-slate-700">{booking.firstContactDate || '—'}</span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 3: SẢN PHẨM */}
          <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100/70 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                <Package className="w-4 h-4 text-emerald-600" />
                3. Sản phẩm
              </div>
              {canEdit && (
                activeEditingSection === 'product' ? (
                  <div className="flex items-center gap-2">
                    <button onClick={cancelEditing} className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Hủy</button>
                    <button onClick={saveSection} className="px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded-lg flex items-center gap-1">
                      <Save className="w-3 h-3" /> Lưu
                    </button>
                  </div>
                ) : (
                  <button onClick={() => startEditing('product')} className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> [ Chỉnh sửa ]
                  </button>
                )
              )}
            </div>

            {activeEditingSection === 'product' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Sản phẩm chọn</label>
                  <input
                    type="text"
                    value={formData.productName || ''}
                    onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Màu sắc</label>
                  <input
                    type="text"
                    value={formData.productVariant || ''}
                    onChange={(e) => setFormData({ ...formData, productVariant: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Số lượng gửi</label>
                  <input
                    type="number"
                    value={formData.shippingQuantity ?? 1}
                    onChange={(e) => setFormData({ ...formData, shippingQuantity: Number(e.target.value) })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Item</label>
                  <input
                    type="text"
                    value={formData.item || ''}
                    onChange={(e) => setFormData({ ...formData, item: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-1 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 block mb-1">Sản phẩm & Phân loại:</span>
                  <ProductBadge
                    name={booking.productName || 'Sản phẩm'}
                    colorKey={booking.colorKey}
                    productId={booking.productId}
                    variant={booking.productVariant}
                    size="md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Số lượng gửi:</span>
                    <span className="font-semibold text-slate-800">{booking.shippingQuantity ?? 1}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Item:</span>
                    <span className="text-slate-700">{booking.item || '—'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 4: VẬN CHUYỂN */}
          <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100/70 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                <Truck className="w-4 h-4 text-blue-500" />
                4. Vận chuyển
              </div>
              {canEdit && (
                activeEditingSection === 'shipping' ? (
                  <div className="flex items-center gap-2">
                    <button onClick={cancelEditing} className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Hủy</button>
                    <button onClick={saveSection} className="px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded-lg flex items-center gap-1">
                      <Save className="w-3 h-3" /> Lưu
                    </button>
                  </div>
                ) : (
                  <button onClick={() => startEditing('shipping')} className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> [ Chỉnh sửa ]
                  </button>
                )
              )}
            </div>

            {activeEditingSection === 'shipping' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">Link theo dõi tiến độ</label>
                  <input
                    type="url"
                    value={formData.progressTrackingUrl || ''}
                    onChange={(e) => setFormData({ ...formData, progressTrackingUrl: e.target.value })}
                    placeholder="https://docs.google.com/spreadsheets/..."
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Mã vận đơn GHTK</label>
                  <input
                    type="text"
                    value={formData.trackingCode || ''}
                    onChange={(e) => setFormData({ ...formData, trackingCode: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Shipping Status</label>
                  <select
                    value={formData.shippingStatus || 'pending'}
                    onChange={(e) => setFormData({ ...formData, shippingStatus: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="pending">Chờ gửi hàng</option>
                    <option value="shipped">Đang vận chuyển</option>
                    <option value="delivered">Đã giao hàng</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Ngày gửi hàng</label>
                  <input
                    type="text"
                    value={formData.shippingDate || ''}
                    onChange={(e) => setFormData({ ...formData, shippingDate: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Ngày nhận hàng</label>
                  <input
                    type="text"
                    value={formData.receivedDate || ''}
                    onChange={(e) => setFormData({ ...formData, receivedDate: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div className="col-span-2 rounded-xl border border-rose-100 bg-rose-50/50 p-3">
                  <span className="text-[11px] text-slate-400 block">Link theo dõi tiến độ:</span>
                  {booking.progressTrackingUrl ? (
                    <a href={booking.progressTrackingUrl} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 truncate font-semibold text-rose-600 hover:underline">
                      <span className="truncate">Mở bảng theo dõi tiến độ</span><ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : <span className="font-medium text-slate-400">Chưa gắn link</span>}
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Mã vận đơn:</span>
                  <span className="text-[10px] text-slate-400 block">Đơn vị vận chuyển: GHTK</span>
                  {booking.trackingCode ? (
                    <span className="font-mono font-bold text-slate-800 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                      {booking.trackingCode}
                    </span>
                  ) : (
                    <span className="text-amber-600 font-medium">Chưa có mã vận đơn</span>
                  )}
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Shipping Status:</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium text-[11px] inline-block">
                    {booking.shippingStatus === 'delivered' ? 'Đã nhận hàng' : booking.shippingStatus === 'shipped' ? 'Đang vận chuyển' : 'Chờ gửi hàng'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Ngày gửi hàng:</span>
                  <span className="text-slate-700">{booking.shippingDate || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Ngày nhận hàng:</span>
                  <span className="text-slate-700">{booking.receivedDate || '—'}</span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 5: CONTENT / AIR */}
          <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100/70 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                <Video className="w-4 h-4 text-rose-500" />
                5. Content / Air
              </div>
              {canEdit && (
                activeEditingSection === 'content' ? (
                  <div className="flex items-center gap-2">
                    <button onClick={cancelEditing} className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Hủy</button>
                    <button onClick={saveSection} className="px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded-lg flex items-center gap-1">
                      <Save className="w-3 h-3" /> Lưu
                    </button>
                  </div>
                ) : (
                  <button onClick={() => startEditing('content')} className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> [ Chỉnh sửa ]
                  </button>
                )
              )}
            </div>

            {activeEditingSection === 'content' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Ngày Air dự kiến</label>
                  <input
                    type="text"
                    value={formData.plannedPostDate || ''}
                    onChange={(e) => setFormData({ ...formData, plannedPostDate: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Ngày Air thực tế</label>
                  <input
                    type="text"
                    value={formData.actualPostDate || ''}
                    onChange={(e) => setFormData({ ...formData, actualPostDate: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">Video demo URL</label>
                  <input
                    type="text"
                    value={formData.videoDemoUrl || ''}
                    onChange={(e) => setFormData({ ...formData, videoDemoUrl: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">Link video Air</label>
                  <input
                    type="text"
                    value={formData.publishedContentUrl || ''}
                    onChange={(e) => setFormData({ ...formData, publishedContentUrl: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Code Ads (Spark Ads)</label>
                  <input
                    type="text"
                    value={formData.adsCode || ''}
                    onChange={(e) => setFormData({ ...formData, adsCode: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="text-[11px] text-slate-400 block">Ngày Air dự kiến:</span>
                  <span className="font-semibold text-purple-700">{booking.plannedPostDate || '—'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Ngày Air thực tế:</span>
                  <span className="font-bold text-rose-700">{booking.actualPostDate || '—'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400 block">Video demo:</span>
                  {booking.videoDemoUrl ? (
                    <a href={booking.videoDemoUrl} target="_blank" rel="noreferrer" className="text-rose-600 hover:underline flex items-center gap-1 font-medium truncate">
                      <span className="truncate">{booking.videoDemoUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400 block">Link video Air:</span>
                  {booking.publishedContentUrl ? (
                    <a href={booking.publishedContentUrl} target="_blank" rel="noreferrer" className="text-emerald-700 font-semibold hover:underline flex items-center gap-1 truncate">
                      <span className="truncate">{booking.publishedContentUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Code Ads:</span>
                  <span className="font-mono text-slate-700">{booking.adsCode || '—'}</span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 6: LEADER */}
          <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100/70 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                6. Leader
              </div>
              {canEdit && (
                activeEditingSection === 'leader' ? (
                  <div className="flex items-center gap-2">
                    <button onClick={cancelEditing} className="px-2.5 py-1 text-[11px] font-medium text-slate-500">Hủy</button>
                    <button onClick={saveSection} className="px-3 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded-lg flex items-center gap-1">
                      <Save className="w-3 h-3" /> Lưu
                    </button>
                  </div>
                ) : (
                  <button onClick={() => startEditing('leader')} className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> [ Chỉnh sửa ]
                  </button>
                )
              )}
            </div>

            {activeEditingSection === 'leader' ? (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Xác nhận từ Leader</label>
                  <input
                    type="text"
                    value={formData.leaderConfirmation || ''}
                    onChange={(e) => setFormData({ ...formData, leaderConfirmation: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Duyệt từ Leader</label>
                  <input
                    type="text"
                    value={formData.leaderApproval || ''}
                    onChange={(e) => setFormData({ ...formData, leaderApproval: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Số đơn KOC sau 15 ngày (Tùy chọn)</label>
                  <input
                    type="number"
                    value={formData.ordersAfter15Days ?? ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        ordersAfter15Days: e.target.value === '' ? null : Number(e.target.value)
                      })
                    }
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    placeholder="Để trống nếu chưa có dữ liệu"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Note Leader</label>
                  <textarea
                    rows={2}
                    value={formData.leaderNote || ''}
                    onChange={(e) => setFormData({ ...formData, leaderNote: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-1 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-purple-50/40 border border-purple-100">
                    <span className="text-[11px] text-slate-500 block">Duyệt từ Leader:</span>
                    <div className="text-sm font-bold text-purple-900 mt-0.5">{booking.leaderApproval || '—'}</div>
                  </div>
                  {/* OPTIONAL FIELD - Requirement 5 */}
                  <div className="p-3 rounded-xl bg-emerald-50/40 border border-emerald-100">
                    <span className="text-[11px] text-slate-500 block">Số đơn KOC sau 15 ngày:</span>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {booking.ordersAfter15Days !== undefined && booking.ordersAfter15Days !== null ? (
                        <span className="text-emerald-700">{booking.ordersAfter15Days.toLocaleString('vi-VN')} đơn</span>
                      ) : (
                        <span className="text-slate-400 font-normal">Chưa có dữ liệu (—)</span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-400 block">Xác nhận từ Leader:</span>
                  <p className="text-slate-800 font-medium bg-slate-50 p-2 rounded-lg border border-slate-100 mt-1">
                    {booking.leaderConfirmation || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Note Leader:</span>
                  <p className="text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100 mt-1">
                    {booking.leaderNote || '—'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 7: ĐỒNG BỘ GOOGLE SHEET (Requirement 18) */}
          {(() => {
            const conn = googleSheetSyncService.getConnectionConfig();
            return (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/20 p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-100 pb-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-950 uppercase tracking-wider">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    7. Google Sheet Sync & Nguồn Dữ Liệu
                  </div>
                  {booking.syncStatus === 'needs_sync' && (
                    <button
                      onClick={handleQuickSync}
                      disabled={isSyncing}
                      className="px-3 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>{isSyncing ? 'Đang sync...' : '[ Sync ngay ]'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <span className="text-[11px] text-slate-500 block">Nguồn dữ liệu:</span>
                    <span className="font-semibold text-emerald-800 flex items-center gap-1 mt-0.5">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      Google Sheet
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-500 block">Trạng thái đồng bộ:</span>
                    <span className="font-semibold text-slate-800 mt-0.5 inline-block">
                      {booking.syncStatus === 'synced'
                        ? 'Đã đồng bộ ✓'
                        : booking.syncStatus === 'needs_sync'
                        ? 'Chờ đồng bộ (App vừa sửa)'
                        : booking.syncStatus === 'conflict'
                        ? 'Phát hiện xung đột'
                        : 'Lỗi đồng bộ'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-500 block">Spreadsheet:</span>
                    <span className="font-semibold text-slate-800 truncate block mt-0.5" title={conn.sheetTitle || 'FILE QUẢN LÝ BOOKING SAKOS'}>
                      {conn.sheetTitle || 'FILE QUẢN LÝ BOOKING SAKOS'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-500 block">Tab:</span>
                    <span className="font-bold text-emerald-700 block mt-0.5">
                      {conn.tabName || 'STAFF BOOKING 4 - HUYỀN'}
                    </span>
                  </div>

                  <div className="sm:col-span-2 border-t border-emerald-100/60 pt-2 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-500">Đồng bộ lần cuối:</span>{' '}
                      <span className="text-slate-700 font-mono font-medium">
                        {booking.lastSyncedAt || conn.lastSyncedAt || '28/09/2026 12:31'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Drawer Footer - Audit Info */}
        <div className="p-4 border-t border-rose-100 bg-slate-50/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs shrink-0">
          <div>
            <span className="text-slate-400">Cập nhật bởi: </span>
            <strong className="text-slate-800">{booking.lastUpdatedBy || 'Xuân Huyền'}</strong>
            <span className="mx-2 text-slate-300">•</span>
            <span className="text-slate-400">Thời gian: </span>
            <span className="text-slate-600 font-mono">{booking.updatedAt || '28/09/2026 12:10'}</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors self-end sm:self-auto"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
