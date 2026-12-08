import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Building2, Sparkles } from 'lucide-react';
import { Company } from '../../types';

interface AddCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCompany: (company: Partial<Company>) => void;
}

export const AddCompanyModal: React.FC<AddCompanyModalProps> = ({
  isOpen,
  onClose,
  onAddCompany
}) => {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Fashion & Apparel');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');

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

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // Generate short 2-letter logo
    const initials = name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'CP';

    const newId = name.toLowerCase().replace(/[^a-z0-9]/g, '-');

    onAddCompany({
      id: newId,
      name,
      industry,
      tagline: tagline || `Thương hiệu hàng đầu trong lĩnh vực ${industry}`,
      description: description || `Doanh nghiệp chuyên kinh doanh các sản phẩm ${industry}.`,
      logo: initials,
      activeCampaignsCount: 0,
      creatorsCount: 0,
      membersCount: 1,
      currency: 'VND',
      aiBrandKnowledge: {
        brandVoice: 'Chuyên nghiệp, hiện đại, uy tín',
        targetAudience: 'Khách hàng quan tâm đến chất lượng',
        coreValues: ['Uy tín', 'Chất lượng', 'Sáng tạo'],
        sampleBudgetMonthly: '₫50,000,000',
        preferredPlatforms: ['TikTok', 'Instagram']
      }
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
        className="relative z-[110] bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Thêm Doanh Nghiệp Mới</h3>
              <p className="text-[11px] text-slate-400">Kiến trúc Multi-tenant Workspace</p>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Tên công ty / thương hiệu <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="VD: Fashion Nova VN, Tech Gadgets..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Ngành hàng / Lĩnh vực</label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
            >
              <option value="Fashion & Apparel">Fashion & Apparel</option>
              <option value="Beauty & Personal Care">Beauty & Personal Care</option>
              <option value="Travel & Outdoor">Travel & Outdoor</option>
              <option value="Home & Living">Home & Living</option>
              <option value="Electronics & Tech">Electronics & Tech</option>
              <option value="Food & Beverage">Food & Beverage</option>
              <option value="Health & Fitness">Health & Fitness</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Khẩu hiệu / Định vị ngắn</label>
            <input
              type="text"
              placeholder="VD: Thời trang tối giản cho giới trẻ thành thị"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Mô tả doanh nghiệp</label>
            <textarea
              rows={3}
              placeholder="Mô tả sản phẩm, giá trị cốt lõi để AI định vị phong cách KOC phù hợp..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-xs"
            >
              Tạo Workspace
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
