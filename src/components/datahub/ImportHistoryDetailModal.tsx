import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, FileSpreadsheet, Download, AlertCircle, CheckCircle2, Clock, User, Layers } from 'lucide-react';
import * as XLSX from 'xlsx';
import { ImportSession } from '../../types';

interface ImportHistoryDetailModalProps {
  session: ImportSession | null;
  onClose: () => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const ImportHistoryDetailModal: React.FC<ImportHistoryDetailModalProps> = ({
  session,
  onClose,
  onShowToast
}) => {
  // Lock body scroll while modal is active
  useEffect(() => {
    if (!session) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [session]);

  // Close on Escape key press
  useEffect(() => {
    if (!session) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [session, onClose]);

  if (!session) return null;
  if (typeof document === 'undefined') return null;

  const handleDownloadErrors = () => {
    if (!session.errorDetails || session.errorDetails.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(session.errorDetails);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error_report_${session.id}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Đã tải báo cáo lỗi', 'File CSV ghi nhận lỗi dòng đã được tải.', 'info');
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
        className="relative z-[110] bg-white rounded-3xl shadow-2xl border border-rose-100/80 w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Chi tiết Phiên Import: {session.fileName}
              </h3>
              <p className="text-[11px] text-slate-500">
                Sheet: {session.sheetName} • {session.importedAt}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Tổng dòng</span>
              <div className="text-lg font-extrabold text-slate-800 mt-0.5">{session.totalRows}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <span className="text-[10px] text-emerald-700 font-bold uppercase">Tạo mới</span>
              <div className="text-lg font-extrabold text-emerald-800 mt-0.5">+{session.createdRows}</div>
            </div>
            <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-center">
              <span className="text-[10px] text-purple-700 font-bold uppercase">Cập nhật</span>
              <div className="text-lg font-extrabold text-purple-800 mt-0.5">{session.updatedRows}</div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center">
              <span className="text-[10px] text-rose-700 font-bold uppercase">Lỗi / Bỏ qua</span>
              <div className="text-lg font-extrabold text-rose-800 mt-0.5">{session.errorRows + session.skippedRows}</div>
            </div>
          </div>

          {/* Metadata info */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5 text-slate-600">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Người thực hiện:
              </span>
              <strong className="text-slate-800">{session.importedBy}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Thời gian:
              </span>
              <strong className="text-slate-800">{session.importedAt}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                Nguồn:
              </span>
              <strong className="text-slate-800 uppercase">{session.sourceType}</strong>
            </div>
          </div>

          {/* Error Details */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-500" />
                Chi tiết các dòng cảnh báo / lỗi ({session.errorDetails?.length || 0})
              </h4>
              {session.errorDetails && session.errorDetails.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadErrors}
                  className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Tải CSV Lỗi
                </button>
              )}
            </div>

            {session.errorDetails && session.errorDetails.length > 0 ? (
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[11px] sticky top-0">
                    <tr>
                      <th className="p-2 w-16 text-center">Dòng</th>
                      <th className="p-2 w-28">Trường</th>
                      <th className="p-2">Giá trị</th>
                      <th className="p-2">Lý do</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {session.errorDetails.map((err, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="p-2 text-center font-mono text-[11px] text-slate-400">
                          {err.row}
                        </td>
                        <td className="p-2 font-mono text-[11px] text-slate-700">
                          {err.field}
                        </td>
                        <td className="p-2 text-slate-600 italic">
                          "{err.value}"
                        </td>
                        <td className="p-2 text-rose-700 font-medium">
                          {err.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 text-xs text-emerald-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Không ghi nhận lỗi nào trong phiên import này! Dữ liệu đạt chuẩn 100%.</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
