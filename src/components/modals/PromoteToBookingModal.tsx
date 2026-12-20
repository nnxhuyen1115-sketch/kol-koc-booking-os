import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CheckCircle2,
  Building2,
  Layers,
  Package,
  User,
  DollarSign,
  Percent,
  Calendar,
  FileText,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { Creator, Company, Campaign, Product, CollaborationRecord } from '../../types';
import { currentUser } from '../../data/currentUser';

export interface PromoteToBookingData {
  creatorId: string;
  companyId: string;
  companyName: string;
  campaignId: string;
  campaignName: string;
  productId: string;
  productName: string;
  productVariant: string;
  owner: string; // PIC
  quote: string; // Báo giá
  commissionRate: string; // Hoa hồng
  bookingQuantity: number;
  notes: string;
}

interface PromoteToBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  creator: Creator | null;
  companies: Company[];
  campaigns: Campaign[];
  products: Product[];
  onConfirmBooking: (data: PromoteToBookingData) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const PromoteToBookingModal: React.FC<PromoteToBookingModalProps> = ({
  isOpen,
  onClose,
  creator,
  companies,
  campaigns,
  products,
  onConfirmBooking,
  onShowToast
}) => {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [productVariant, setProductVariant] = useState<string>('Xanh Navy / Size 24');
  const [owner, setOwner] = useState<string>(currentUser.name);
  const [quote, setQuote] = useState<string>('1.500.000 ₫');
  const [commissionRate, setCommissionRate] = useState<string>('12%');
  const [bookingQuantity, setBookingQuantity] = useState<number>(1);
  const [notes, setNotes] = useState<string>('KOC đã đồng ý hợp tác sau khi xem brief. Chờ fulfillment gửi sản phẩm mẫu.');

  useEffect(() => {
    if (isOpen && creator) {
      const defaultComp = companies.find((c) => c.id === creator.companyId) || companies[0];
      if (defaultComp) {
        setSelectedCompanyId(defaultComp.id);
      }
      const relevantCamps = campaigns.filter((c) => !defaultComp || c.companyId === defaultComp.id);
      if (relevantCamps.length > 0) {
        setSelectedCampaignId(relevantCamps[0].id);
      }
      const relevantProds = products.filter((p) => !defaultComp || p.companyId === defaultComp.id);
      if (relevantProds.length > 0) {
        setSelectedProductId(relevantProds[0].id);
      }
      setOwner(currentUser.name);
    }
  }, [isOpen, creator, companies, campaigns, products]);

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

  if (!isOpen || !creator) return null;

  const currentCompany = companies.find((c) => c.id === selectedCompanyId) || companies[0];
  const companyCampaigns = campaigns.filter((c) => c.companyId === selectedCompanyId);
  const companyProducts = products.filter((p) => p.companyId === selectedCompanyId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCampaign = campaigns.find((c) => c.id === selectedCampaignId) || companyCampaigns[0];
    const chosenProduct = products.find((p) => p.id === selectedProductId) || companyProducts[0];

    if (!chosenCampaign) {
      onShowToast('Thiếu thông tin', 'Vui lòng chọn Chiến dịch hợp tác.', 'error');
      return;
    }
    if (!chosenProduct) {
      onShowToast('Thiếu thông tin', 'Vui lòng chọn Sản phẩm gửi mẫu.', 'error');
      return;
    }

    onConfirmBooking({
      creatorId: creator.id,
      companyId: currentCompany.id,
      companyName: currentCompany.name,
      campaignId: chosenCampaign.id,
      campaignName: chosenCampaign.name,
      productId: chosenProduct.id,
      productName: chosenProduct.name,
      productVariant,
      owner,
      quote,
      commissionRate,
      bookingQuantity,
      notes
    });

    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-rose-100/80 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-rose-100/70 bg-gradient-to-r from-rose-50/70 via-pink-50/40 to-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Chuyển sang Booking Operations
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Creator Accepted
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Tạo hợp tác mới cho <strong>{creator.fullName}</strong> (@{creator.username.replace('@', '')})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* Creator Summary Pill */}
          <div className="p-3 rounded-2xl bg-rose-50/40 border border-rose-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src={creator.avatar || undefined}
                alt={creator.fullName}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-rose-200"
              />
              <div>
                <div className="font-bold text-slate-800 text-sm">{creator.fullName}</div>
                <div className="text-[11px] text-slate-500 font-mono">@{creator.username.replace('@', '')}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">GMV Kỳ trước</div>
              <div className="text-xs font-extrabold text-emerald-700">{creator.metrics.gmv30DDisplay}</div>
            </div>
          </div>

          {/* Row 1: Company & Campaign */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Workspace / Doanh nghiệp <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={selectedCompanyId}
                  onChange={(e) => {
                    setSelectedCompanyId(e.target.value);
                    const newCamps = campaigns.filter((c) => c.companyId === e.target.value);
                    if (newCamps.length > 0) setSelectedCampaignId(newCamps[0].id);
                    const newProds = products.filter((p) => p.companyId === e.target.value);
                    if (newProds.length > 0) setSelectedProductId(newProds[0].id);
                  }}
                  className="w-full py-2 pl-8 pr-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Chiến dịch hợp tác <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="w-full py-2 pl-8 pr-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                >
                  {companyCampaigns.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.name}
                    </option>
                  ))}
                </select>
                <Layers className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>

          {/* Row 2: Product & Variant */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Mẫu sản phẩm gửi KOC <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full py-2 pl-8 pr-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                >
                  {companyProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <Package className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Phân loại / Màu sắc / Size
              </label>
              <input
                type="text"
                value={productVariant}
                onChange={(e) => setProductVariant(e.target.value)}
                placeholder="VD: Xanh Navy / Size 24"
                className="w-full py-2 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
              />
            </div>
          </div>

          {/* Row 3: PIC (Owner) & Số lượng booking */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                PIC phụ trách (Owner) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  placeholder="Họ tên nhân viên booking"
                  className="w-full py-2 pl-8 pr-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                />
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Số lượng chốt Booking
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={bookingQuantity}
                onChange={(e) => setBookingQuantity(parseInt(e.target.value, 10) || 1)}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
              />
            </div>
          </div>

          {/* Row 4: Quote (Báo giá) & Commission */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Báo giá (Cast)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  placeholder="VD: 1.500.000 ₫ hoặc Freecast"
                  className="w-full py-2 pl-8 pr-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                />
                <DollarSign className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Tỷ lệ hoa hồng (Commission)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  placeholder="VD: 12%"
                  className="w-full py-2 pl-8 pr-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                />
                <Percent className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Ghi chú hợp tác / Lưu ý fulfillment
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Yêu cầu riêng về đóng gói, thời gian lên video, cam kết..."
              className="w-full py-2 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-400 bg-white"
            />
          </div>

          {/* Single Profile Principle Guarantee */}
          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-[11px] text-amber-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Nguyên tắc Một Profile Duy Nhất:</span> Thao tác này sẽ ghi nhận một đợt hợp tác mới vào mục <strong>Collaboration History</strong> của creator và chuyển trạng thái sang Booking, không làm trùng lặp hồ sơ KOC.
            </div>
          </div>

          {/* Footer buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white font-bold shadow-md shadow-rose-200 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Xác nhận & Tạo Booking</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
