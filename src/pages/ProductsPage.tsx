import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Sparkles,
  X,
  Users,
  CheckCircle2,
  ShieldCheck,
  Eye,
  Gift,
  ArrowRight,
  Loader2,
  Check,
  ExternalLink,
  Globe,
  Layers,
  Copy,
  FileText,
  Star,
  Percent
} from 'lucide-react';
import { Product, Company, NavigationRoute, BookingRecord } from '../types';
import { AddProductModal } from '../components/modals/AddProductModal';
import { getProductColor } from '../utils/productColorCoding';
import { ProductBadge } from '../components/common/ProductBadge';

interface ProductsPageProps {
  products: Product[];
  bookings?: BookingRecord[];
  activeCompany: Company;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
  onNavigate?: (route: NavigationRoute) => void;
  onAddProduct?: (product: Product, useForCampaign?: boolean) => void;
  onUpdateProduct?: (product: Product) => void;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  products,
  bookings = [],
  activeCompany,
  onShowToast,
  onNavigate,
  onAddProduct,
  onUpdateProduct
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeDetailImage, setActiveDetailImage] = useState<string | null>(null);
  const [localProducts, setLocalProducts] = useState<Product[]>([]);
  const [aiSearchingProduct, setAiSearchingProduct] = useState<Product | null>(null);
  const [aiWorkflowStep, setAiWorkflowStep] = useState<number>(1);
  const [isAiProcessing, setIsAiProcessing] = useState<boolean>(true);
  const [isEditingBrief, setIsEditingBrief] = useState(false);
  const [briefDraft, setBriefDraft] = useState('');
  const bookedCreatorsByProduct = new Map<string, Set<string>>();
  const confirmedBookingStatuses = new Set([
    'accepted', 'shipping pending', 'in transit', 'delivered', 'waiting content',
    'waiting leader approval', 'ready to air', 'posted', 'completed',
    'đã đồng ý', 'chờ vận đơn', 'đang vận chuyển', 'đã nhận hàng', 'đã air',
    'đã đăng bài', 'hoàn thành'
  ]);
  const normalizeBookingStatus = (status: unknown) => String(status || '').trim().toLowerCase();
  const normalizeProductKey = (value: unknown) => String(value || '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  bookings.forEach((booking) => {
    if (!confirmedBookingStatuses.has(normalizeBookingStatus(booking.bookingStatus))) return;
    const key = normalizeProductKey(booking.productId || booking.productName);
    const creator = normalizeProductKey(booking.creatorId || booking.creatorName || booking.bookingRecordId);
    if (key && creator) { const creators = bookedCreatorsByProduct.get(key) || new Set<string>(); creators.add(creator); bookedCreatorsByProduct.set(key, creators); }
  });
  const getBookedCount = (product: Product) => {
    const productKeys = [normalizeProductKey(product.id), normalizeProductKey(product.name)].filter(Boolean);
    const creators = new Set<string>();
    bookedCreatorsByProduct.forEach((set, key) => {
      if (productKeys.some((candidate) => key === candidate || key.includes(candidate) || candidate.includes(key))) set.forEach((creator) => creators.add(creator));
    });
    return creators.size;
  };
  const getSheetRecordCount = (product: Product) => {
    const productKeys = [normalizeProductKey(product.id), normalizeProductKey(product.name)].filter(Boolean);
    return bookings.filter((booking) => {
      const key = normalizeProductKey(booking.productId || booking.productName);
      return key && productKeys.some((candidate) => key === candidate || key.includes(candidate) || candidate.includes(key));
    }).length;
  };

  // Workflow steps: Product -> AI Analyze Product -> Creator Discovery -> Fit Score -> Shortlist
  useEffect(() => {
    if (!aiSearchingProduct) return;
    setAiWorkflowStep(1);
    setIsAiProcessing(true);

    const t1 = setTimeout(() => setAiWorkflowStep(2), 500);
    const t2 = setTimeout(() => setAiWorkflowStep(3), 1000);
    const t3 = setTimeout(() => setAiWorkflowStep(4), 1500);
    const t4 = setTimeout(() => {
      setAiWorkflowStep(5);
      setIsAiProcessing(false);
    }, 2000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [aiSearchingProduct]);

  // Reset active detail image when selected product changes
  useEffect(() => {
    if (selectedProduct) {
      setActiveDetailImage(selectedProduct.coverImage || selectedProduct.image);
      setBriefDraft(selectedProduct.briefUrl || '');
      setIsEditingBrief(false);
    } else {
      setActiveDetailImage(null);
    }
  }, [selectedProduct]);

  // Combine parent products with any locally added ones
  const combinedProducts = [
    ...localProducts,
    ...products.filter((p) => !localProducts.some((lp) => lp.id === p.id))
  ];

  // Filter products for active company
  const companyProducts = combinedProducts.filter((p) => p.companyId === activeCompany.id);
  const filteredProducts = companyProducts.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSaveProduct = (newProduct: Product, useForCampaign?: boolean) => {
    setLocalProducts((prev) => [newProduct, ...prev]);
    if (onAddProduct) {
      onAddProduct(newProduct, useForCampaign);
    } else {
      onShowToast(
        'Thêm sản phẩm thành công',
        `Đã thêm ${newProduct.name} với mục tiêu booking ${newProduct.bookingTarget} creators`,
        'success'
      );
      if (useForCampaign && onNavigate) {
        onNavigate('campaigns');
      }
    }
  };

  const handleSaveBrief = () => {
    if (!selectedProduct) return;
    const url = briefDraft.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      onShowToast('Link Brief chưa hợp lệ', 'Vui lòng dán một URL đầy đủ bắt đầu bằng http:// hoặc https://', 'info');
      return;
    }
    const updated = { ...selectedProduct, briefUrl: url || undefined, updatedAt: new Date().toISOString() };
    onUpdateProduct?.(updated);
    setSelectedProduct(updated);
    setIsEditingBrief(false);
    onShowToast('Đã cập nhật Brief', url ? 'Link Brief mới đã được lưu.' : 'Đã xoá link Brief.', 'success');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Danh Mục Sản Phẩm & Booking Quota
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600 border border-slate-200">
              {activeCompany.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi tiến độ booking KOC theo từng sản phẩm chủ lực. Khi đủ hạn ngạch booking sẽ chuyển sang sản phẩm kế tiếp.
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm sản phẩm</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên sản phẩm, danh mục..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <span className="text-xs text-slate-500">
          Tổng cộng: <strong>{filteredProducts.length}</strong> sản phẩm
        </span>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.map((p) => {
          const hasBookingTarget = p.bookingTarget !== undefined && p.bookingAccepted !== undefined;
          const bookingTarget = p.bookingTarget ?? 0;
          const bookingAccepted = getBookedCount(p);
          const remaining = Math.max(0, bookingTarget - bookingAccepted);
          const percent = Math.min(100, Math.round((bookingAccepted / bookingTarget) * 100));
          const isCompleted = bookingAccepted >= bookingTarget;
          const statusText = isCompleted ? 'Đã đủ booking' : (p.bookingStatus || 'Đang booking');

          return (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="relative flex h-56 w-full items-center justify-center overflow-hidden rounded-t-xl bg-slate-50 group">
                  {p.coverImage || p.coverImageUrl || p.image ? <img src={p.coverImage || p.coverImageUrl || p.image} alt={p.name} className="h-full w-full object-contain object-center p-3 transition-transform duration-300" /> : <div className="flex h-full items-center justify-center text-xs font-medium text-slate-400">Chưa có ảnh sản phẩm</div>}
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-xs text-[11px] font-bold text-slate-800 shadow-xs">
                    {p.priceDisplay || (p.price !== null ? `₫${p.price.toLocaleString()}` : 'Chưa cập nhật giá')}
                  </span>
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-900/70 backdrop-blur-xs text-[10px] font-medium text-white">
                    {p.category}
                  </span>
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/90 backdrop-blur-xs text-[10px] font-bold text-white shadow-xs">
                    {p.tiktokOrganicCommissionRate !== undefined && p.tiktokAdsCommissionRate !== undefined
                      ? `TikTok: ${p.tiktokOrganicCommissionRate}% TN | ${p.tiktokAdsCommissionRate}% Ads`
                      : p.tiktokOrganicCommissionRate !== undefined
                      ? `TikTok: ${p.tiktokOrganicCommissionRate}% TN`
                      : (p.shopeeCommissionRate !== undefined
                        ? `Shopee: ${p.shopeeCommissionRate}%`
                        : (p.commissionRate ? `Hoa hồng ${p.commissionRate}%` : 'Hoa hồng thỏa thuận'))}
                  </span>
                  {p.galleryImages && p.galleryImages.length > 1 && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-slate-950/75 backdrop-blur-xs text-[10px] font-semibold text-white flex items-center gap-1 shadow-xs">
                      <Layers className="w-3 h-3 text-rose-300" />
                      <span>{p.galleryImages.length} ảnh</span>
                    </span>
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <ProductBadge name={p.name} productId={p.id} size="md" />
                    {hasBookingTarget && isCompleted ? (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Đã đủ booking
                      </span>
                    ) : hasBookingTarget ? (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                        Đang booking
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">{p.description || 'Chưa cập nhật'}</p>

                  {/* Platform Commission Summary Badges */}
                  {(p.tiktokOrganicCommissionRate !== undefined ||
                    p.tiktokAdsCommissionRate !== undefined ||
                    p.shopeeCommissionRate !== undefined) && (
                    <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                      {p.tiktokOrganicCommissionRate !== undefined && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                          <span>TikTok Tự nhiên:</span>
                          <strong className="text-rose-800">{p.tiktokOrganicCommissionRate}%</strong>
                        </span>
                      )}
                      {p.tiktokAdsCommissionRate !== undefined && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                          <span>TikTok Ads:</span>
                          <strong className="text-indigo-800">{p.tiktokAdsCommissionRate}%</strong>
                        </span>
                      )}
                      {p.shopeeCommissionRate !== undefined && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200 text-[10px] font-semibold">
                          <span>Shopee:</span>
                          <strong className="text-orange-800">{p.shopeeCommissionRate}%</strong>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Platform Link Badges */}
                  {(p.tiktokShopUrl || p.shopeeUrl || p.websiteUrl) && (
                    <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-medium">Sàn:</span>
                      {p.tiktokShopUrl && (
                        <a
                          href={p.tiktokShopUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Mở link TikTok Shop"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-medium hover:bg-slate-800 transition-colors shadow-2xs"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          <span>TikTok Shop</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                        </a>
                      )}
                      {p.shopeeUrl && (
                        <a
                          href={p.shopeeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Mở link Shopee"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500 text-white text-[10px] font-medium hover:bg-orange-600 transition-colors shadow-2xs"
                        >
                          <span>Shopee</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                        </a>
                      )}
                      {p.websiteUrl && (
                        <a
                          href={p.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Mở link Website"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-medium hover:bg-indigo-100 transition-colors"
                        >
                          <Globe className="w-2.5 h-2.5" />
                          <span>Web</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                        </a>
                      )}
                    </div>
                  )}
                  {p.productUrlStatus === 'pending' && (
                    <div className="mt-2.5"><span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">Chờ link sản phẩm</span></div>
                  )}

                  {/* Booking Target / Quota Section (Replacing Stock/Inventory) */}
                  {hasBookingTarget ? <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 font-medium">Tiến độ Booking KOC</span>
                      <span className="font-bold text-slate-800">
                        {bookingAccepted} / {bookingTarget} <span className="text-indigo-600 font-semibold">({percent}%)</span>
                      </span>
                    </div>

                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden my-1.5">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] mt-1.5 text-slate-500">
                      <span>Mục tiêu: <strong className="text-slate-700">{bookingTarget}</strong></span>
                      <span>
                        Còn lại: <strong className={remaining === 0 ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>{remaining}</strong> creator
                      </span>
                    </div>
                  </div> : <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-500">Chưa thiết lập mục tiêu booking</div>}

                  {/* Campaign Tag */}
                  <div className="mt-3 flex items-center justify-between text-[11px] gap-2">
                    <span className="text-slate-400 shrink-0">Chiến dịch:</span>
                    <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded break-words text-right">
                      {p.campaignName || p.activeCampaigns?.[0] || 'Chưa gắn chiến dịch'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div className="p-4 pt-0 space-y-2">
                <button
                  onClick={() => setAiSearchingProduct(p)}
                  className="w-full py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 hover:opacity-95 rounded-lg shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tìm Creator bằng AI</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setSelectedProduct(p)}
                    className="py-1.5 text-xs font-semibold text-slate-700 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-300 rounded-lg transition-colors flex items-center justify-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Chi Tiết</span>
                  </button>

                  {p.briefUrl && <a href={p.briefUrl} target="_blank" rel="noreferrer" className="py-1.5 text-xs font-semibold text-slate-700 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-300 rounded-lg transition-colors flex items-center justify-center gap-1"><FileText className="w-3.5 h-3.5" /><span>Xem Brief</span></a>}

                  {!p.briefUrl && <button
                    onClick={() =>
                      onShowToast(
                        'Đăng ký gửi Sample',
                        `Đã mở đề xuất gửi mẫu "${p.name}" cho KOC được chọn`,
                        'info'
                      )
                    }
                    className="py-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors flex items-center justify-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Gửi Sample</span>
                  </button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* PRODUCT DETAIL MODAL (Displays all required fields) */}
      {/* ========================================================= */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in-50">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-600">
                  {selectedProduct.category}
                </span>
                <h3 className="text-base font-bold text-slate-900">{selectedProduct.name}</h3>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {/* Top Meta Summary */}
              <div className="flex flex-col sm:flex-row gap-5 items-start">
                <div className="w-full sm:w-52 space-y-2 shrink-0">
                  <div className="w-full h-40 rounded-xl overflow-hidden border border-slate-200 shadow-xs bg-slate-100 relative group">
                    <img
                      src={activeDetailImage || selectedProduct.coverImage || selectedProduct.image}
                      alt={selectedProduct.name}
                      className="w-full h-full object-contain bg-slate-50 transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-950/70 backdrop-blur-xs text-[10px] font-medium text-white">
                      Ảnh sản phẩm
                    </span>
                  </div>

                  {/* Gallery Thumbnails */}
                  {selectedProduct.galleryImages && selectedProduct.galleryImages.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {selectedProduct.galleryImages.map((img, idx) => {
                        const currentActive =
                          activeDetailImage || selectedProduct.coverImage || selectedProduct.image;
                        const isSelected = currentActive === img;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveDetailImage(img)}
                            className={`w-10 h-10 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer ${
                              isSelected
                                ? 'ring-2 ring-rose-500 border-rose-500'
                                : 'border-slate-200 opacity-60 hover:opacity-100'
                            }`}
                          >
                            <img src={img} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Doanh nghiệp (Company)</span>
                      <span className="font-bold text-slate-800 text-xs">{activeCompany.name}</span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Danh mục (Category)</span>
                      <span className="font-bold text-slate-800 text-xs">{selectedProduct.category}</span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Giá niêm yết (Price)</span>
                      <span className="font-bold text-emerald-600 text-xs">
                        {selectedProduct.priceDisplay || (selectedProduct.price !== null ? `₫${selectedProduct.price.toLocaleString()}` : 'Chưa cập nhật giá')}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Hoa hồng TikTok Shop</span>
                      <span className="font-bold text-rose-600 text-xs">
                        {selectedProduct.tiktokOrganicCommissionRate !== undefined
                          ? `${selectedProduct.tiktokOrganicCommissionRate}% tự nhiên`
                          : (selectedProduct.commissionRate ? `${selectedProduct.commissionRate}%` : '—')}
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-100">
                    <span className="text-[10px] text-indigo-600 font-semibold block">Chính sách gửi mẫu (Sample Policy)</span>
                    <p className="text-slate-700 font-medium text-xs mt-0.5">
                      {selectedProduct.samplePolicy}
                    </p>
                  </div>
                </div>
              </div>

              {/* ================================================= */}
              {/* HOA HỒNG THEO NỀN TẢNG */}
              {/* ================================================= */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-rose-500" />
                    <span>HOA HỒNG THEO NỀN TẢNG (COMMISSION BY PLATFORM)</span>
                  </div>
                  {selectedProduct.includeCommissionInOutreach && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-purple-600" />
                      Đưa vào tin nhắn Outreach
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* TikTok Shop Box */}
                  <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">
                          TT
                        </span>
                        <span className="font-bold text-xs text-slate-900">TikTok Shop</span>
                      </div>
                      <span className="text-[10px] font-medium text-slate-400">Độc lập</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 text-center">
                      <div className="p-2 rounded-lg bg-slate-50">
                        <span className="text-[10px] text-slate-500 block">Hoa hồng tự nhiên</span>
                        <span className="text-sm font-bold text-rose-600 mt-0.5 block">
                          {selectedProduct.tiktokOrganicCommissionRate !== undefined && selectedProduct.tiktokOrganicCommissionRate !== null
                            ? `${selectedProduct.tiktokOrganicCommissionRate}%`
                            : '—'}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50">
                        <span className="text-[10px] text-slate-500 block">Hoa hồng quảng cáo</span>
                        <span className="text-sm font-bold text-indigo-600 mt-0.5 block">
                          {selectedProduct.tiktokAdsCommissionRate !== undefined && selectedProduct.tiktokAdsCommissionRate !== null
                            ? `${selectedProduct.tiktokAdsCommissionRate}%`
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Shopee Box */}
                  <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-orange-500 text-white flex items-center justify-center text-[10px] font-bold">
                        S
                      </span>
                      <span className="font-bold text-xs text-slate-900">Shopee</span>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-50 text-center pt-1 border-t border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Hoa hồng sàn Shopee</span>
                      <span className="text-sm font-bold text-orange-600 mt-0.5 block">
                        {selectedProduct.shopeeCommissionRate !== undefined && selectedProduct.shopeeCommissionRate !== null
                          ? `${selectedProduct.shopeeCommissionRate}%`
                          : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Other Platforms Box */}
                  <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-xs">
                        <Globe className="w-3.5 h-3.5" />
                      </span>
                      <span className="font-bold text-xs text-slate-900">Nền tảng khác</span>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-50 text-center pt-1 border-t border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Chính sách thù lao</span>
                      <span className="text-xs font-semibold text-slate-700 mt-0.5 block line-clamp-2">
                        {selectedProduct.otherPlatformCompensation || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* TIẾN ĐỘ BOOKING KOC */}
              {(() => {
                const productKeys = [normalizeProductKey(selectedProduct.id), normalizeProductKey(selectedProduct.name)].filter(Boolean);
                const records = bookings.filter((booking) => {
                  const key = normalizeProductKey(booking.productId || booking.productName);
                  return key && productKeys.some((candidate) => key === candidate || key.includes(candidate) || candidate.includes(key));
                });
                const unique = (items: BookingRecord[]) => {
                  const seen = new Set<string>();
                  return items.filter((booking) => {
                    const key = normalizeProductKey(booking.creatorId || booking.creatorName || booking.bookingRecordId);
                    if (!key || seen.has(key)) return false;
                    seen.add(key); return true;
                  });
                };
                const booked = unique(records.filter((b) => confirmedBookingStatuses.has(normalizeBookingStatus(b.bookingStatus))));
                const processing = unique(records.filter((b) => {
                  const status = normalizeBookingStatus(b.bookingStatus);
                  return !['rejected', 'cancelled', 'canceled', 'từ chối', 'không phù hợp'].includes(status) && !['posted', 'completed', 'đã đăng bài', 'hoàn thành'].includes(status);
                }));
                const aired = unique(records.filter((b) => ['ready to air', 'posted', 'completed', 'đã air', 'đã đăng bài', 'hoàn thành'].includes(normalizeBookingStatus(b.bookingStatus)) || Boolean(b.publishedContentUrl || b.actualPostDate)));
                const ads = unique(records.filter((b) => Boolean(String(b.adsCode || '').trim())));
                const target = selectedProduct.bookingTarget;
                const isFull = typeof target === 'number' && booked.length >= target;
                return <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">TIẾN ĐỘ BOOKING KOC</div>
                      <div className="mt-1 text-xs font-bold text-slate-800"><span className="text-slate-500">Chiến dịch:</span> <span className="text-indigo-600">{selectedProduct.campaignName || 'Chưa gắn chiến dịch'}</span></div>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-xs font-bold ${isFull ? 'border-emerald-300 bg-emerald-100 text-emerald-800' : 'border-indigo-300 bg-indigo-100 text-indigo-800'}`}>{isFull ? 'Đã đủ booking' : 'Đang booking'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {[['Đã booking', booked.length, 'text-indigo-600'], ['Đang xử lý', processing.length, 'text-amber-600'], ['Đã Air', aired.length, 'text-emerald-600'], ['Có Code Ads', ads.length, 'text-purple-600']].map(([label, value, color]) => <div key={String(label)} className="rounded-lg border border-slate-200 bg-white p-3 text-center shadow-2xs"><span className="block text-[10px] text-slate-400">{label}</span><span className={`text-lg font-bold ${color}`}>{value} KOC</span></div>)}
                  </div>
                  {typeof target === 'number' && target > 0 && <div className="mt-3 text-[11px] font-medium text-slate-500">KPI booking: <strong className="text-slate-700">{target} KOC</strong></div>}
                  <div className="mt-3 text-[10px] text-slate-400">Nguồn: Google Sheet đồng bộ</div>
                </div>;
              })()}

              {/* Platform Links */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">BRIEF SẢN PHẨM</div>
                    <div className="mt-0.5 text-xs font-semibold text-slate-700">Brief sản phẩm</div>
                  </div>
                  {!isEditingBrief && <button type="button" onClick={() => setIsEditingBrief(true)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300 hover:text-rose-700">{selectedProduct.briefUrl ? 'Cập nhật Brief' : 'Thêm Brief'}</button>}
                </div>
                {isEditingBrief ? (
                  <div className="flex gap-2">
                    <input value={briefDraft} onChange={(event) => setBriefDraft(event.target.value)} placeholder="Dán link Brief" className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-200" />
                    <button type="button" onClick={handleSaveBrief} className="rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-600">Lưu</button>
                    <button type="button" onClick={() => { setBriefDraft(selectedProduct.briefUrl || ''); setIsEditingBrief(false); }} className="rounded-lg px-2 text-xs font-medium text-slate-500 hover:bg-slate-200">Huỷ</button>
                  </div>
                ) : selectedProduct.briefUrl ? (
                  <a href={selectedProduct.briefUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"><FileText className="h-3.5 w-3.5" />Xem Brief<ExternalLink className="h-3 w-3" /></a>
                ) : <span className="text-xs text-slate-400">Chưa có Brief</span>}
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                    LIÊN KẾT SẢN PHẨM TRÊN CÁC SÀN
                  </div>
                  <span className="text-[11px] text-slate-500">Mở trực tiếp link để kiểm tra</span>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-0.5">
                  {selectedProduct.tiktokShopUrl ? (
                    <a
                      href={selectedProduct.tiktokShopUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-xs transition-colors"
                    >
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span>Xem trên TikTok Shop</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  ) : null}

                  {selectedProduct.shopeeUrl ? (
                    <a
                      href={selectedProduct.shopeeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs shadow-xs transition-colors"
                    >
                      <span>Xem trên Shopee</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  ) : null}

                  {selectedProduct.websiteUrl ? (
                    <a
                      href={selectedProduct.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-indigo-700 border border-indigo-200 font-semibold text-xs shadow-2xs transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Xem Website / Landing Page</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  ) : null}

                  {!selectedProduct.tiktokShopUrl && !selectedProduct.shopeeUrl && !selectedProduct.websiteUrl && (
                    <span className="text-slate-400 italic text-[11px]">Chưa gắn liên kết sàn thương mại</span>
                  )}
                </div>
              </div>

              {/* Booking Notes for Team */}
              {selectedProduct.bookingNote && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-rose-50/70 via-pink-50/40 to-purple-50/40 border border-rose-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-rose-900 font-bold">
                      <Sparkles className="w-4 h-4 text-rose-500" />
                      <span>Ghi chú cho Team Booking (USP & Hook tiếp cận)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(selectedProduct.bookingNote || '');
                        onShowToast('Đã sao chép', 'Đã copy USP & Hook vào clipboard', 'info');
                      }}
                      className="text-[11px] font-semibold text-rose-700 hover:text-rose-900 flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy Hook</span>
                    </button>
                  </div>
                  <p className="text-slate-700 text-xs leading-relaxed font-medium">
                    {selectedProduct.bookingNote}
                  </p>
                </div>
              )}

              {/* Active Campaigns */}
              <div>
                <h4 className="font-bold text-slate-800 mb-2">CHIẾN DỊCH ĐANG THAM GIA</h4>
                {selectedProduct.activeCampaigns?.length ? <div className="flex flex-wrap gap-2">
                  {selectedProduct.activeCampaigns.map((camp, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-medium text-xs"
                    >
                      {camp}
                    </span>
                  ))}
                </div> : <span className="text-xs text-slate-400">Chưa gắn chiến dịch</span>}
              </div>

              {/* AI Product Knowledge */}
              {(() => {
                const hasAiKnowledge = Boolean(
                  selectedProduct.usp?.trim() ||
                  selectedProduct.targetCustomer?.trim() ||
                  selectedProduct.keyFeatures?.some((feature) => feature?.trim()),
                );
                return <div className="p-4 rounded-xl bg-purple-50/50 border border-purple-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-purple-900 font-bold">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span>AI PRODUCT KNOWLEDGE</span>
                  </div>
                  {hasAiKnowledge && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" /> Đã nạp dữ liệu AI
                  </span>}
                </div>

                {hasAiKnowledge ? <div className="space-y-2 text-slate-700">
                  <div>
                    <span className="font-semibold text-slate-900">USP nổi bật: </span>
                    <span>{selectedProduct.usp || '—'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Khách hàng mục tiêu: </span>
                    <span>{selectedProduct.targetCustomer || '—'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Điểm bán hàng chính: </span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {(selectedProduct.keyFeatures || []).filter((feature) => feature?.trim()).map((feat, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 bg-white border border-purple-200 text-purple-800 rounded text-[11px]"
                        >
                          • {feat}
                        </span>
                      ))}
                    </div>
                  </div>
                </div> : <div className="rounded-lg border border-dashed border-purple-200 bg-white/60 px-3 py-3 text-xs text-slate-500 flex items-center justify-between gap-3">
                  <span>Chưa có dữ liệu AI Product Knowledge</span>
                  <button type="button" onClick={() => setAiSearchingProduct(selectedProduct)} className="shrink-0 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700">Phân tích sản phẩm</button>
                </div>}
              </div>;
              })()}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between gap-2 px-6 py-4 border-t border-slate-100 bg-slate-50">
              <button
                onClick={() => {
                  const prod = selectedProduct;
                  setSelectedProduct(null);
                  setAiSearchingProduct(prod);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 hover:opacity-95 rounded-lg shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Tìm Creator bằng AI</span>
              </button>

              <button
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* AI CREATOR DISCOVERY FOR PRODUCT WORKFLOW MODAL */}
      {/* ========================================================= */}
      {aiSearchingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in-50">
          <div className="bg-white rounded-2xl border border-rose-100 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95">
            {/* Header */}
            <div className="p-5 border-b border-rose-100/80 bg-gradient-to-r from-rose-50/90 via-purple-50/50 to-pink-50/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-purple-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    AI Creator Discovery
                  </h3>
                  <p className="text-xs text-slate-500 truncate max-w-xs">
                    {aiSearchingProduct.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAiSearchingProduct(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Steps execution */}
            <div className="p-6 space-y-5">
              {/* Stepper */}
              <div className="space-y-2">
                {[
                  { num: 1, title: 'Đọc dữ liệu sản phẩm & USP' },
                  { num: 2, title: 'AI Analyze Product: Tệp khách hàng & phong cách' },
                  { num: 3, title: 'Creator Discovery: Quét toàn bộ KOC tương thích' },
                  { num: 4, title: 'Fit Score: Tính toán AI Fit Score (TB 89.2%)' },
                  { num: 5, title: 'Shortlist: Hoàn thiện danh sách đề xuất' }
                ].map((s) => {
                  const isDone = s.num < aiWorkflowStep;
                  const isCur = s.num === aiWorkflowStep;

                  return (
                    <div
                      key={s.num}
                      className={`flex items-center gap-3 p-2 rounded-xl text-xs transition-all ${
                        isDone
                          ? 'bg-emerald-50/60 border border-emerald-200/80 text-emerald-800 font-medium'
                          : isCur
                          ? 'bg-rose-50/70 border border-rose-200 text-rose-950 font-bold shadow-2xs'
                          : 'bg-slate-50/50 border border-slate-100 text-slate-400'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                          isDone
                            ? 'bg-emerald-500 text-white'
                            : isCur
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3 h-3 stroke-[3]" />
                        ) : isCur && isAiProcessing ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          s.num
                        )}
                      </div>
                      <span className="flex-1">{s.title}</span>
                      {isDone && (
                        <span className="text-[10px] font-semibold text-emerald-600">
                          Xong
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Final Result Card */}
              {!isAiProcessing && (
                <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50/70 via-rose-50/50 to-white p-4 space-y-3 animate-in fade-in duration-300 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      Kết quả AI Discovery
                    </span>
                    <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Đã tìm thấy 36 creator phù hợp
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    Hệ thống đã chọn lọc <strong>36 KOC ngành Travel/Lifestyle</strong> có chỉ số GMV &gt; 80M, độ tương tác trung bình &gt; 4.8% và tỷ lệ phản hồi cao nhất để gửi mẫu <strong>{aiSearchingProduct.name}</strong>.
                  </p>

                  <div className="p-2.5 rounded-xl bg-white border border-rose-100/80 text-[11px] space-y-1">
                    <div className="font-semibold text-slate-800">Top 3 Creator điểm Fit cao nhất:</div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>1. Tuấn Phượt Bụi (@tuanphuotbui)</span>
                      <span className="text-rose-600 font-bold">96% Fit</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>2. Linh Châu (@linh.chaau)</span>
                      <span className="text-rose-600 font-bold">92% Fit</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>3. Hiền Daily (@hienn.daily)</span>
                      <span className="text-rose-600 font-bold">85% Fit</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-rose-100 flex items-center justify-between">
              <button
                onClick={() => setAiSearchingProduct(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                Đóng
              </button>

              {!isAiProcessing && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setAiSearchingProduct(null);
                      if (onNavigate) onNavigate('creators');
                      onShowToast('Đã mở danh sách KOC phù hợp', '36 creator đã được lọc sẵn sàng cho bạn duyệt.', 'success');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Xem 36 Creator</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ADD PRODUCT MODAL (Enhanced with Media, Links & Notes)    */}
      {/* ========================================================= */}
      <AddProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        activeCompany={activeCompany}
        onSaveProduct={handleSaveProduct}
        onShowToast={onShowToast}
      />
    </div>
  );
};
