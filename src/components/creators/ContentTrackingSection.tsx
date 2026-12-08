import React, { useState } from 'react';
import { Video, ExternalLink, Copy, Check, Clock, CheckCircle2, AlertCircle, Edit3, X, Sparkles, ShieldCheck } from 'lucide-react';
import { ContentTracking } from '../../types';

interface ContentTrackingSectionProps {
  contentTracking?: ContentTracking;
  onUpdateContentTracking: (info: ContentTracking) => void;
  onOpenUpdateAirModal?: () => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const ContentTrackingSection: React.FC<ContentTrackingSectionProps> = ({
  contentTracking,
  onUpdateContentTracking,
  onOpenUpdateAirModal,
  onShowToast
}) => {
  const [isCopiedAds, setIsCopiedAds] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [scheduledAirDate, setScheduledAirDate] = useState(contentTracking?.scheduledAirDate || '28/09/2026');
  const [draftVideoUrl, setDraftVideoUrl] = useState(contentTracking?.draftVideoUrl || 'https://drive.google.com/drive/folders/draft-koc-viet-hoang');
  const [leaderApproval, setLeaderApproval] = useState<ContentTracking['leaderApproval']>(contentTracking?.leaderApproval || 'approved');
  const [liveVideoUrl, setLiveVideoUrl] = useState(contentTracking?.liveVideoUrl || 'https://www.tiktok.com/@viet.hoanggg/video/7391823901');
  const [actualAirDate, setActualAirDate] = useState(contentTracking?.actualAirDate || '29/09/2026');
  const [adsCode, setAdsCode] = useState(contentTracking?.adsCode || 'ADS-VN-TRV-8942');
  const [status, setStatus] = useState<ContentTracking['status']>(contentTracking?.status || 'live');
  const [notes, setNotes] = useState(contentTracking?.notes || 'Video review tính năng vali chống trộm kèm test thả rơi đạt 450K view sau 24h.');

  const handleCopyAdsCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setIsCopiedAds(true);
    setTimeout(() => setIsCopiedAds(false), 2000);
    onShowToast('Đã sao chép mã Ads!', code, 'success');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ContentTracking = {
      scheduledAirDate: scheduledAirDate || undefined,
      draftVideoUrl: draftVideoUrl || undefined,
      leaderApproval,
      liveVideoUrl: liveVideoUrl || undefined,
      actualAirDate: actualAirDate || undefined,
      adsCode: adsCode || undefined,
      status,
      notes: notes || undefined
    };
    onUpdateContentTracking(updated);
    setIsModalOpen(false);
    onShowToast('Đã lưu tiến độ nội dung!', 'Thông tin bài đăng và mã quảng cáo đã được cập nhật.', 'success');
  };

  const getStatusBadge = (st?: ContentTracking['status']) => {
    switch (st) {
      case 'live':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Đã air video
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <ShieldCheck className="w-3 h-3 text-blue-600" />
            Đã duyệt draft
          </span>
        );
      case 'pending_approval':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            Chờ leader duyệt
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <Clock className="w-3 h-3 text-slate-400" />
            Chờ creator gửi video
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-purple-50 text-purple-700 border border-purple-100">
            <Video className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                THEO DÕI NỘI DUNG (CONTENT TRACKING)
              </h3>
              {getStatusBadge(contentTracking?.status)}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Theo dõi kịch bản, duyệt video demo, kiểm tra link air và lấy mã Ads.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onOpenUpdateAirModal && (
            <button
              type="button"
              onClick={onOpenUpdateAirModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5 text-rose-600" />
              <span>Cập nhật bài đã Air</span>
            </button>
          )}
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200/80 rounded-lg shadow-2xs transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Cập nhật tiến độ nội dung</span>
          </button>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Air Schedule */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Lịch Air (Dự kiến / Thực tế)
          </div>
          <div className="text-xs font-semibold text-slate-800 mt-1">
            <div>Dự kiến: <span className="font-bold text-slate-900">{contentTracking?.scheduledAirDate || 'Chưa đặt lịch'}</span></div>
            {contentTracking?.actualAirDate && (
              <div className="text-emerald-700 text-[11px] font-semibold mt-0.5">
                Thực tế: {contentTracking.actualAirDate}
              </div>
            )}
          </div>
        </div>

        {/* Leader Approval */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Xác nhận Leader / Brand
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            {contentTracking?.leaderApproval === 'approved' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">
                <Check className="w-3 h-3 text-emerald-700" />
                Đã duyệt kịch bản & draft
              </span>
            ) : contentTracking?.leaderApproval === 'revision_requested' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800">
                <AlertCircle className="w-3 h-3 text-rose-700" />
                Cần sửa video
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">
                <Clock className="w-3 h-3 text-amber-700" />
                Chờ duyệt
              </span>
            )}
          </div>
        </div>

