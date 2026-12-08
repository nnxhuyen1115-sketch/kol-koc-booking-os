import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Upload,
  Image as ImageIcon,
  Trash2,
  ExternalLink,
  Globe,
  Sparkles,
  Check,
  AlertCircle,
  Eye,
  Star,
  Plus,
  Package,
  Layers,
  FileText,
  DollarSign,
  Percent,
  Users,
  Maximize2,
  Info
} from 'lucide-react';
import { Product, Company } from '../../types';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCompany: Company;
  onSaveProduct: (product: Product, useForCampaign?: boolean) => void;
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

// Preset product images to help user quickly test or use professional product shots
const PRESET_PRODUCT_IMAGES = [
  {
    title: 'Balo Du Lịch',
    url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Vali Khung Nhôm',
    url: 'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Serum B5 Mỹ Phẩm',
    url: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Túi Phụ Kiện',
    url: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Đèn Decor Phòng',
    url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Tai Nghe Chống Ồn',
    url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80'
  }
];

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  activeCompany,
  onSaveProduct,
  onShowToast
}) => {
  // A. Basic Info
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Balo & Phụ Kiện Du Lịch');
  const [listPrice, setListPrice] = useState<number>(1250000);
  const [bookingTarget, setBookingTarget] = useState<number>(50);

  // Platform Commission State (HOA HỒNG THEO NỀN TẢNG)
  // TikTok Shop independent fields
  const [tiktokOrganicCommissionRate, setTiktokOrganicCommissionRate] = useState<number | ''>(8);
  const [tiktokAdsCommissionRate, setTiktokAdsCommissionRate] = useState<number | ''>(2);
  // Shopee independent rate
  const [shopeeCommissionRate, setShopeeCommissionRate] = useState<number | ''>('');
  // Other platforms custom compensation
  const [otherPlatformCompensation, setOtherPlatformCompensation] = useState<string>('');
  // Outreach AI message toggle: [ ] Đưa thông tin hoa hồng vào tin nhắn
  const [includeCommissionInOutreach, setIncludeCommissionInOutreach] = useState<boolean>(true);

  // B. Media & Images
  const [coverImage, setCoverImage] = useState<string>('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [previewZoomImage, setPreviewZoomImage] = useState<string | null>(null);

  // C. Product Links
  const [tiktokShopUrl, setTiktokShopUrl] = useState('');
  const [shopeeUrl, setShopeeUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [productSourceUrl, setProductSourceUrl] = useState('');
  const [briefUrl, setBriefUrl] = useState('');
  const [sourceAnalysis, setSourceAnalysis] = useState<{ source?: string; message?: string; status?: string } | null>(null);
  const [isAnalyzingSource, setIsAnalyzingSource] = useState(false);

  // D. Policy & Description
  const [samplePolicy, setSamplePolicy] = useState(
    'Gửi miễn phí 01 sản phẩm trải nghiệm cho creator có từ 20K - 100K followers và engagement > 3.5%'
  );
  const [description, setDescription] = useState('');

  // E. Booking Notes (USP, Hook, Creator target)
  const [bookingNote, setBookingNote] = useState('');

  // Validation errors
  const [validationErrors, setValidationErrors] = useState<{ [key: string]: string }>({});

  const fileInputCoverRef = useRef<HTMLInputElement>(null);
  const fileInputGalleryRef = useRef<HTMLInputElement>(null);

  const analyzeSource = async () => {
    if (!productSourceUrl.trim() && !briefUrl.trim()) return;
    setIsAnalyzingSource(true); setSourceAnalysis(null);
    try {
      const response = await fetch('/api/products/analyze-source', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productUrl: productSourceUrl, briefUrl }) });
      const result = await response.json();
      setSourceAnalysis(result);
      onShowToast?.(response.ok ? 'Đã phân tích nguồn' : 'Không thể phân tích nguồn', result.message, 'info');
    } catch { setSourceAnalysis({ status: 'error', message: 'Không thể kết nối máy chủ phân tích.' }); }
    finally { setIsAnalyzingSource(false); }
  };

  // Lock body scroll
  useEffect(() => {
    if (!isOpen) return;
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewZoomImage) {
          setPreviewZoomImage(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, previewZoomImage]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  // URL Validator helper
  const isValidUrl = (urlString: string) => {
    if (!urlString.trim()) return true;
    try {
      const url = new URL(urlString.trim());
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  };

  // Handle Cover file upload
  const handleCoverFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      if (onShowToast) onShowToast('Lỗi định dạng', 'Vui lòng chọn file hình ảnh hợp lệ (JPG, PNG, WEBP)', 'info');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        setCoverImage(result);
        // Also add to gallery if not present
        if (!galleryImages.includes(result)) {
          setGalleryImages((prev) => [result, ...prev]);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Gallery files upload
  const handleGalleryFilesUpload = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) return;

    validFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          setGalleryImages((prev) => {
            if (prev.includes(result)) return prev;
            return [...prev, result];
          });
          // Set as cover if cover is empty
          setCoverImage((curr) => curr || result);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Add image from URL
  const handleAddManualUrl = () => {
    if (!manualImageUrl.trim()) return;
    const url = manualImageUrl.trim();
    if (!isValidUrl(url)) {
      if (onShowToast) onShowToast('URL không hợp lệ', 'Vui lòng nhập link ảnh bắt đầu bằng http:// hoặc https://', 'info');
      return;
    }
    if (!coverImage) {
      setCoverImage(url);
    }
    if (!galleryImages.includes(url)) {
      setGalleryImages((prev) => [...prev, url]);
    }
    setManualImageUrl('');
  };

  // Remove an image from gallery
  const handleRemoveGalleryImage = (indexToRemove: number) => {
    const targetImage = galleryImages[indexToRemove];
    const newGallery = galleryImages.filter((_, idx) => idx !== indexToRemove);
    setGalleryImages(newGallery);

    // If removed image was cover, reassign cover
    if (coverImage === targetImage) {
      setCoverImage(newGallery[0] || '');
    }
  };

  // Set an image as cover
  const handleSetAsCover = (imgUrl: string) => {
    setCoverImage(imgUrl);
    if (onShowToast) {
      onShowToast('Đã đổi ảnh đại diện', 'Ảnh được chọn đã trở thành ảnh đại diện chính của sản phẩm', 'success');
    }
  };

  // Validate form
  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!productName.trim()) {
      errors.productName = 'Vui lòng nhập tên sản phẩm';
    }
    if (!category.trim()) {
      errors.category = 'Vui lòng nhập danh mục sản phẩm';
    }
    if (!listPrice || listPrice <= 0) {
      errors.listPrice = 'Giá bán phải lớn hơn 0';
    }
    if (!bookingTarget || bookingTarget <= 0) {
      errors.bookingTarget = 'Mục tiêu creator phải lớn hơn 0';
    }

    // Platform commissions are independent and optional, but validate bounds if entered
    if (
      tiktokOrganicCommissionRate !== '' &&
      (Number(tiktokOrganicCommissionRate) < 0 || Number(tiktokOrganicCommissionRate) > 100)
    ) {
      errors.tiktokOrganicCommissionRate = 'Hoa hồng tự nhiên TikTok từ 0% đến 100%';
    }
    if (
      tiktokAdsCommissionRate !== '' &&
      (Number(tiktokAdsCommissionRate) < 0 || Number(tiktokAdsCommissionRate) > 100)
    ) {
      errors.tiktokAdsCommissionRate = 'Hoa hồng quảng cáo TikTok từ 0% đến 100%';
    }
    if (
      shopeeCommissionRate !== '' &&
      (Number(shopeeCommissionRate) < 0 || Number(shopeeCommissionRate) > 100)
    ) {
      errors.shopeeCommissionRate = 'Hoa hồng sàn Shopee từ 0% đến 100%';
    }

    // Validate platform links if provided
    if (tiktokShopUrl.trim() && !isValidUrl(tiktokShopUrl)) {
      errors.tiktokShopUrl = 'Link TikTok Shop không hợp lệ (cần bắt đầu bằng https://)';
    }
    if (shopeeUrl.trim() && !isValidUrl(shopeeUrl)) {
      errors.shopeeUrl = 'Link Shopee không hợp lệ (cần bắt đầu bằng https://)';
    }
    if (websiteUrl.trim() && !isValidUrl(websiteUrl)) {
      errors.websiteUrl = 'Link Website không hợp lệ (cần bắt đầu bằng https://)';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = (useForCampaign: boolean = false) => {
    if (!validateForm()) {
      if (onShowToast) {
        onShowToast('Thông tin chưa hợp lệ', 'Vui lòng kiểm tra lại các trường bắt buộc và định dạng link', 'info');
      }
      return;
    }

    // Fallback cover image if none uploaded
    const finalCover =
      coverImage ||
      galleryImages[0] ||
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=80';

    const finalGallery = galleryImages.length > 0 ? galleryImages : [finalCover];

    const organicVal = tiktokOrganicCommissionRate !== '' ? Number(tiktokOrganicCommissionRate) : undefined;
    const adsVal = tiktokAdsCommissionRate !== '' ? Number(tiktokAdsCommissionRate) : undefined;
    const shopeeVal = shopeeCommissionRate !== '' ? Number(shopeeCommissionRate) : undefined;
    const primaryRate = organicVal ?? shopeeVal ?? 0;

    // Build features list without summing
    const featureComms: string[] = [];
    if (organicVal !== undefined && adsVal !== undefined) {
      featureComms.push(`TikTok: ${organicVal}% tự nhiên | ${adsVal}% ads`);
    } else if (organicVal !== undefined) {
      featureComms.push(`TikTok: ${organicVal}% tự nhiên`);
    } else if (adsVal !== undefined) {
      featureComms.push(`TikTok: ${adsVal}% ads`);
    }
    if (shopeeVal !== undefined) {
      featureComms.push(`Shopee: ${shopeeVal}%`);
    }
    if (otherPlatformCompensation.trim()) {
      featureComms.push(otherPlatformCompensation.trim());
    }

    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      companyId: activeCompany.id,
      name: productName.trim(),
      productName: productName.trim(),
      category: category.trim(),
      price: Number(listPrice),
      listPrice: Number(listPrice),
      priceDisplay: `₫${Number(listPrice).toLocaleString('vi-VN')}`,
      commissionRate: primaryRate,
      tiktokOrganicCommissionRate: organicVal,
      tiktokAdsCommissionRate: adsVal,
      shopeeCommissionRate: shopeeVal,
      otherPlatformCompensation: otherPlatformCompensation.trim() || undefined,
      includeCommissionInOutreach: includeCommissionInOutreach,
      image: finalCover,
      coverImage: finalCover,
      galleryImages: finalGallery,
      tiktokShopUrl: tiktokShopUrl.trim() || undefined,
      shopeeUrl: shopeeUrl.trim() || undefined,
      websiteUrl: websiteUrl.trim() || productSourceUrl.trim() || undefined,
      briefUrl: briefUrl.trim() || undefined,
      bookingNote: bookingNote.trim() || undefined,
      bookingTarget: Number(bookingTarget),
      bookingAccepted: 0,
      bookingStatus: 'Đang booking',
      aiKnowledgeStatus: 'pending',
      description:
        description.trim() ||
        `${productName.trim()} thuộc danh mục ${category.trim()}${
          featureComms.length > 0 ? ` (${featureComms.join('; ')})` : ''
        }.`,
      usp: bookingNote.trim() || 'Chất lượng cao, phù hợp review trải nghiệm thực tế',
      targetCustomer: 'Khách hàng tiềm năng trên TikTok Shop, Shopee và E-commerce',
      samplePolicy: samplePolicy.trim() || 'Hỗ trợ gửi mẫu theo thỏa thuận',
      keyFeatures: [
        featureComms.length > 0 ? featureComms.join(' • ') : 'Hoa hồng thỏa thuận',
        `Hạn ngạch ${bookingTarget} creators`,
        tiktokShopUrl ? 'Có sẵn trên TikTok Shop' : 'Hàng chính hãng có bảo hành'
      ],
      activeCampaigns: ['Chiến dịch Booking KOC Mới'],
      campaignName: 'Chiến dịch Booking KOC Mới'
    };

    onSaveProduct(newProduct, useForCampaign);
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs animate-in fade-in-50"
    >
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* ========================================================= */}
        {/* MODAL HEADER (Sticky Top) */}
        {/* ========================================================= */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-rose-50/60 via-pink-50/30 to-purple-50/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-xs">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 tracking-tight">Thêm Sản Phẩm Mới</h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100/70 text-rose-700 border border-rose-200">
                  {activeCompany.name}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Thiết lập thông tin sản phẩm, hình ảnh media, link sàn và hạn ngạch booking KOC
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ========================================================= */}
        {/* MODAL BODY (Internal Scroll) */}
        {/* ========================================================= */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-slate-700">
          {/* ========================================================= */}
          {/* SECTION A: THÔNG TIN CƠ BẢN */}
          {/* ========================================================= */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                  A
                </span>
                <span>Thông tin cơ bản</span>
              </div>
              <span className="text-[11px] text-slate-400">Các trường có dấu (*) là bắt buộc</span>
            </div>

            {/* Tên sản phẩm */}
            <div>
              <label className="block font-semibold text-slate-800 mb-1">
                Tên sản phẩm <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="VD: STARGO GARDIS - Balo Du Lịch Pro Ultra 35L hoặc Serum B5 Phục Hồi..."
                value={productName}
                onChange={(e) => {
                  setProductName(e.target.value);
                  if (validationErrors.productName) {
                    setValidationErrors((prev) => ({ ...prev, productName: '' }));
                  }
                }}
                className={`w-full bg-slate-50/80 border rounded-xl px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all font-medium ${
                  validationErrors.productName ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                }`}
              />
              {validationErrors.productName && (
                <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {validationErrors.productName}
                </p>
              )}
            </div>

            {/* Danh mục & Giá niêm yết */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Danh mục sản phẩm <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="VD: Balo & Vali, Chăm sóc da, Phụ kiện..."
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    if (validationErrors.category) {
                      setValidationErrors((prev) => ({ ...prev, category: '' }));
                    }
                  }}
                  className={`w-full bg-slate-50/80 border rounded-xl px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all ${
                    validationErrors.category ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                  }`}
                />
                {validationErrors.category && (
                  <p className="text-[11px] text-rose-600 mt-1">{validationErrors.category}</p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Giá bán niêm yết (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1000"
                    step="5000"
                    placeholder="1250000"
                    value={listPrice || ''}
                    onChange={(e) => {
                      setListPrice(Number(e.target.value));
                      if (validationErrors.listPrice) {
                        setValidationErrors((prev) => ({ ...prev, listPrice: '' }));
                      }
                    }}
                    className={`w-full bg-slate-50/80 border rounded-xl pl-3.5 pr-14 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all ${
                      validationErrors.listPrice ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-[11px]">
                    VNĐ
                  </span>
                </div>
                {listPrice > 0 && (
                  <span className="text-[11px] text-emerald-600 font-medium mt-1 block">
                    ≈ ₫{listPrice.toLocaleString('vi-VN')}
                  </span>
                )}
              </div>
            </div>

            {/* Mục tiêu số creator cần booking */}
            <div>
              <label className="block font-semibold text-slate-800 mb-1">
                Mục tiêu số creator cần booking <span className="text-rose-500">*</span>
              </label>
              <div className="relative max-w-xs">
                <input
                  type="number"
                  min="1"
                  max="500"
                  placeholder="50"
                  value={bookingTarget || ''}
                  onChange={(e) => {
                    setBookingTarget(Number(e.target.value));
                    if (validationErrors.bookingTarget) {
                      setValidationErrors((prev) => ({ ...prev, bookingTarget: '' }));
                    }
                  }}
                  className={`w-full bg-slate-50/80 border rounded-xl pl-3.5 pr-20 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all ${
                    validationErrors.bookingTarget ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                  }`}
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-[11px]">
                  creators
                </span>
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Hạn ngạch KOC chốt deal thành công cho sản phẩm này
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
              <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[10px] font-bold">A2</span>
              <span>Nguồn sản phẩm & AI phân tích</span>
            </div>
            <p className="text-[11px] text-slate-500">Dán link sản phẩm hoặc Brief để hệ thống tự đọc và đề xuất thông tin.</p>
            <input value={productSourceUrl} onChange={(e) => setProductSourceUrl(e.target.value)} placeholder="Dán link TikTok Shop, Shopee hoặc website sản phẩm..." className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/20" />
            <input value={briefUrl} onChange={(e) => setBriefUrl(e.target.value)} placeholder="Dán link Google Drive / tài liệu Brief..." className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/20" />
            <button type="button" disabled={!productSourceUrl.trim() && !briefUrl.trim() || isAnalyzingSource} onClick={analyzeSource} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-600 text-white font-semibold disabled:opacity-40">
              <Sparkles className="w-3.5 h-3.5" /> {isAnalyzingSource ? 'Đang phân tích...' : 'Phân tích bằng AI'}
            </button>
            {sourceAnalysis && <div className="rounded-xl border border-purple-100 bg-purple-50/50 p-3 text-[11px]"><div className="font-semibold text-purple-800">Nguồn phát hiện: {sourceAnalysis.source || 'Không xác định'}</div><div className="text-slate-600 mt-1">{sourceAnalysis.message}</div></div>}
          </div>

          {/* ========================================================= */}
          {/* SECTION B: HOA HỒNG THEO NỀN TẢNG (COMMISSION BY PLATFORM) */}
          {/* ========================================================= */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                  B
                </span>
                <span>Hoa hồng theo nền tảng</span>
              </div>
              <span className="text-[11px] text-slate-400 font-medium">
                Từng mức hoa hồng độc lập, không cộng dồn
              </span>
            </div>

            {/* Sub-card 1: TikTok Shop */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-xs space-y-3.5 border border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center font-bold text-xs text-rose-400">
                    TT
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white flex items-center gap-2">
                      <span>TikTok Shop</span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        Độc lập
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Tách biệt hoa hồng tự nhiên và hoa hồng quảng cáo
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Hoa hồng tự nhiên (%) */}
                <div className="bg-white/5 rounded-xl p-3 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-white text-xs">
                      Hoa hồng tự nhiên (%)
                    </label>
                    <span className="text-[10px] text-rose-300 font-semibold px-1.5 py-0.5 rounded bg-rose-500/20">
                      Organic
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      placeholder="VD: 8"
                      value={tiktokOrganicCommissionRate}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : Number(e.target.value);
                        setTiktokOrganicCommissionRate(val);
                        if (validationErrors.tiktokOrganicCommissionRate) {
                          setValidationErrors((prev) => ({ ...prev, tiktokOrganicCommissionRate: '' }));
                        }
                      }}
                      className="w-full bg-slate-950/80 border border-slate-700 rounded-lg pl-3 pr-8 py-2 text-white font-bold text-xs focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">%</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Hoa hồng cho video/livestream tự nhiên (không chạy ads)
                  </p>
                  {validationErrors.tiktokOrganicCommissionRate && (
                    <p className="text-[10px] text-rose-400">{validationErrors.tiktokOrganicCommissionRate}</p>
                  )}
                </div>

                {/* Hoa hồng quảng cáo (%) */}
                <div className="bg-white/5 rounded-xl p-3 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-white text-xs">
                      Hoa hồng quảng cáo (%)
                    </label>
                    <span className="text-[10px] text-indigo-300 font-semibold px-1.5 py-0.5 rounded bg-indigo-500/20">
                      Ads Commission
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      placeholder="VD: 2"
                      value={tiktokAdsCommissionRate}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : Number(e.target.value);
                        setTiktokAdsCommissionRate(val);
                        if (validationErrors.tiktokAdsCommissionRate) {
                          setValidationErrors((prev) => ({ ...prev, tiktokAdsCommissionRate: '' }));
                        }
                      }}
                      className="w-full bg-slate-950/80 border border-slate-700 rounded-lg pl-3 pr-8 py-2 text-white font-bold text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">%</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Hoa hồng áp dụng khi chạy Spark Ads / Ads đẩy đơn
                  </p>
                  {validationErrors.tiktokAdsCommissionRate && (
                    <p className="text-[10px] text-rose-400">{validationErrors.tiktokAdsCommissionRate}</p>
                  )}
                </div>
              </div>

              {/* Informative helper note */}
              <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-start gap-2 text-[11px] text-slate-300">
                <Info className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Hai field này là <strong>độc lập</strong> (cho phép để trống nếu chưa có dữ liệu). Hệ thống <strong>không tự cộng 2 mức hoa hồng này thành một con số duy nhất</strong>.
                </span>
              </div>
            </div>

            {/* Sub-card 2: Multi-Platform (Shopee & Other Platforms) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Shopee */}
              <div className="bg-orange-50/50 rounded-2xl p-4 border border-orange-200/80 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-xs">
                    S
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-orange-950">Shopee Affiliate</h5>
                    <p className="text-[10px] text-orange-700/80">Chính sách hoa hồng sàn Shopee</p>
                  </div>
                </div>

                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    placeholder="VD: 5"
                    value={shopeeCommissionRate}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setShopeeCommissionRate(val);
                      if (validationErrors.shopeeCommissionRate) {
                        setValidationErrors((prev) => ({ ...prev, shopeeCommissionRate: '' }));
                      }
                    }}
                    className="w-full bg-white border border-orange-200 rounded-xl pl-3 pr-8 py-2 text-slate-900 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">%</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Commission / policy riêng cho Shopee (để trống nếu chưa cấu hình)
                </p>
                {validationErrors.shopeeCommissionRate && (
                  <p className="text-[10px] text-rose-600">{validationErrors.shopeeCommissionRate}</p>
                )}
              </div>

              {/* Other Platforms / Custom Compensation */}
              <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center text-xs">
                    <Globe className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-slate-900">Nền tảng khác / Thù lao tùy chỉnh</h5>
                    <p className="text-[10px] text-slate-500">Instagram, YouTube, deal độc quyền</p>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="VD: Thỏa thuận riêng theo deal booking độc quyền..."
                  value={otherPlatformCompensation}
                  onChange={(e) => setOtherPlatformCompensation(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <p className="text-[10px] text-slate-500">
                  Custom compensation cho các kênh khác ngoài TikTok / Shopee
                </p>
              </div>
            </div>

            {/* Toggle: [ ] Đưa thông tin hoa hồng vào tin nhắn */}
            <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200/90 cursor-pointer hover:bg-purple-100/60 transition-colors">
              <input
                type="checkbox"
                checked={includeCommissionInOutreach}
                onChange={(e) => setIncludeCommissionInOutreach(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-slate-300 cursor-pointer"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-purple-950 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>Đưa thông tin hoa hồng vào tin nhắn (AI Outreach Assistant)</span>
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-purple-200/70 text-purple-800">
                    AI Auto-Hook
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Nếu bật, AI sẽ đưa thông tin vào tin nhắn:{' '}
                  <span className="font-semibold text-purple-800">
                    "{tiktokOrganicCommissionRate !== '' && tiktokAdsCommissionRate !== ''
                      ? `Hoa hồng tự nhiên ${tiktokOrganicCommissionRate}% và hoa hồng quảng cáo ${tiktokAdsCommissionRate}%.`
                      : tiktokOrganicCommissionRate !== ''
                      ? `Hoa hồng tự nhiên ${tiktokOrganicCommissionRate}%.`
                      : tiktokAdsCommissionRate !== ''
                      ? `Hoa hồng quảng cáo ${tiktokAdsCommissionRate}%.`
                      : (shopeeCommissionRate !== '' ? `Hoa hồng Shopee ${shopeeCommissionRate}%.` : 'Hoa hồng thỏa thuận theo từng sàn.')}"
                  </span>
                  <span className="text-rose-600 font-medium ml-1">
                    (Không tự cộng 2 mức hoa hồng này thành một con số duy nhất).
                  </span>
                </p>
              </div>
            </label>
          </div>

          {/* ========================================================= */}
          {/* SECTION C: HÌNH ẢNH SẢN PHẨM (Media Section) */}
          {/* ========================================================= */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                  C
                </span>
                <span>Hình ảnh sản phẩm (Media & Preview)</span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                {galleryImages.length} ảnh đã nạp
              </span>
            </div>

            {/* Sub-section A: Ảnh đại diện sản phẩm */}
            <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <span>Ảnh đại diện chính (Cover Image)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Ảnh hiển thị trên card sản phẩm và trong đề xuất gửi cho KOC
                  </p>
                </div>
                {coverImage && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600" />
                    Đã có ảnh chính
                  </span>
                )}
              </div>

              {coverImage ? (
                <div className="flex flex-col sm:flex-row gap-4 items-center bg-white p-3 rounded-xl border border-slate-200">
                  <div className="relative group w-32 h-28 sm:w-36 sm:h-28 rounded-lg overflow-hidden border border-slate-200 shadow-2xs shrink-0 bg-slate-100">
                    <img
                      src={coverImage}
                      alt="Ảnh đại diện sản phẩm"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewZoomImage(coverImage)}
                        title="Xem ảnh lớn"
                        className="p-1.5 rounded-full bg-white/90 text-slate-700 hover:bg-white"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 space-y-1.5 text-center sm:text-left">
                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <span className="font-semibold text-slate-800 text-xs">Ảnh đại diện đang kích hoạt</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200">
                        Primary Cover
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-1 break-all">
                      {coverImage.startsWith('data:') ? 'Ảnh tải lên từ máy tính (base64)' : coverImage}
                    </p>
                    <div className="flex items-center gap-2 pt-1 justify-center sm:justify-start">
                      <button
                        type="button"
                        onClick={() => fileInputCoverRef.current?.click()}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Đổi ảnh khác</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCoverImage('')}
                        className="px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        Gỡ bỏ
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* Drag & Drop Cover Upload Area */
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingCover(true);
                  }}
                  onDragLeave={() => setIsDraggingCover(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingCover(false);
                    if (e.dataTransfer.files?.[0]) {
                      handleCoverFileUpload(e.dataTransfer.files[0]);
                    }
                  }}
                  onClick={() => fileInputCoverRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                    isDraggingCover
                      ? 'border-rose-500 bg-rose-50/50 scale-[0.99]'
                      : 'border-slate-200 hover:border-rose-400 bg-white hover:bg-rose-50/20'
                  }`}
                >
                  <input
                    ref={fileInputCoverRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleCoverFileUpload(e.target.files[0]);
                      }
                    }}
                  />
                  <div className="w-10 h-10 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-2">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="font-semibold text-slate-800 text-xs">
                    Kéo & thả ảnh đại diện vào đây, hoặc <span className="text-rose-600 underline">chọn từ máy tính</span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Định dạng hỗ trợ: JPG, PNG, WEBP (Khuyên dùng tỉ lệ 1:1 hoặc 4:3, tối đa 5MB)
                  </p>
                </div>
              )}
            </div>

            {/* Sub-section B: Bộ ảnh sản phẩm (Gallery Images) */}
            <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-purple-600" />
                    <span>Bộ ảnh chi tiết & góc chụp (Gallery)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Thêm nhiều hình ảnh để KOC có tư liệu phong phú làm video review / chụp unbox
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputGalleryRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm ảnh vào bộ</span>
                </button>
                <input
                  ref={fileInputGalleryRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleGalleryFilesUpload(e.target.files);
                    }
                  }}
                />
              </div>

              {/* Gallery Grid or Placeholder */}
              {galleryImages.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {galleryImages.map((imgUrl, idx) => {
                    const isCover = coverImage === imgUrl;
                    return (
                      <div
                        key={idx}
                        className={`relative group rounded-xl overflow-hidden border bg-white shadow-2xs aspect-square flex flex-col justify-between transition-all ${
                          isCover ? 'ring-2 ring-rose-500 border-rose-400' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Gallery image ${idx + 1}`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />

                        {/* Top Badges */}
                        <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between">
                          {isCover ? (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-600 text-white shadow-xs">
                              ★ Ảnh chính
                            </span>
                          ) : (
                            <span />
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveGalleryImage(idx);
                            }}
                            title="Xóa ảnh này"
                            className="w-6 h-6 rounded-full bg-slate-900/70 hover:bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xs"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Hover Overlay Actions */}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewZoomImage(imgUrl)}
                            title="Xem ảnh lớn"
                            className="px-2 py-1 text-[10px] font-medium text-white bg-white/20 hover:bg-white/30 rounded backdrop-blur-xs flex items-center gap-1"
                          >
                            <Maximize2 className="w-3 h-3" />
                            <span>Phóng to</span>
                          </button>

                          {!isCover && (
                            <button
                              type="button"
                              onClick={() => handleSetAsCover(imgUrl)}
                              className="px-2 py-1 text-[10px] font-bold text-rose-200 hover:text-white bg-rose-600/80 hover:bg-rose-600 rounded backdrop-blur-xs"
                            >
                              Làm ảnh chính
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Sub-section C: Placeholder nếu chưa có ảnh */
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingGallery(true);
                  }}
                  onDragLeave={() => setIsDraggingGallery(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingGallery(false);
                    if (e.dataTransfer.files) {
                      handleGalleryFilesUpload(e.dataTransfer.files);
                    }
                  }}
                  className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                    isDraggingGallery
                      ? 'border-purple-500 bg-purple-50/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-2">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <p className="font-semibold text-slate-700 text-xs">Chưa có hình ảnh sản phẩm</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Tải lên ít nhất 1 ảnh đại diện hoặc chọn nhanh ảnh mẫu có sẵn bên dưới
                  </p>
                </div>
              )}

              {/* Paste Image URL or Select Sample Photos */}
              <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="Hoặc dán URL link ảnh trực tiếp (https://...)..."
                      value={manualImageUrl}
                      onChange={(e) => setManualImageUrl(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddManualUrl}
                    disabled={!manualImageUrl.trim()}
                    className="px-3 py-1.5 font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors shrink-0"
                  >
                    + Nạp URL
                  </button>
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] text-slate-400 shrink-0">Gợi ý ảnh mẫu e-commerce:</span>
                  {PRESET_PRODUCT_IMAGES.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (!coverImage) setCoverImage(preset.url);
                        if (!galleryImages.includes(preset.url)) {
                          setGalleryImages((prev) => [...prev, preset.url]);
                        }
                        if (onShowToast) {
                          onShowToast('Đã thêm ảnh mẫu', `Đã thêm mẫu ${preset.title} vào gallery`, 'info');
                        }
                      }}
                      className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 border border-slate-200 transition-colors"
                    >
                      + {preset.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION D: LIÊN KẾT SẢN PHẨM (TikTok Shop / Shopee / Web) */}
          {/* ========================================================= */}
          <div className="space-y-3.5 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                  D
                </span>
                <span>Liên kết sản phẩm trên các sàn thương mại</span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">Khuyến khích có ít nhất 1 link</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* TikTok Shop */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">
                    TT
                  </span>
                  <span>Link TikTok Shop</span>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    placeholder="https://shop.tiktok.com/view/product/..."
                    value={tiktokShopUrl}
                    onChange={(e) => {
                      setTiktokShopUrl(e.target.value);
                      if (validationErrors.tiktokShopUrl) {
                        setValidationErrors((prev) => ({ ...prev, tiktokShopUrl: '' }));
                      }
                    }}
                    className={`w-full bg-slate-50/80 border rounded-xl pl-3 pr-8 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-xs ${
                      validationErrors.tiktokShopUrl ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {tiktokShopUrl && (
                    <a
                      href={tiktokShopUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {validationErrors.tiktokShopUrl && (
                  <p className="text-[10px] text-rose-600">{validationErrors.tiktokShopUrl}</p>
                )}
              </div>

              {/* Shopee */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-orange-500 text-white flex items-center justify-center text-[10px] font-bold">
                    S
                  </span>
                  <span>Link Shopee</span>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    placeholder="https://shopee.vn/product/..."
                    value={shopeeUrl}
                    onChange={(e) => {
                      setShopeeUrl(e.target.value);
                      if (validationErrors.shopeeUrl) {
                        setValidationErrors((prev) => ({ ...prev, shopeeUrl: '' }));
                      }
                    }}
                    className={`w-full bg-slate-50/80 border rounded-xl pl-3 pr-8 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-xs ${
                      validationErrors.shopeeUrl ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {shopeeUrl && (
                    <a
                      href={shopeeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {validationErrors.shopeeUrl && (
                  <p className="text-[10px] text-rose-600">{validationErrors.shopeeUrl}</p>
                )}
              </div>

              {/* Website / Landing Page */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">
                    <Globe className="w-3.5 h-3.5" />
                  </span>
                  <span>Website / Landing Page</span>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    placeholder="https://brand.com/product/..."
                    value={websiteUrl}
                    onChange={(e) => {
                      setWebsiteUrl(e.target.value);
                      if (validationErrors.websiteUrl) {
                        setValidationErrors((prev) => ({ ...prev, websiteUrl: '' }));
                      }
                    }}
                    className={`w-full bg-slate-50/80 border rounded-xl pl-3 pr-8 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-xs ${
                      validationErrors.websiteUrl ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {websiteUrl && (
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {validationErrors.websiteUrl && (
                  <p className="text-[10px] text-rose-600">{validationErrors.websiteUrl}</p>
                )}
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION E: CHÍNH SÁCH & MÔ TẢ */}
          {/* ========================================================= */}
          <div className="space-y-3.5 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                  E
                </span>
                <span>Chính sách gửi mẫu & mô tả sản phẩm</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-800 mb-1">
                Chính sách gửi mẫu (Sample Policy)
              </label>
              <input
                type="text"
                placeholder="VD: Gửi miễn phí 01 sản phẩm cho creator có trên 50K followers..."
                value={samplePolicy}
                onChange={(e) => setSamplePolicy(e.target.value)}
                className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Quy định điều kiện nhận sản phẩm mẫu trải nghiệm trước khi đăng bài review
              </span>
            </div>

            <div>
              <label className="block font-semibold text-slate-800 mb-1">Mô tả sản phẩm</label>
              <textarea
                rows={2}
                placeholder="Mô tả công năng chính, chất liệu, điểm nổi trội phục vụ content creator..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-50/80 border border-slate-200 rounded-xl p-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION F: GHI CHÚ CHO TEAM BOOKING */}
          {/* ========================================================= */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                  F
                </span>
                <span>Ghi chú cho team booking (Nội bộ)</span>
              </div>
              <span className="text-[11px] text-rose-600 font-medium">Phục vụ viết tin nhắn mời hợp tác</span>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/40 border border-rose-100 space-y-2">
              <div className="flex items-center gap-2 text-rose-900 font-semibold">
                <Sparkles className="w-4 h-4 text-rose-500" />
                <span>Insight, Hook & USP nổi bật</span>
              </div>
              <textarea
                rows={3}
                placeholder="Ví dụ: USP chính chống nước IPX5. Khi outreach cho creator du lịch hãy gợi ý quay cảnh đi mưa hoặc test đệm lưng không mỏi vai..."
                value={bookingNote}
                onChange={(e) => setBookingNote(e.target.value)}
                className="w-full bg-white border border-rose-200/80 rounded-xl p-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 leading-relaxed"
              />
              <p className="text-[11px] text-slate-500">
                Ghi chú này sẽ hiển thị khi team booking soạn tin nhắn mời creator qua Zalo / TikTok / Instagram.
              </p>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* MODAL FOOTER (Sticky Bottom) */}
        {/* ========================================================= */}
        <div className="px-6 py-4 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
            <span>
              Hạn ngạch: <strong className="text-slate-700">{bookingTarget || 0} creators</strong>
            </span>
            <span>•</span>
            <span>
              TikTok Shop:{' '}
              <strong className="text-rose-600">
                {tiktokOrganicCommissionRate !== '' ? `${tiktokOrganicCommissionRate}% tự nhiên` : '—'}
              </strong>
              {' | '}
              <strong className="text-indigo-600">
                {tiktokAdsCommissionRate !== '' ? `${tiktokAdsCommissionRate}% ads` : '—'}
              </strong>
            </span>
            {shopeeCommissionRate !== '' && (
              <>
                <span>•</span>
                <span>Shopee: <strong className="text-orange-600">{shopeeCommissionRate}%</strong></span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
            >
              Hủy
            </button>

            <button
              type="button"
              onClick={() => handleSave(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-300 hover:border-slate-400 rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 text-slate-500" />
              <span>Lưu sản phẩm</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave(true)}
              className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Lưu & Dùng cho campaign</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* LIGHTBOX PREVIEW MODAL FOR ZOOMING IMAGES */}
      {/* ========================================================= */}
      {previewZoomImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewZoomImage(null)}
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            className="relative max-w-2xl max-h-[85vh] bg-white rounded-2xl p-2 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewZoomImage(null)}
              className="absolute top-4 right-4 z-10 p-1.5 rounded-full bg-black/60 hover:bg-black text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewZoomImage}
              alt="Phóng to ảnh sản phẩm"
              className="max-h-[80vh] w-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
