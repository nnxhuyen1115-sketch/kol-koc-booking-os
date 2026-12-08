import React, { useState, useMemo } from 'react';
import { Video, TrendingUp, PlusCircle, Sparkles } from 'lucide-react';
import { Creator, Campaign } from '../../types';
import { calculateWeeklyAirData, WeeklyAirItem } from '../../utils/airScheduleUtils';

interface CampaignPerformanceChartProps {
  data?: WeeklyAirItem[];
  empty?: boolean;
  creators?: Creator[];
  currentCampaign?: Campaign;
  onOpenUpdateAirModal?: (creator?: Creator) => void;
}

export const CampaignPerformanceChart: React.FC<CampaignPerformanceChartProps> = ({
  data,
  empty = false,
  creators,
  currentCampaign,
  onOpenUpdateAirModal
}) => {
  const [activeTab, setActiveTab] = useState<'posts' | 'gmv'>('posts');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Derive weekly data strictly from actual post dates when creators are provided
  const { chartData, totalAirPosts, hasData } = useMemo(() => {
    if (empty) {
      return { chartData: [], totalAirPosts: 0, hasData: false };
    }

    if (creators && creators.length > 0) {
      const result = calculateWeeklyAirData(creators, currentCampaign);
      return {
        chartData: result.weeklyData,
        totalAirPosts: result.totalAirPosts,
        hasData: result.hasData
      };
    }

    // If precomputed data is passed
    if (data && data.length > 0) {
      const total = data.reduce((sum, item) => sum + (item.posts || 0), 0);
      return {
        chartData: data,
        totalAirPosts: total,
        hasData: total > 0
      };
    }

    return { chartData: [], totalAirPosts: 0, hasData: false };
  }, [creators, currentCampaign, data, empty]);

  // Dynamically calculate peak post count for proportionate bar height
  const highestPosts = Math.max(...chartData.map((d) => d.posts || 0), 1);
  const maxPostsScale = Math.max(8, Math.ceil(highestPosts * 1.3));
  const avgPostsPerWeek = chartData.length > 0 ? (totalAirPosts / chartData.length).toFixed(1) : '0';

  return (
    <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs min-w-0 transition-all overflow-visible">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/60 pb-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Số bài đã Air theo tuần
            </h3>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70">
              Dữ liệu minh họa
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Theo dõi số lượng nội dung creator đã đăng theo từng tuần của chiến dịch.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Action button: Cập nhật bài đã Air */}
          {onOpenUpdateAirModal && (
            <button
              type="button"
              onClick={() => onOpenUpdateAirModal()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 rounded-lg transition-colors cursor-pointer"
              title="Ghi nhận bài đăng thực tế của creator"
            >
              <PlusCircle className="w-3.5 h-3.5 text-rose-600" />
              <span>Cập nhật bài đã Air</span>
            </button>
          )}

          {/* Tab switcher */}
          <div className="flex items-center bg-rose-50/50 p-1 rounded-xl border border-rose-100/80 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'posts'
                  ? 'bg-white text-rose-700 font-semibold shadow-xs border border-rose-100/80'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Video className="w-3.5 h-3.5 text-rose-500" />
              <span>Số bài đã Air</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gmv')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'gmv'
                  ? 'bg-white text-rose-700 font-semibold shadow-xs border border-rose-100/80'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
              <span>GMV</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'posts' ? (
        hasData ? (
          <>
            {/* Posts Chart Area */}
            <div className="relative pt-8 pb-2 overflow-visible min-w-0 bg-rose-50/20 rounded-xl border border-rose-100/60 px-3">
              {/* Subtle Horizontal Grid lines */}
              <div className="absolute inset-x-3 top-11 border-b border-dashed border-rose-100/80 pointer-events-none" />
              <div className="absolute inset-x-3 top-28 border-b border-dashed border-rose-100/80 pointer-events-none" />
              <div className="absolute inset-x-3 top-44 border-b border-dashed border-rose-100/80 pointer-events-none" />

              <div className="grid grid-cols-8 gap-1.5 sm:gap-3 items-end h-52 border-b border-rose-200/80 px-1 sm:px-2 relative z-10">
                {chartData.map((item, idx) => {
                  const postHeightPercent = item.posts > 0
                    ? Math.max(16, (item.posts / maxPostsScale) * 100)
                    : 6;
                  const isHovered = hoveredIndex === idx;
                  const isNearTop = postHeightPercent > 62;

                  // Smart horizontal alignment to prevent edge clipping on the first and last bars
                  const tooltipAlignClass =
                    idx === 0
                      ? 'left-0 translate-x-0'
                      : idx === chartData.length - 1
                      ? 'right-0 translate-x-0'
                      : 'left-1/2 -translate-x-1/2';

                  return (
                    <div
                      key={item.week}
                      className="flex flex-col items-center h-full justify-end group cursor-pointer relative overflow-visible"
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    >
                      {/* Tooltip on Bar Hover (Dark Charcoal, 10px radius, padding 8-12px, smart placement) */}
                      {isHovered && (
                        <div
                          className={`absolute ${
                            isNearTop
                              ? 'top-2' // If bar is very tall, show tooltip below top edge to prevent overflow clipping
                              : 'bottom-[calc(100%+8px)]' // Otherwise show above bar
                          } ${tooltipAlignClass} z-50 pointer-events-none transition-all duration-150 animate-in fade-in-50 zoom-in-95`}
                        >
                          <div className="bg-slate-900 text-white rounded-[10px] px-3 py-2 text-center shadow-lg border border-slate-700/80 whitespace-nowrap min-w-[84px]">
                            <div className="text-[11px] font-medium text-slate-300">
                              {item.label}
                            </div>
                            <div className="text-xs font-bold text-white mt-0.5">
                              {item.posts} bài đã Air
                            </div>
                          </div>
                          {/* Triangle beak */}
                          {!isNearTop && (
                            <div
                              className={`w-2 h-2 bg-slate-900 rotate-45 border-r border-b border-slate-700/80 mx-auto -mt-1 ${
                                idx === 0
                                  ? 'ml-3'
                                  : idx === chartData.length - 1
                                  ? 'mr-3 ml-auto'
                                  : 'mx-auto'
                              }`}
                            />
                          )}
                        </div>
                      )}

                      {/* Bar Container */}
                      <div className="w-full flex items-end justify-center h-full pb-1 overflow-visible">
                        <div
                          className={`w-full max-w-[34px] rounded-t-lg transition-all duration-200 ease-out flex items-center justify-center relative ${
                            item.posts === 0
                              ? 'bg-rose-100/40 border border-dashed border-rose-200/50'
                              : isHovered
                              ? 'bg-gradient-to-t from-rose-500 to-pink-500 shadow-md shadow-rose-300/60 -translate-y-0.5'
                              : 'bg-rose-200/75 hover:bg-rose-300/80'
                          }`}
                          style={{ height: `${postHeightPercent}%` }}
                        >
                          {/* Direct Value Label inside bar if tall enough */}
                          {postHeightPercent >= 28 && item.posts > 0 && (
                            <span
                              className={`text-[10px] font-bold select-none ${
                                isHovered ? 'text-white' : 'text-rose-900'
                              }`}
                            >
                              {item.posts}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Week Label */}
                      <div className="mt-2 text-center select-none pb-0.5">
                        <span
                          className={`text-[11px] font-medium transition-colors ${
                            isHovered ? 'text-rose-600 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {item.week}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Metrics (Calculated dynamically from chartData array) */}
            <div className="mt-4 pt-3 border-t border-rose-100/60 grid grid-cols-2 gap-4 text-xs">
              <div className="p-2.5 rounded-xl bg-rose-50/30 border border-rose-100/60">
                <span className="text-slate-400 block text-[11px]">Tổng số bài đã Air</span>
                <span className="font-bold text-slate-800 text-sm mt-0.5 inline-block">
                  {totalAirPosts} bài
                </span>
              </div>
              <div className="text-right p-2.5 rounded-xl bg-purple-50/30 border border-purple-100/60">
                <span className="text-slate-400 block text-[11px]">Trung bình bài / tuần</span>
                <span className="font-bold text-purple-700 text-sm mt-0.5 inline-block">
                  {avgPostsPerWeek} bài / tuần
                </span>
              </div>
            </div>
          </>
        ) : (
          /* Empty state when there is no data - No fake numbers created */
          <div className="py-4">
            <div className="h-56 flex flex-col items-center justify-center text-center p-6 bg-rose-50/20 rounded-2xl border border-dashed border-rose-200/80">
              <div className="w-12 h-12 rounded-2xl bg-white shadow-2xs border border-rose-100 text-rose-500 flex items-center justify-center mb-3">
                <Video className="w-6 h-6 text-rose-500" />
              </div>
              <div className="text-sm font-bold text-slate-800">Chưa có bài đã Air</div>
              <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
                Dữ liệu sẽ xuất hiện sau khi cập nhật link bài đăng và ngày Air thực tế.
              </p>
              {onOpenUpdateAirModal && (
                <button
                  type="button"
                  onClick={() => onOpenUpdateAirModal()}
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 rounded-xl shadow-2xs transition-all cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Cập nhật bài đã Air</span>
                </button>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-rose-100/60 flex items-center justify-between text-xs">
              <span className="text-slate-400 text-[11px]">Tổng số bài đã Air:</span>
              <span className="font-semibold text-slate-400">0 bài (—)</span>
            </div>
          </div>
        )
      ) : (
        /* Empty Chart State for GMV */
        <div className="py-4">
          <div className="h-56 flex flex-col items-center justify-center text-center p-6 bg-rose-50/20 rounded-2xl border border-dashed border-rose-200/80">
            <div className="w-11 h-11 rounded-2xl bg-white shadow-2xs border border-rose-100 text-slate-400 flex items-center justify-center mb-3">
              <TrendingUp className="w-5 h-5 text-rose-400" />
            </div>
            <div className="text-sm font-bold text-slate-800">Chưa có dữ liệu GMV bán hàng</div>
            <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
              Biểu đồ GMV sẽ tự động hiển thị khi doanh nghiệp đồng bộ doanh thu thực tế từ TikTok Shop hoặc sàn TMĐT.
            </p>
            <div className="mt-3 px-3 py-1 rounded-full bg-white border border-rose-100 text-[11px] font-medium text-slate-500">
              Chỉ số tùy chọn (Optional)
            </div>
          </div>

          {/* Footer for GMV empty state */}
          <div className="mt-4 pt-3 border-t border-rose-100/60 flex items-center justify-between text-xs">
            <span className="text-slate-400 text-[11px]">Trạng thái dữ liệu GMV:</span>
            <span className="font-semibold text-slate-400">Chưa có dữ liệu (—)</span>
          </div>
        </div>
      )}
    </div>
  );
};
