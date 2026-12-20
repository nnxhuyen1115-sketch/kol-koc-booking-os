import React, { useState } from 'react';
import {
  Package,
  ExternalLink,
  Target,
  Sparkles,
  ShieldCheck,
  Edit2,
  Check,
  Users,
  Layers,
  DollarSign,
  Coins,
  Receipt,
  FileText,
  Image as ImageIcon
} from 'lucide-react';
import { ProductCampaignInfo, Product, Company, CompensationType } from '../../types';

interface ProductCampaignSectionProps {
  initialInfo?: ProductCampaignInfo;
  companyProducts?: Product[];
  company?: Company;
  onSave?: (updated: ProductCampaignInfo) => void;
  readOnly?: boolean;
}

export const ProductCampaignSection: React.FC<ProductCampaignSectionProps> = ({
  initialInfo,
  companyProducts = [],
  company,
  onSave,
  readOnly = false
}) => {
  const defaultInfo: ProductCampaignInfo = initialInfo || {
    productName: companyProducts[0]?.name || 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    productUrl: 'https://travelgear.vn/products/stargo-gardis-35l',
    productImage:
      companyProducts[0]?.image ||
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=80',
    productPrice: companyProducts[0]?.price ? `${companyProducts[0].price.toLocaleString('vi-VN')} VND` : '890.000 VND',
    category: companyProducts[0]?.category || 'Balo & Túi Du Lịch',
    shortDescription:
      companyProducts[0]?.description ||
      'Balo chuyên dụng dung tích 35L có ngăn laptop chống sốc riêng, đệm lưng công thái học thoáng khí, chống nước chuẩn IPX5.',
    usp:
      companyProducts[0]?.usp ||
      'Chống thấm nước vượt trội, ngăn mở 180 độ dạng vali, đệm lưng chống mỏi đường dài',
    targetCustomer:
      companyProducts[0]?.targetCustomer ||
      'Traveler thích đi phượt 3-5 ngày, dân trekking, nomad digital',
    bookingTarget: companyProducts[0]?.bookingTarget || 50,
    collaborationPolicy:
      companyProducts[0]?.samplePolicy ||
      'Gửi tặng miễn phí 01 sản phẩm trải nghiệm + hoa hồng affiliate hấp dẫn theo từng video review chất lượng.',
    compensationType: 'Affiliate Commission',
    commissionRate: companyProducts[0]?.commissionRate ? `${companyProducts[0].commissionRate}%` : '12%',
    tiktokOrganicCommissionRate: companyProducts[0]?.tiktokOrganicCommissionRate,
    tiktokAdsCommissionRate: companyProducts[0]?.tiktokAdsCommissionRate,
    shopeeCommissionRate: companyProducts[0]?.shopeeCommissionRate,
    otherPlatformCompensation: companyProducts[0]?.otherPlatformCompensation,
    includeCommissionInOutreach: companyProducts[0]?.includeCommissionInOutreach ?? true,
    bookingFee: '—',
    compensationNote: ''
  };

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<ProductCampaignInfo>(defaultInfo);

  const handleSelectPredefinedProduct = (productId: string) => {
    const found = companyProducts.find((p) => p.id === productId);
    if (!found) return;
    setFormData((prev) => ({
      ...prev,
      productName: found.name,
      productImage: found.image,
      productPrice: found.price ? `${found.price.toLocaleString('vi-VN')} VND` : prev.productPrice,
      category: found.category,
      shortDescription: found.description,
      usp: found.usp,
      targetCustomer: found.targetCustomer,
      bookingTarget: found.bookingTarget || 50,
      collaborationPolicy: found.samplePolicy,
      commissionRate: found.commissionRate ? `${found.commissionRate}%` : prev.commissionRate,
      tiktokOrganicCommissionRate: found.tiktokOrganicCommissionRate,
      tiktokAdsCommissionRate: found.tiktokAdsCommissionRate,
      shopeeCommissionRate: found.shopeeCommissionRate,
      otherPlatformCompensation: found.otherPlatformCompensation,
      includeCommissionInOutreach: found.includeCommissionInOutreach ?? true
    }));
  };

  const handleSave = () => {
    setIsEditing(false);
    if (onSave) {
      onSave(formData);
    }
  };

  const compensationOptions: CompensationType[] = [
    'Affiliate Commission',
    'Fixed Fee',
    'Freecast',
    'Hybrid',
    'Custom',
    'Chưa cấu hình'
  ];

  return (
    <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs transition-all">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/60 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
            <Package className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              THÔNG TIN SẢN PHẨM & HOA HỒNG
              {company && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 normal-case">
                  {company.name}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Cơ sở dữ liệu sản phẩm và chính sách đãi ngộ để AI cá nhân hóa kịch bản mời booking chuẩn xác
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2">
            {isEditing ? (
              <button
                type="button"
                onClick={handleSave}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-semibold text-xs hover:bg-rose-700 transition-all shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Lưu thông tin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 font-semibold text-xs hover:bg-rose-100 border border-rose-200/80 transition-all"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Chỉnh sửa</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Select Predefined Product Dropdown (if in edit mode and has options) */}
      {isEditing && companyProducts.length > 0 && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50/30 border border-rose-100/80 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-rose-500" />
            Nạp nhanh từ danh mục sản phẩm:
          </span>
          <select
            onChange={(e) => handleSelectPredefinedProduct(e.target.value)}
            className="text-xs bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
          >
            <option value="">-- Chọn sản phẩm có sẵn trong {company?.name || 'Workspace'} --</option>
            {companyProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Content Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Left: Product Image & Link Preview (4 cols) */}
        <div className="md:col-span-4 flex flex-col items-center">
          <div className="w-full aspect-4/3 rounded-2xl overflow-hidden bg-slate-100 border border-rose-100 relative group">
            <img
              src={formData.productImage || undefined}
              alt={formData.productName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=80';
              }}
            />
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-semibold">
              {formData.category}
            </div>
            {formData.productPrice && (
              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-emerald-600/90 backdrop-blur-xs text-white text-[10px] font-bold font-mono">
                {formData.productPrice}
              </div>
            )}
          </div>

          {isEditing ? (
            <div className="w-full mt-3 space-y-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Product Image URL:
                </label>
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={formData.productImage || ''}
                    onChange={(e) => setFormData({ ...formData, productImage: e.target.value })}
                    className="w-full text-xs bg-transparent focus:outline-none"
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Product URL:
                </label>
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={formData.productUrl || ''}
                    onChange={(e) => setFormData({ ...formData, productUrl: e.target.value })}
                    className="w-full text-xs bg-transparent focus:outline-none"
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>
          ) : (
            formData.productUrl && (
              <a
                href={formData.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 font-semibold hover:underline"
              >
                <span>Xem trang sản phẩm chính thức</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )
          )}
        </div>

        {/* Right: Key Specs & Information (8 cols) */}
        <div className="md:col-span-8 space-y-3.5 text-xs">
          {/* Tên sản phẩm, Category & Giá niêm yết */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="font-semibold text-slate-700 text-[11px] block mb-1">
                Tên sản phẩm <span className="text-rose-500">*</span>
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.productName}
                  onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              ) : (
                <div className="font-bold text-slate-900 text-sm">{formData.productName}</div>
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="font-semibold text-slate-700 text-[11px] block mb-1">Category</label>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              ) : (
                <div className="text-slate-700 font-medium">{formData.category}</div>
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="font-semibold text-slate-700 text-[11px] block mb-1 flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-emerald-600" />
                <span>Giá sản phẩm</span>
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.productPrice || ''}
                  onChange={(e) => setFormData({ ...formData, productPrice: e.target.value })}
                  placeholder="890.000 VND"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-bold font-mono text-emerald-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              ) : (
                <div className="font-bold font-mono text-emerald-700">{formData.productPrice || '—'}</div>
              )}
            </div>
          </div>

          {/* COMPENSATION / COMMISSION SECTION (ĐÃI NGỘ & HOA HỒNG) */}
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-rose-50/50 via-pink-50/30 to-purple-50/40 border border-rose-200/80 space-y-3">
            <div className="flex items-center justify-between border-b border-rose-200/60 pb-2">
              <div className="flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-rose-600" />
                <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                  HOA HỒNG / COMPENSATION
                </span>
              </div>
              <span className="text-[10px] text-slate-400">
                Linh hoạt theo chính sách từng chiến dịch
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {/* Dropdown: Hình thức hợp tác */}
              <div className="sm:col-span-5">
                <label className="font-bold text-slate-700 text-[11px] block mb-1">
                  Hình thức hợp tác:
                </label>
                {isEditing ? (
                  <select
                    value={formData.compensationType || 'Affiliate Commission'}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        compensationType: e.target.value as CompensationType
                      })
                    }
                    className="w-full bg-white border border-rose-300 rounded-lg px-2.5 py-1.5 font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  >
                    {compensationOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-rose-700 border border-rose-200 shadow-2xs">
                    {formData.compensationType || 'Chưa cấu hình'}
                  </div>
                )}
              </div>

              {/* Conditional Display based on compensationType */}
              {formData.compensationType === 'Affiliate Commission' && (
                <div className="sm:col-span-7">
                  <label className="font-bold text-slate-700 text-[11px] block mb-1 flex items-center gap-1">
                    <Receipt className="w-3 h-3 text-rose-500" />
                    <span>Hoa hồng theo sàn (%)</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.commissionRate || ''}
                      onChange={(e) => setFormData({ ...formData, commissionRate: e.target.value })}
                      placeholder="12%"
                      className="w-full bg-white border border-rose-300 rounded-lg px-3 py-1.5 font-bold text-rose-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="font-bold text-rose-700 bg-white px-2.5 py-1 rounded-lg border border-rose-200 text-xs">
                        {formData.tiktokOrganicCommissionRate !== undefined
                          ? `TikTok: ${formData.tiktokOrganicCommissionRate}% tự nhiên`
                          : (formData.commissionRate || '—')}
                      </div>
                      {formData.tiktokAdsCommissionRate !== undefined && (
                        <div className="font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 text-xs">
                          TikTok: {formData.tiktokAdsCommissionRate}% ads
                        </div>
                      )}
                      {formData.shopeeCommissionRate !== undefined && (
                        <div className="font-bold text-orange-700 bg-white px-2.5 py-1 rounded-lg border border-orange-200 text-xs">
                          Shopee: {formData.shopeeCommissionRate}%
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {formData.compensationType === 'Fixed Fee' && (
                <div className="sm:col-span-7">
                  <label className="font-bold text-slate-700 text-[11px] block mb-1 flex items-center gap-1">
                    <DollarSign className="w-3 h-3 text-indigo-600" />
                    <span>Booking Fee</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.bookingFee || ''}
                      onChange={(e) => setFormData({ ...formData, bookingFee: e.target.value })}
                      placeholder="500.000 VND"
                      className="w-full bg-white border border-rose-300 rounded-lg px-3 py-1.5 font-bold font-mono text-indigo-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  ) : (
                    <div className="font-bold font-mono text-indigo-700 bg-white px-3 py-1 rounded-lg border border-rose-200 inline-block">
                      {formData.bookingFee || '—'}
                    </div>
                  )}
                </div>
              )}

              {formData.compensationType === 'Hybrid' && (
                <div className="sm:col-span-7 grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 text-[11px] block mb-1">
                      Booking Fee
                    </label>
                    {isEditing ? (
                      <input
                        type="text"
                        value={formData.bookingFee || ''}
                        onChange={(e) => setFormData({ ...formData, bookingFee: e.target.value })}
                        placeholder="500.000 VND"
                        className="w-full bg-white border border-rose-300 rounded-lg px-2.5 py-1.5 font-bold font-mono text-indigo-700 focus:outline-none text-xs"
                      />
                    ) : (
                      <div className="font-bold font-mono text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-rose-200 text-xs">
                        {formData.bookingFee || '—'}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 text-[11px] block mb-1">
                      Hoa hồng (%)
                    </label>
                    {isEditing ? (
                      <input
                        type="text"
                        value={formData.commissionRate || ''}
                        onChange={(e) => setFormData({ ...formData, commissionRate: e.target.value })}
                        placeholder="10%"
                        className="w-full bg-white border border-rose-300 rounded-lg px-2.5 py-1.5 font-bold text-rose-700 focus:outline-none text-xs"
                      />
                    ) : (
                      <div className="font-bold text-rose-700 bg-white px-2.5 py-1 rounded-lg border border-rose-200 text-xs">
                        {formData.commissionRate || '—'}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {formData.compensationType === 'Freecast' && (
                <div className="sm:col-span-7 flex items-center">
                  <span className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                    ✨ Freecast: Gửi tặng miễn phí sản phẩm trải nghiệm (không yêu cầu booking fee).
                  </span>
                </div>
              )}

              {formData.compensationType === 'Custom' && (
                <div className="sm:col-span-7">
                  <label className="font-bold text-slate-700 text-[11px] block mb-1 flex items-center gap-1">
                    <FileText className="w-3 h-3 text-purple-600" />
                    <span>Ghi chú thỏa thuận riêng</span>
                  </label>
                  {isEditing ? (
                    <textarea
                      rows={2}
                      value={formData.compensationNote || ''}
                      onChange={(e) => setFormData({ ...formData, compensationNote: e.target.value })}
                      placeholder="VD: Thỏa thuận theo traffic, tặng thêm combo quà độc quyền..."
                      className="w-full bg-white border border-rose-300 rounded-lg p-2 text-slate-800 focus:outline-none text-xs"
                    />
                  ) : (
                    <div className="text-slate-800 bg-white p-2 rounded-lg border border-rose-200 text-xs">
                      {formData.compensationNote || 'Chưa có ghi chú thỏa thuận.'}
                    </div>
                  )}
                </div>
              )}

              {formData.compensationType === 'Chưa cấu hình' && (
                <div className="sm:col-span-7 flex items-center">
                  <span className="text-[11px] text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg">
                    Chưa thiết lập đãi ngộ cố định. AI sẽ không tự tạo hoặc đoán số liệu hoa hồng.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Mô tả ngắn */}
          <div>
            <label className="font-semibold text-slate-700 text-[11px] block mb-1">Mô tả ngắn</label>
            {isEditing ? (
              <textarea
                rows={2}
                value={formData.shortDescription}
                onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            ) : (
              <p className="text-slate-600 leading-relaxed bg-rose-50/20 p-2.5 rounded-xl border border-rose-100/60">
                {formData.shortDescription}
              </p>
            )}
          </div>

          {/* USP / Điểm nổi bật */}
          <div>
            <label className="font-semibold text-slate-700 text-[11px] flex items-center gap-1 mb-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>USP / Điểm nổi bật (Dùng để đưa vào kịch bản AI)</span>
            </label>
            {isEditing ? (
              <input
                type="text"
                value={formData.usp}
                onChange={(e) => setFormData({ ...formData, usp: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
                placeholder="VD: Chống nước IPX5, bảo hành 5 năm, trọng lượng chỉ 800g..."
              />
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/60 text-amber-900 font-medium">
                {formData.usp}
              </div>
            )}
          </div>

          {/* Đối tượng khách hàng & Booking Target */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-700 text-[11px] flex items-center gap-1 mb-1">
                <Users className="w-3 h-3 text-purple-500" />
                <span>Đối tượng khách hàng</span>
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.targetCustomer}
                  onChange={(e) => setFormData({ ...formData, targetCustomer: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              ) : (
                <div className="p-2 rounded-lg bg-purple-50/40 border border-purple-100 text-purple-900 font-medium">
                  {formData.targetCustomer}
                </div>
              )}
            </div>

            <div>
              <label className="font-semibold text-slate-700 text-[11px] flex items-center gap-1 mb-1">
                <Target className="w-3 h-3 text-rose-500" />
                <span>Booking Target</span>
              </label>
              {isEditing ? (
                <input
                  type="number"
                  min="1"
                  value={formData.bookingTarget}
                  onChange={(e) =>
                    setFormData({ ...formData, bookingTarget: Number(e.target.value) })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              ) : (
                <div className="p-2 rounded-lg bg-rose-50/40 border border-rose-100 text-rose-900 font-bold">
                  {formData.bookingTarget} Creator
                </div>
              )}
            </div>
          </div>

          {/* Chính sách hợp tác (Optional) */}
          <div>
            <label className="font-semibold text-slate-700 text-[11px] flex items-center gap-1.5 mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Chính sách hợp tác bổ sung (Tùy chọn / Optional)</span>
            </label>
            {isEditing ? (
              <textarea
                rows={2}
                value={formData.collaborationPolicy || ''}
                onChange={(e) => setFormData({ ...formData, collaborationPolicy: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
                placeholder="VD: Tặng 01 sản phẩm + hoàn tiền sau khi đăng video..."
              />
            ) : (
              <div className="p-2.5 rounded-xl bg-emerald-50/30 border border-emerald-100 text-emerald-900">
                {formData.collaborationPolicy || 'Chưa thiết lập chính sách riêng.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
