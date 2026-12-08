import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X, RefreshCw } from 'lucide-react';

interface ClearTestDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmClear: (clearHistory: boolean) => Promise<void>;
}

export const ClearTestDataModal: React.FC<ClearTestDataModalProps> = ({
  isOpen,
  onClose,
  onConfirmClear
}) => {
  const [includeHistory, setIncludeHistory] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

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

  const handleConfirm = async () => {
    setIsClearing(true);
    try {
      await onConfirmClear(includeHistory);
      setIsClearing(false);
      onClose();
    } catch (e) {
      setIsClearing(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white rounded-3xl shadow-2xl border border-rose-100 w-full max-w-md overflow-hidden max-h-[85vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 border border-rose-100 flex items-center justify-center mx-auto">
            <Trash2 className="w-7 h-7" />
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-800">
              Xóa dữ liệu import thử nghiệm?
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Hành động này sẽ xóa các Creator được import vào IndexedDB của trình duyệt và khôi phục lại danh sách Creator mẫu ban đầu.
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-left">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeHistory}
                onChange={(e) => setIncludeHistory(e.target.checked)}
                className="rounded text-rose-500 focus:ring-rose-400"
              />
              <span>Xóa luôn toàn bộ lịch sử các phiên import (Reset trắng log)</span>
            </label>
          </div>

          <div className="pt-2 flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={isClearing}
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs transition-colors"
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              disabled={isClearing}
              onClick={handleConfirm}
              className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all"
            >
              {isClearing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Đang dọn dẹp...
                </>
              ) : (
                'Xác nhận dọn dẹp'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