        {/* Video Draft / Live Links */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Liên kết Video
          </div>
          <div className="mt-1 space-y-1 text-xs">
            {contentTracking?.draftVideoUrl ? (
              <a
                href={contentTracking.draftVideoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 truncate"
              >
                <span>Xem bản nháp (Draft)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ) : (
              <span className="text-slate-400 italic">Chưa có link draft</span>
            )}

            {contentTracking?.liveVideoUrl && (
              <a
                href={contentTracking.liveVideoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <span>Xem video đã air</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            )}
          </div>
        </div>

        {/* Ads Code */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center justify-between">
            <span>Mã Ủy Quyền Ads (Code Ads)</span>
            {contentTracking?.adsCode && (
              <span
                className="text-[10px] text-indigo-600 font-semibold cursor-pointer"
                onClick={() => handleCopyAdsCode(contentTracking.adsCode!)}
              >
                {isCopiedAds ? 'Đã chép' : 'Sao chép'}
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-slate-900">
              {contentTracking?.adsCode || 'Chưa cung cấp mã'}
            </span>
            {contentTracking?.adsCode && (
              <button
                onClick={() => handleCopyAdsCode(contentTracking.adsCode!)}
                className="p-1 rounded hover:bg-slate-200/60 text-slate-400 hover:text-slate-700"
                title="Sao chép mã Ads"
              >
                {isCopiedAds ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Note / Feedback */}
      {contentTracking?.notes && (
        <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 flex items-start gap-2 text-xs text-purple-900">
          <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold text-purple-950">Ghi chú nội dung: </strong>
            <span>{contentTracking.notes}</span>
          </div>
        </div>
      )}

      {/* Modal: Cập nhật tiến độ nội dung */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in-50">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Cập nhật tiến độ nội dung (Content Tracking)
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Ngày air dự kiến
                  </label>
                  <input
                    type="text"
                    value={scheduledAirDate}
                    onChange={(e) => setScheduledAirDate(e.target.value)}
                    placeholder="28/09/2026"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Ngày air thực tế
                  </label>
                  <input
                    type="text"
                    value={actualAirDate}
                    onChange={(e) => setActualAirDate(e.target.value)}
                    placeholder="29/09/2026"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Trạng thái nội dung
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="waiting_video">Chờ video</option>
                    <option value="pending_approval">Chờ leader duyệt</option>
                    <option value="approved">Đã duyệt draft</option>
                    <option value="live">Đã air video</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Xác nhận từ Leader
                  </label>
                  <select
                    value={leaderApproval}
                    onChange={(e) => setLeaderApproval(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="pending">Chờ duyệt</option>
                    <option value="approved">Đã duyệt (Approved)</option>
                    <option value="revision_requested">Yêu cầu chỉnh sửa</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Link video nháp (Demo / Draft)
                </label>
                <input
                  type="text"
                  value={draftVideoUrl}
                  onChange={(e) => setDraftVideoUrl(e.target.value)}
                  placeholder="Link Google Drive, CapCut hoặc Dropbox..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Link video chính thức (Live Video)
                </label>
                <input
                  type="text"
                  value={liveVideoUrl}
                  onChange={(e) => setLiveVideoUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@creator/video/..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Mã ủy quyền chạy Ads (Code Ads)
                </label>
                <input
                  type="text"
                  value={adsCode}
                  onChange={(e) => setAdsCode(e.target.value)}
                  placeholder="Ví dụ: ADS-VN-TRV-8942"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Ghi chú phản hồi / Đánh giá
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Đánh giá chất lượng video, điểm cộng, điều cần lưu ý cho đợt booking sau..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
                >
                  Lưu tiến độ nội dung
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
