import React from 'react';
import { AlertTriangle, Check, ArrowRightLeft, Database, FileSpreadsheet, X } from 'lucide-react';
import { BookingRecord, BookingConflictField } from '../../types';

interface ConflictResolutionModalProps {
  isOpen: boolean;
  booking: BookingRecord | null;
  conflict: BookingConflictField | null;
  onClose: () => void;
  onResolve: (resolution: 'keep_app' | 'use_sheet') => void;
}

export const ConflictResolutionModal: React.FC<ConflictResolutionModalProps> = ({
  isOpen,
  booking,
  conflict,
  onClose,
  onResolve
}) => {
  if (!isOpen || !booking || !conflict) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-rose-200 overflow-hidden transform transition-all scale-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 p-5 text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-inner">
              <AlertTriangle className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                Phát hiện xung đột dữ liệu
              </h3>
              <p className="text-xs text-rose-100 mt-0.5">
                Bản ghi <strong className="text-white font-mono">{booking.bookingRecordId}</strong> ({booking.creatorName || booking.creatorId}) có sự khác biệt giữa Web và Google Sheet
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          <div className="text-xs text-slate-600 leading-relaxed bg-amber-50/70 p-3.5 rounded-xl border border-amber-200/80">
            Trường <strong className="text-amber-900 font-semibold">{conflict.label}</strong> đã được cập nhật độc lập trên cả hệ thống Web và Google Sheet nội bộ. Vui lòng chọn phiên bản dữ liệu cần sử dụng:
          </div>

          {/* Comparison Cards */}
          <div className="grid grid-cols-2 gap-3.5">
            {/* App Card */}
            <div className="p-4 rounded-xl border-2 border-rose-200 bg-rose-50/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 uppercase tracking-wider mb-2">
                  <Database className="w-3.5 h-3.5 text-rose-600" />
                  Dữ liệu Web
                </div>
                <div className="text-[11px] text-slate-500 mb-1">{conflict.label}:</div>
                <div className="text-base font-bold text-slate-900 font-mono break-all bg-white px-2.5 py-2 rounded-lg border border-rose-100 shadow-2xs">
                  {String(conflict.appValue || '—')}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-rose-100 text-[10px] text-slate-400">
                Sửa gần nhất: {booking.lastUpdatedBy || 'Xuân Huyền'}
              </div>
            </div>

            {/* Google Sheet Card */}
            <div className="p-4 rounded-xl border-2 border-emerald-200 bg-emerald-50/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Google Sheet
                </div>
                <div className="text-[11px] text-slate-500 mb-1">{conflict.label}:</div>
                <div className="text-base font-bold text-slate-900 font-mono break-all bg-white px-2.5 py-2 rounded-lg border border-emerald-100 shadow-2xs">
                  {String(conflict.sheetValue || '—')}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-emerald-100 text-[10px] text-slate-400">
                Cập nhật từ Google Sheet
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions (Requirement 9: [ Dùng dữ liệu Web ] [ Dùng dữ liệu Sheet ]) */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-end gap-2.5">
          <button
            onClick={() => onResolve('keep_app')}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl transition-all shadow-2xs hover:shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4 text-rose-600" />
            <span>[ Dùng dữ liệu Web ]</span>
          </button>
          <button
            onClick={() => onResolve('use_sheet')}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl transition-all shadow-xs shadow-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>[ Dùng dữ liệu Sheet ]</span>
          </button>
        </div>
      </div>
    </div>
  );
};
