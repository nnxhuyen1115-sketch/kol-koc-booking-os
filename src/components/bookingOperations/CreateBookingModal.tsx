import React, { useState } from 'react';
import { Plus, X, Save, User, Package, Truck, Calendar, Sparkles } from 'lucide-react';
import { BookingRecord, Company, Campaign, Product, BookingStatus } from '../../types';
import { currentUser } from '../../data/currentUser';
import { normalizeProductName, registerOrGetProductColor } from '../../utils/productColorCoding';

interface CreateBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCompany: Company;
  campaigns: Campaign[];
  products: Product[];
  onCreateBooking: (newRecord: BookingRecord) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const CreateBookingModal: React.FC<CreateBookingModalProps> = ({
  isOpen,
  onClose,
  activeCompany,
  campaigns,
  products,
  onCreateBooking,
  onShowToast
}) => {
  const [creatorName, setCreatorName] = useState('');
  const [creatorUsername, setCreatorUsername] = useState('');
  const [creatorUrl, setCreatorUrl] = useState('');
  const [ownerPic, setOwnerPic] = useState(currentUser.name || 'Xuân Huyền');
  const [campaignName, setCampaignName] = useState(campaigns[0]?.name || 'Travel Creator September - STARGO GARDIS');
  const [productName, setProductName] = useState(products[0]?.name || 'STARGO GARDIS');
  const [productVariant, setProductVariant] = useState('Hồng Pastel (Size 20)');
  const [quote, setQuote] = useState('1.500.000 ₫');
  const [gmv, setGmv] = useState('150.000.000 ₫');
  const [trackingCode, setTrackingCode] = useState('');
  const [progressTrackingUrl, setProgressTrackingUrl] = useState('');
  const [plannedPostDate, setPlannedPostDate] = useState('');
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>('Accepted');
  const [leaderNote, setLeaderNote] = useState('KOC vừa chốt nhận cast, chuẩn bị gửi hàng');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorName.trim()) {
      onShowToast('Thiếu thông tin', 'Vui lòng nhập tên Creator', 'warning');
      return;
    }

    const nowFormatted = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newRecordId = `BK-${Date.now().toString().slice(-4)}`;

    const normProd = normalizeProductName(productName);
    const resolvedProductId = products.find(p => normalizeProductName(p.name) === normProd)?.id || (normProd ? `prod-${normProd.replace(/[^a-z0-9]/g, '-')}` : 'p-custom');
    registerOrGetProductColor(resolvedProductId, productName, undefined, activeCompany.id);

    const newRecord: BookingRecord = {
      bookingRecordId: newRecordId,
      companyId: activeCompany.id,
      campaignId: campaigns.find(c => c.name === campaignName)?.id || 'camp-custom',
      campaignName,
      productId: resolvedProductId,
      creatorProfileId: `c-${Date.now().toString().slice(-4)}`,
      ownerPic,
      creatorId: creatorUsername.startsWith('@') ? creatorUsername : `@${creatorUsername || 'creator'}`,
      creatorName,
      creatorAvatar: undefined,
      avatar_url: null,
      avatar_source: 'placeholder',
      avatar_updated_at: null,
      creatorUrl: creatorUrl || `https://www.tiktok.com/@${creatorUsername}`,
      creatorInfoRaw: `${creatorName} • ${creatorUsername} • Phụ trách bởi ${ownerPic}`,
      gmv: gmv || '—',
      quote: quote || '—',
      castingDate: nowFormatted.split(' ')[0],
      bookingQuantity: 1,
      productName,
      productVariant,
      shippingQuantity: 1,
      item: `${productName} (${productVariant})`,
      creatorGroup: 'KOC Booking',
      firstContactDate: nowFormatted.split(' ')[0],
      trackingCode,
      progressTrackingUrl,
      shippingDate: '',
      receivedDate: '',
      plannedPostDate,
      videoDemoUrl: '',
      leaderConfirmation: 'Mới tạo booking trên hệ thống',
      publishedContentUrl: '',
      actualPostDate: '',
      adsCode: '',
      ordersAfter15Days: null,
      leaderApproval: 'Mới tạo',
      leaderNote,
      createdAt: nowFormatted,
      updatedAt: nowFormatted,
      lastSyncedAt: '',
      lastUpdatedBy: currentUser.name,
      bookingStatus,
      shippingStatus: trackingCode ? 'shipped' : 'pending',
      contentStatus: 'not_started',
      leaderStatus: 'pending',
      syncStatus: 'needs_sync'
    };

    onCreateBooking(newRecord);
    onShowToast('Tạo Booking thành công', `Đã thêm record ${newRecordId} cho ${creatorName}`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-rose-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-500 to-pink-600 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Tạo Booking Thủ Công</h3>
              <p className="text-xs text-rose-100">Nhập thông tin creator đã đồng ý hợp tác vào hệ thống</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
          {/* Section 1: Creator */}
          <div>
            <span className="font-bold text-slate-800 uppercase tracking-wider block mb-2 text-[11px]">
              1. Thông tin Creator
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">Link theo dõi tiến độ</label>
                <input
                  type="url"
                  value={progressTrackingUrl}
                  onChange={(e) => setProgressTrackingUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
                <p className="mt-1 text-[10px] text-slate-400">Google Sheet, Notion hoặc link portal theo dõi booking.</p>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Tên Creator *</label>
                <input
                  type="text"
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Ví dụ: Hoàng Anh"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Username TikTok / ID</label>
                <input
                  type="text"
                  value={creatorUsername}
                  onChange={(e) => setCreatorUsername(e.target.value)}
                  placeholder="@hoanganh.review"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
              <div className="col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">PIC Phụ trách</label>
                <input
                  type="text"
                  value={ownerPic}
                  onChange={(e) => setOwnerPic(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Campaign & Product */}
          <div className="pt-2 border-t border-slate-100">
            <span className="font-bold text-slate-800 uppercase tracking-wider block mb-2 text-[11px]">
              2. Chiến dịch & Sản phẩm
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Chiến dịch</label>
                <input
                  type="text"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Sản phẩm</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Màu sắc / Phân loại</label>
                <input
                  type="text"
                  value={productVariant}
                  onChange={(e) => setProductVariant(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Báo giá (Cast)</label>
                <input
                  type="text"
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Vận chuyển & Kế hoạch Air */}
          <div className="pt-2 border-t border-slate-100">
            <span className="font-bold text-slate-800 uppercase tracking-wider block mb-2 text-[11px]">
              3. Vận chuyển & Lịch Air
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mã vận đơn (nếu có)</label>
                <input
                  type="text"
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  placeholder="GHTK1767..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Ngày Air dự kiến</label>
                <input
                  type="text"
                  value={plannedPostDate}
                  onChange={(e) => setPlannedPostDate(e.target.value)}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Trạng thái Booking</label>
                <select
                  value={bookingStatus}
                  onChange={(e) => setBookingStatus(e.target.value as BookingStatus)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                >
                  <option value="Accepted">Đã đồng ý</option>
                  <option value="Shipping Pending">Chờ vận đơn</option>
                  <option value="In Transit">Đang vận chuyển</option>
                  <option value="Delivered">Đã nhận hàng</option>
                  <option value="Waiting Content">Chờ nội dung</option>
                  <option value="Waiting Leader Approval">Chờ Leader duyệt</option>
                  <option value="Ready to Air">Sẵn sàng Air</option>
                  <option value="Posted">Đã Air</option>
                  <option value="Completed">Hoàn thành</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Ghi chú Leader</label>
                <input
                  type="text"
                  value={leaderNote}
                  onChange={(e) => setLeaderNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:text-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Lưu Booking</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
