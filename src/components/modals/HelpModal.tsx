import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, HelpCircle, CheckCircle2, Sparkles, Building2 } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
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
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Hướng dẫn nhanh hệ thống</h3>
              <p className="text-[11px] text-slate-400">CreatorFlow</p>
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

        <div className="p-6 space-y-3.5 text-xs text-slate-600 overflow-y-auto">
          <div className="flex items-start gap-3">
            <div className="p-1.5 rounded bg-indigo-50 text-indigo-600 shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-800">Kiến trúc Đa Doanh Nghiệp (Multi-tenant)</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Nhấn vào Workspace Switcher ở góc trái thanh Topbar để chuyển đổi giữa <strong>SAKOS</strong>, <strong>Beauty House</strong> hoặc <strong>Home Living VN</strong>. Dữ liệu sẽ tự động lọc tương ứng!
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-1.5 rounded bg-purple-50 text-purple-600 shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-800">AI Creator Analysis & Outreach</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Xem chi tiết bất kỳ Creator nào để trải nghiệm bảng phân tích độ phù hợp thương hiệu & bộ sinh tin nhắn cá nhân hóa qua Zalo/TikTok/Email.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-1.5 rounded bg-emerald-50 text-emerald-600 shrink-0 mt-0.5">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-800">Kanban Pipeline & Outreach Hub</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Theo dõi tiến độ từ lúc Mới phát hiện KOC, Gửi Sample đến khi Đăng bài thành công với chức năng chuyển trạng thái tương tác mượt mà.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
