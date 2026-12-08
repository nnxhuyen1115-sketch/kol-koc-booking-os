import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Video,
  Calendar,
  Sparkles,
  Link as LinkIcon,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Radio
} from 'lucide-react';
import { Creator, Campaign } from '../../types';
import { formatDateToInput, formatDateToDisplay, parseDate } from '../../utils/airScheduleUtils';

interface UpdateAirContentModalProps {
  isOpen: boolean;
  onClose: () => void;
  creator?: Creator | null;
  creators?: Creator[];
  campaign?: Campaign | null;
  onSave: (data: {
    creatorId: string;
    publishedContentUrl: string;
    actualPostDate: string; // DD/MM/YYYY
    platform: 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';
    codeAds?: string;
    notes?: string;
  }) => void;
}

export const UpdateAirContentModal: React.FC<UpdateAirContentModalProps> = ({
  isOpen,
  onClose,
  creator: initialCreator,
  creators = [],
  campaign,
  onSave
}) => {
  const [selectedCreatorId, setSelectedCreatorId] = useState<string>(initialCreator?.id || '');
  const activeCreator = initialCreator || creators.find((c) => c.id === selectedCreatorId) || creators[0] || null;

  // Form states
  const [publishedUrl, setPublishedUrl] = useState('');
  const [actualDateInput, setActualDateInput] = useState('2026-09-23'); // Default to current time 23/09/2026
  const [platform, setPlatform] = useState<'TikTok' | 'Instagram' | 'YouTube' | 'Facebook'>('TikTok');
  const [codeAds, setCodeAds] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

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

  // Synchronize when active creator or isOpen changes
  useEffect(() => {
    if (activeCreator) {
      setSelectedCreatorId(activeCreator.id);
      setPublishedUrl(
        activeCreator.publishedContentUrl ||
        activeCreator.collaborationLink ||
        activeCreator.contentTracking?.publishedVideoUrl ||
        activeCreator.contentTracking?.liveVideoUrl ||
        ''
      );
      const existingDate = activeCreator.actualPostDate || activeCreator.contentTracking?.actualAirDate;
      if (existingDate) {
        setActualDateInput(formatDateToInput(existingDate));
      } else {
        setActualDateInput('2026-09-23');
      }
      setPlatform(
        activeCreator.postPlatform ||
        (activeCreator.platforms?.[0] as any) ||
        'TikTok'
      );
      setCodeAds(activeCreator.codeAds || activeCreator.contentTracking?.adsCode || '');
      setNotes(activeCreator.postNotes || activeCreator.contentTracking?.notes || '');
      setErrorMsg('');
    }
  }, [activeCreator, isOpen]);

  if (!isOpen) return null;

  const plannedDateStr =
    activeCreator?.plannedPostDate ||
    activeCreator?.contentTracking?.expectedAirDate ||
    activeCreator?.contentTracking?.scheduledAirDate;

  // Check deadline relative to today (23/09/2026)
  let deadlineInfo: { text: string; isLate: boolean } | null = null;
  if (plannedDateStr) {
    const plannedDate = parseDate(plannedDateStr);
    const today = new Date(2026, 8, 23);
    if (plannedDate) {
      const diffTime = today.getTime() - plannedDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays > 0) {
        deadlineInfo = {
          text: `Đã quá hạn ${diffDays} ngày (dự kiến ${plannedDateStr})`,
          isLate: true
        };
      } else if (diffDays === 0) {
        deadlineInfo = {
          text: `Đến hạn hôm nay (${plannedDateStr})`,
          isLate: false
        };
      } else {
        deadlineInfo = {
          text: `Còn ${Math.abs(diffDays)} ngày (dự kiến ${plannedDateStr})`,
          isLate: false
        };
      }
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCreator) {
      setErrorMsg('Vui lòng chọn KOC cần cập nhật.');
      return;
    }

    if (!publishedUrl.trim()) {
      setErrorMsg('Vui lòng nhập đường link bài đã Air.');
      return;
    }

    if (!actualDateInput) {
      setErrorMsg('Vui lòng chọn Ngày Air thực tế.');
      return;
    }

    const formattedActualDate = formatDateToDisplay(actualDateInput);

    onSave({
      creatorId: activeCreator.id,
      publishedContentUrl: publishedUrl.trim(),
      actualPostDate: formattedActualDate,
      platform,
      codeAds: codeAds.trim() || undefined,
      notes: notes.trim() || undefined
    });

    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-rose-100 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-rose-100/80 bg-gradient-to-r from-rose-50/50 via-pink-50/30 to-purple-50/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-xs">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Cập nhật bài đã Air
              </h3>
              <p className="text-xs text-slate-500">
                Ghi nhận link bài đăng & ngày Air thực tế để tính vào biểu đồ tuần
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Creator Selector (if opened without specific creator) */}
          {!initialCreator && creators.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Chọn KOC cần cập nhật:
              </label>
              <select
                value={selectedCreatorId}
                onChange={(e) => setSelectedCreatorId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              >
                {creators.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} (@{c.username}) — {c.niche}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Selected Creator Context Card */}
          {activeCreator && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={activeCreator.avatar}
                  alt={activeCreator.fullName}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-rose-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-xs truncate">
                    {activeCreator.fullName}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono truncate">
                    @{activeCreator.username}
                  </div>
                </div>
              </div>

              {deadlineInfo && (
                <div
                  className={`text-right shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-semibold border ${
                    deadlineInfo.isLate
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}
                >
                  <span className="block font-medium text-slate-400">Hạn Air dự kiến:</span>
                  <span>{deadlineInfo.text}</span>
                </div>
              )}
            </div>
          )}

          {/* Published Video URL */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-rose-500" />
                <span>Link video / bài đã Air</span>
                <span className="text-rose-500">*</span>
              </label>
            </div>
            <input
              type="url"
              required
              value={publishedUrl}
              onChange={(e) => setPublishedUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@creator/video/7391823901"
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all font-mono"
            />
            {/* Future-Ready UI Note */}
            <div className="mt-1.5 p-2 rounded-lg bg-indigo-50/60 border border-indigo-100 flex items-start gap-1.5 text-[11px] text-indigo-700">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
              <span>
                <strong>Future-Ready:</strong> Sau này hệ thống có thể tự động nhận diện ngày đăng từ link TikTok/Instagram khi bạn nhập URL.
              </span>
            </div>
          </div>

          {/* Actual Post Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-rose-500" />
                <span>Ngày Air thực tế (Actual Post Date)</span>
                <span className="text-rose-500">*</span>
              </span>
            </label>
            <input
              type="date"
              required
              value={actualDateInput}
              onChange={(e) => setActualDateInput(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
            />
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>
                Chỉ khi có Ngày Air thực tế, bài đăng mới được tính vào tuần tương ứng trên biểu đồ.
              </span>
            </p>
          </div>

          {/* Platform selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Nền tảng đăng bài:
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['TikTok', 'Instagram', 'YouTube', 'Facebook'] as const).map((plt) => (
                <button
                  type="button"
                  key={plt}
                  onClick={() => setPlatform(plt)}
                  className={`py-2 px-2 text-xs font-semibold rounded-xl border text-center transition-all ${
                    platform === plt
                      ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-2xs font-bold'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {plt}
                </button>
              ))}
            </div>
          </div>

          {/* Ads Authorization Code */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                <span>Mã ủy quyền quảng cáo (Code Ads / Spark Ads)</span>
                <span className="text-[10px] text-slate-400 font-normal">(Không bắt buộc)</span>
              </span>
            </label>
            <input
              type="text"
              value={codeAds}
              onChange={(e) => setCodeAds(e.target.value)}
              placeholder="VD: SPARK-VN-TRV-8942"
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all font-mono"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              <span className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                <span>Ghi chú nội dung</span>
                <span className="text-[10px] text-slate-400 font-normal">(Không bắt buộc)</span>
              </span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ghi chú đánh giá ban đầu về video, view 24h, phản hồi comment..."
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all resize-none"
            />
          </div>

          {/* Modal Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Lưu & Xác nhận đã Air</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
