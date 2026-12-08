import React, { useState } from 'react';
import {
  BarChart3,
  DollarSign,
  ShoppingCart,
  Percent,
  Edit3,
  X,
  ExternalLink,
  Copy,
  Tag,
  Video,
  Sparkles,
  Check
} from 'lucide-react';
import { OptionalPerformance } from '../../types';

interface OptionalPerformanceSectionProps {
  performance?: OptionalPerformance;
  defaultVideoUrl?: string;
  defaultAdsCode?: string;
  onUpdatePerformance: (perf: OptionalPerformance) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const OptionalPerformanceSection: React.FC<OptionalPerformanceSectionProps> = ({
  performance,
  defaultVideoUrl,
  defaultAdsCode,
  onUpdatePerformance,
  onShowToast
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form states (Database readiness: gmv, orders, revenue, conversion_rate, roi, code_ads, video_link)
  const currentGmv = performance?.gmv !== undefined ? String(performance.gmv) : '';
  const currentOrders = performance?.orders !== undefined ? String(performance.orders) : '';
  const currentRevenue = performance?.revenue !== undefined ? String(performance.revenue) : '';
  const currentConversion = performance?.conversionRate !== undefined
    ? String(performance.conversionRate)
    : performance?.conversion_rate !== undefined
    ? String(performance.conversion_rate)
    : '';
  const currentRoi = performance?.roi !== undefined ? String(performance.roi) : '';
  const currentCodeAds = performance?.codeAds || performance?.code_ads || performance?.adsCode || defaultAdsCode || '';
  const currentVideoLink = performance?.videoLink || performance?.video_link || performance?.videoUrl || defaultVideoUrl || '';
  const currentNote = performance?.leaderNote || '';

  const [gmv, setGmv] = useState(currentGmv);
  const [orders, setOrders] = useState(currentOrders);
  const [revenue, setRevenue] = useState(currentRevenue);
  const [conversion, setConversion] = useState(currentConversion);
  const [roi, setRoi] = useState(currentRoi);
  const [codeAds, setCodeAds] = useState(currentCodeAds);
  const [videoLink, setVideoLink] = useState(currentVideoLink);
  const [leaderNote, setLeaderNote] = useState(currentNote);

  const handleOpenModal = () => {
    setGmv(currentGmv);
    setOrders(currentOrders);
    setRevenue(currentRevenue);
    setConversion(currentConversion);
    setRoi(currentRoi);
    setCodeAds(currentCodeAds);
    setVideoLink(currentVideoLink);
    setLeaderNote(currentNote);
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    // Database readiness object mapping both camelCase and snake_case
    const updated: OptionalPerformance = {
      gmv: gmv.trim() || undefined,
      gmvDisplay: gmv.trim() || undefined,
      orders: orders.trim() ? Number(orders) : undefined,
      revenue: revenue.trim() || undefined,
      revenueDisplay: revenue.trim() || undefined,
      conversionRate: conversion.trim() || undefined,
      conversion_rate: conversion.trim() || undefined,
      roi: roi.trim() || undefined,
      codeAds: codeAds.trim() || undefined,
      code_ads: codeAds.trim() || undefined,
      adsCode: codeAds.trim() || undefined,
      videoLink: videoLink.trim() || undefined,
      video_link: videoLink.trim() || undefined,
      videoUrl: videoLink.trim() || undefined,
      leaderNote: leaderNote.trim() || undefined
    };
    onUpdatePerformance(updated);
    setIsModalOpen(false);
    onShowToast('Đã lưu chỉ số Performance!', 'Dữ liệu hiệu suất tùy chọn đã được cập nhật thành công.', 'success');
  };

  const handleReset = () => {
    setGmv('');
    setOrders('');
    setRevenue('');
    setConversion('');
    setRoi('');
    setCodeAds('');
    setVideoLink('');
    setLeaderNote('');
    onUpdatePerformance({});
    setIsModalOpen(false);
    onShowToast('Đã đặt lại dữ liệu', 'Các chỉ số Performance đã được chuyển về "Chưa có dữ liệu".', 'info');
  };

  const handleCopy = (text: string, label: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onShowToast(`Đã sao chép ${label}`, text, 'success');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Resolved values for display
  const displayGmv = performance?.gmvDisplay || performance?.gmv;
  const displayOrders = performance?.orders;
  const displayRevenue = performance?.revenueDisplay || performance?.revenue;
  const displayConversion = performance?.conversionRate || performance?.conversion_rate;
  const displayCodeAds = performance?.codeAds || performance?.code_ads || performance?.adsCode || defaultAdsCode;
  const displayVideoLink = performance?.videoLink || performance?.video_link || performance?.videoUrl || defaultVideoUrl;

  return (
    <div id="section-creator-performance" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 tracking-wider">
                PERFORMANCE
              </h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                Optional Metrics
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Chỉ số bán hàng & mã ads tùy chọn – Không bắt buộc cho quy trình booking
            </p>
          </div>
        </div>

        <button
          id="btn-edit-creator-performance"
          type="button"
          onClick={handleOpenModal}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 rounded-lg shadow-2xs transition-colors"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Nhập số liệu hiệu suất</span>
        </button>
      </div>

      {/* 6 Required Fields: GMV, Orders, Revenue, Conversion, Code Ads, Video Link */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* 1. GMV */}
        <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70 flex flex-col justify-between">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-between">
            <span>GMV</span>
            <DollarSign className="w-3 h-3 text-slate-400" />
          </div>
          <div className="mt-2">
            {displayGmv ? (
              <span className="text-sm font-bold text-slate-900 block break-words" title={String(displayGmv)}>
                {displayGmv}
              </span>
            ) : (
              <span className="text-xs text-slate-400 italic font-medium block">
                Chưa có dữ liệu
              </span>
            )}
          </div>
        </div>

        {/* 2. Orders */}
        <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70 flex flex-col justify-between">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-between">
            <span>Orders</span>
            <ShoppingCart className="w-3 h-3 text-slate-400" />
          </div>
          <div className="mt-2">
            {displayOrders !== undefined && displayOrders !== null ? (
              <span className="text-sm font-bold text-slate-900 block break-words">
                {displayOrders} đơn
              </span>
            ) : (
              <span className="text-xs text-slate-400 italic font-medium block">
                Chưa có dữ liệu
              </span>
            )}
          </div>
        </div>

        {/* 3. Revenue */}
        <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70 flex flex-col justify-between">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-between">
            <span>Revenue</span>
            <DollarSign className="w-3 h-3 text-slate-400" />
          </div>
          <div className="mt-2">
            {displayRevenue ? (
              <span className="text-sm font-bold text-slate-900 block break-words" title={String(displayRevenue)}>
                {displayRevenue}
              </span>
            ) : (
              <span className="text-xs text-slate-400 italic font-medium block">
                Chưa có dữ liệu
              </span>
            )}
          </div>
        </div>

        {/* 4. Conversion */}
        <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70 flex flex-col justify-between">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-between">
            <span>Conversion</span>
            <Percent className="w-3 h-3 text-slate-400" />
          </div>
          <div className="mt-2">
            {displayConversion ? (
              <span className="text-sm font-bold text-slate-900 block break-words" title={String(displayConversion)}>
                {displayConversion}
              </span>
            ) : (
              <span className="text-xs text-slate-400 italic font-medium block">
                Chưa có dữ liệu
              </span>
            )}
          </div>
        </div>

        {/* 5. Code Ads */}
        <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70 flex flex-col justify-between">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-between">
            <span>Code Ads</span>
            <Tag className="w-3 h-3 text-slate-400" />
          </div>
          <div className="mt-2">
            {displayCodeAds ? (
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-mono font-bold text-indigo-700 break-all" title={String(displayCodeAds)}>
                  {displayCodeAds}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(String(displayCodeAds), 'Mã Code Ads', 'codeAds')}
                  title="Sao chép Code Ads"
                  className="p-1 rounded text-slate-400 hover:text-indigo-600 transition-colors shrink-0"
                >
                  {copiedKey === 'codeAds' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-400 italic font-medium block">
                Chưa có dữ liệu
              </span>
            )}
          </div>
        </div>

        {/* 6. Video Link */}
        <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70 flex flex-col justify-between">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-between">
            <span>Video Link</span>
            <Video className="w-3 h-3 text-slate-400" />
          </div>
          <div className="mt-2">
            {displayVideoLink ? (
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-emerald-700 break-all line-clamp-1" title={String(displayVideoLink)}>
                  {displayVideoLink.replace(/^https?:\/\/(www\.)?/, '')}
                </span>
                <a
                  href={String(displayVideoLink).startsWith('http') ? String(displayVideoLink) : `https://${displayVideoLink}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="p-1 rounded text-slate-400 hover:text-emerald-700 transition-colors shrink-0"
                  title="Mở link video"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ) : (
              <span className="text-xs text-slate-400 italic font-medium block">
                Chưa có dữ liệu
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Leader / Performance Note (if any) */}
      {performance?.leaderNote && (
        <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 flex items-start gap-2 text-xs text-emerald-950">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong className="font-semibold text-emerald-950">Ghi chú hiệu suất: </strong>
            <span>{performance.leaderNote}</span>
          </div>
        </div>
      )}

      {/* Modal: Nhập / Chỉnh sửa số liệu hiệu suất */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in-50">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Nhập số liệu PERFORMANCE (Optional)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Các chỉ số này là <strong>tùy chọn (Optional)</strong>. Không ảnh hưởng đến quy trình booking KOC chính. Nếu để trống, hệ thống sẽ hiển thị <em>&quot;Chưa có dữ liệu&quot;</em>.
            </p>

            <form onSubmit={handleSaveModal} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    GMV tạo ra
                  </label>
                  <input
                    type="text"
                    value={gmv}
                    onChange={(e) => setGmv(e.target.value)}
                    placeholder="Ví dụ: ₫18.5M hoặc 18500000"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Số đơn hàng (Orders)
                  </label>
                  <input
                    type="number"
                    value={orders}
                    onChange={(e) => setOrders(e.target.value)}
                    placeholder="Ví dụ: 48"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Doanh thu (Revenue)
                  </label>
                  <input
                    type="text"
                    value={revenue}
                    onChange={(e) => setRevenue(e.target.value)}
                    placeholder="Ví dụ: ₫18.5M"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Tỷ lệ chuyển đổi (Conversion)
                  </label>
                  <input
                    type="text"
                    value={conversion}
                    onChange={(e) => setConversion(e.target.value)}
                    placeholder="Ví dụ: 4.8%"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Code Ads (Mã ủy quyền quảng cáo)
                  </label>
                  <input
                    type="text"
                    value={codeAds}
                    onChange={(e) => setCodeAds(e.target.value)}
                    placeholder="Ví dụ: ADS-VN-TRV-8942"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    ROI ước tính (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={roi}
                    onChange={(e) => setRoi(e.target.value)}
                    placeholder="Ví dụ: 3.5x"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Video Link (Link video chính thức)
                </label>
                <input
                  type="text"
                  value={videoLink}
                  onChange={(e) => setVideoLink(e.target.value)}
                  placeholder="https://tiktok.com/@creator/video/..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Ghi chú đánh giá / Feedback
                </label>
                <textarea
                  rows={2}
                  value={leaderNote}
                  onChange={(e) => setLeaderNote(e.target.value)}
                  placeholder="Đánh giá chất lượng video, feedback kịch bản..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                >
                  Xóa số liệu (Đặt về Chưa có dữ liệu)
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-3.5 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors"
                  >
                    Lưu số liệu
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
