import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Megaphone, Package, ExternalLink, ShieldCheck, Target, Users } from 'lucide-react';
import { Company, Product, Campaign, ProductCampaignInfo } from '../../types';

interface CreateCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCompany: Company;
  products: Product[];
  onCreateCampaign: (campaignData: Partial<Campaign>) => void;
}

export const CreateCampaignModal: React.FC<CreateCampaignModalProps> = ({
  isOpen,
  onClose,
  activeCompany,
  products,
  onCreateCampaign
}) => {
  const [name, setName] = useState('');
  const [productCategory, setProductCategory] = useState(activeCompany.industry);
  const [targetCreators, setTargetCreators] = useState(50);
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('01/06/2026');
  const [endDate, setEndDate] = useState('31/08/2026');
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');

  // Product Campaign Info fields
  const firstProduct = products[0];
  const [productName, setProductName] = useState(firstProduct?.name || '');
  const [productUrl, setProductUrl] = useState('');
  const [productImage, setProductImage] = useState(firstProduct?.image || '');
  const [productCategoryInput, setProductCategoryInput] = useState(firstProduct?.category || activeCompany.industry);
  const [productShortDesc, setProductShortDesc] = useState(firstProduct?.description || '');
  const [productUsp, setProductUsp] = useState(firstProduct?.usp || '');
  const [targetCustomer, setTargetCustomer] = useState(firstProduct?.targetCustomer || '');
  const [collaborationPolicy, setCollaborationPolicy] = useState(firstProduct?.samplePolicy || '');

  // Lock body scroll while modal is active
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSelectProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    const found = products.find((p) => p.id === prodId);
    if (found) {
      setProductName(found.name);
      setProductImage(found.image);
      setProductCategoryInput(found.category);
      setProductShortDesc(found.description);
      setProductUsp(found.usp);
      setTargetCustomer(found.targetCustomer);
      setCollaborationPolicy(found.samplePolicy);
    }
  };

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const productInfo: ProductCampaignInfo = {
      productName: productName || name,
      productUrl,
      productImage: productImage || 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=80',
      category: productCategoryInput || productCategory,
      shortDescription: productShortDesc || description,
      usp: productUsp,
      targetCustomer,
      bookingTarget: Number(targetCreators),
      collaborationPolicy
    };

    onCreateCampaign({
      name,
      companyId: activeCompany.id,
      productCategory,
      targetCreators: Number(targetCreators),
      description,
      startDate,
      endDate,
      status: 'active',
      contactedCount: 0,
      replyRate: 0,
      acceptedRate: 0,
      sampleSentCount: 0,
      postedCount: 0,
      gmvGenerated: 0,
      gmvDisplay: '₫0',
      productsAssigned: selectedProductId ? [selectedProductId] : [],
      productInfo
    });

    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Tạo Chiến Dịch Booking Mới</h3>
              <p className="text-[11px] text-slate-400">Không gian: {activeCompany.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs overflow-y-auto">
          {/* Campaign Basic Info */}
          <div className="space-y-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tên chiến dịch <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Summer Travel 2026, Q3 Influencer Launch..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nhóm ngành sản phẩm</label>
                <input
                  type="text"
                  value={productCategory}
                  onChange={(e) => setProductCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Mục tiêu số creator cần booking <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="5000"
                  placeholder="50"
                  value={targetCreators}
                  onChange={(e) => setTargetCreators(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Ngày bắt đầu</label>
                <input
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Ngày kết thúc</label>
                <input
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Mô tả & Định hướng chiến dịch</label>
              <textarea
                rows={2}
                placeholder="Mô tả mục tiêu, thông điệp truyền thông chính..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800"
              />
            </div>
          </div>

          {/* SECTION: THÔNG TIN SẢN PHẨM */}
          <div className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 space-y-3.5">
            <div className="flex items-center justify-between border-b border-rose-100/80 pb-2">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-rose-600" />
                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  THÔNG TIN SẢN PHẨM
                </h4>
              </div>
              {products.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500">Nạp nhanh từ SP có sẵn:</span>
                  <select
                    value={selectedProductId}
                    onChange={(e) => handleSelectProduct(e.target.value)}
                    className="bg-white border border-rose-200 rounded px-2 py-1 text-slate-800 font-medium"
                  >
                    <option value="">-- Chọn sản phẩm --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tên sản phẩm <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: STARGO GARDIS - Balo Du Lịch Pro Ultra 35L"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <input
                  type="text"
                  placeholder="VD: Balo & Túi Du Lịch"
                  value={productCategoryInput}
                  onChange={(e) => setProductCategoryInput(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Product URL</label>
                <input
                  type="text"
                  placeholder="https://brand.vn/product/..."
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Product Image URL</label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={productImage}
                  onChange={(e) => setProductImage(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mô tả ngắn</label>
              <textarea
                rows={2}
                placeholder="Mô tả công năng và tính ứng dụng của sản phẩm..."
                value={productShortDesc}
                onChange={(e) => setProductShortDesc(e.target.value)}
                className="w-full bg-white border border-rose-200 rounded-lg p-2.5 text-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>USP / Điểm nổi bật</span>
              </label>
              <input
                type="text"
                placeholder="VD: Chống nước IPX5, bảo hành 5 năm, quai đeo công thái học..."
                value={productUsp}
                onChange={(e) => setProductUsp(e.target.value)}
                className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-purple-500" />
                  <span>Đối tượng khách hàng</span>
                </label>
                <input
                  type="text"
                  placeholder="VD: Dân phượt 3-5 ngày, trekking, nomad digital..."
                  value={targetCustomer}
                  onChange={(e) => setTargetCustomer(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-rose-500" />
                  <span>Booking Target</span>
                </label>
                <input
                  type="number"
                  placeholder="50"
                  value={targetCreators}
                  onChange={(e) => setTargetCreators(Number(e.target.value))}
                  className="w-full bg-white border border-rose-200 rounded-lg px-3 py-1.5 text-slate-800 font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Chính sách hợp tác (Tùy chọn / Optional)</span>
              </label>
              <textarea
                rows={2}
                placeholder="VD: Tặng 01 sản phẩm mẫu trải nghiệm + hoa hồng affiliate, không ép KPI doanh số..."
                value={collaborationPolicy}
                onChange={(e) => setCollaborationPolicy(e.target.value)}
                className="w-full bg-white border border-rose-200 rounded-lg p-2.5 text-slate-800"
              />
            </div>
          </div>

          {/* AI Notice */}
          <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl flex items-start gap-2.5 text-[11px] text-purple-800">
            <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <span>
              Hệ thống AI sẽ tự động phân tích tệp KOC trong kho dữ liệu và sử dụng thông tin sản phẩm trên để cá nhân hóa kịch bản mời booking.
            </span>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl transition-all shadow-xs shadow-rose-200/50"
            >
              Tạo chiến dịch
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
