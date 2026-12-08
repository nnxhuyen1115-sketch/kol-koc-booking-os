import React, { useState } from 'react';
import { FUNNEL_STAGES } from '../../data/mockData';
import { Filter, Sparkles, CheckCircle2 } from 'lucide-react';

export const FunnelChart: React.FC = () => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Soft pastel default colors, with bold highlights on hover
  const stageStyles = [
    { defaultBar: 'bg-slate-300/80', activeBar: 'bg-slate-700 shadow-sm', badge: 'bg-slate-100 text-slate-700' },
    { defaultBar: 'bg-rose-200/80', activeBar: 'bg-rose-500 shadow-rose-200 shadow-sm', badge: 'bg-rose-50 text-rose-700' },
    { defaultBar: 'bg-pink-200/80', activeBar: 'bg-pink-500 shadow-pink-200 shadow-sm', badge: 'bg-pink-50 text-pink-700' },
    { defaultBar: 'bg-purple-200/80', activeBar: 'bg-purple-500 shadow-purple-200 shadow-sm', badge: 'bg-purple-50 text-purple-700' },
    { defaultBar: 'bg-emerald-200/80', activeBar: 'bg-emerald-500 shadow-emerald-200 shadow-sm', badge: 'bg-emerald-50 text-emerald-700' },
    { defaultBar: 'bg-teal-200/80', activeBar: 'bg-teal-500 shadow-teal-200 shadow-sm', badge: 'bg-teal-50 text-teal-700' },
    { defaultBar: 'bg-rose-300/80', activeBar: 'bg-rose-600 shadow-rose-200 shadow-sm', badge: 'bg-rose-100 text-rose-800' }
  ];

  return (
    <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs min-w-0 transition-all">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100/60 pb-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              PHỄU CHUYỂN ĐỔI CREATOR
            </h3>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60">
              7 Bước
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Tỷ lệ rơi rụng qua từng bước tiếp cận thực tế
          </p>
        </div>
        <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200/70 px-2.5 py-1 rounded-lg shrink-0">
          Chuyển đổi cuối: 8.2%
        </div>
      </div>

      {/* Stages */}
      <div className="space-y-2.5">
        {FUNNEL_STAGES.map((stage, idx) => {
          const isHovered = hoveredIdx === idx;
          const style = stageStyles[idx] || stageStyles[0];

          return (
            <div
              key={idx}
              className={`p-2 rounded-xl transition-all duration-200 cursor-pointer ${
                isHovered ? 'bg-rose-50/40 ring-1 ring-rose-100' : 'hover:bg-rose-50/20'
              }`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700 flex items-center gap-2">
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center transition-colors ${
                      isHovered ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className={isHovered ? 'text-slate-900 font-semibold' : 'text-slate-700'}>
                    {stage.label}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {stage.count.toLocaleString()}
                  </span>
                  <span
                    className={`text-[11px] font-medium w-11 text-right transition-colors ${
                      isHovered ? 'text-rose-600 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {stage.percentage}%
                  </span>
                </div>
              </div>

              {/* Progress bar with smooth hover transition */}
              <div className="w-full bg-slate-100/90 h-2.5 rounded-full overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-200 ease-out ${
                    isHovered ? style.activeBar : style.defaultBar
                  }`}
                  style={{ width: `${stage.percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t border-rose-100/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Từ Tổng Creator đến Đã đăng bài</span>
        <span className="font-semibold text-rose-600">Tổng cộng: 102 bài đăng thành công</span>
      </div>
    </div>
  );
};
