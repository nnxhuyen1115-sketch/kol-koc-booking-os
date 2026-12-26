import React from 'react';
import { ArrowUpRight, ArrowDownRight, LucideIcon } from 'lucide-react';

interface KPICardProps {
  id?: string;
  title: string;
  value: string | number;
  change?: string;
  isPositive?: boolean;
  comparisonText?: string;
  icon: LucideIcon;
  iconBgColor?: string;
  iconTextColor?: string;
  onClick?: () => void;
  isOptional?: boolean;
}

export const KPICard: React.FC<KPICardProps> = ({
  id,
  title,
  value,
  change,
  isPositive = true,
  comparisonText = 'so với kỳ trước',
  icon: Icon,
  iconBgColor = 'bg-amber-50',
  iconTextColor = 'text-amber-600',
  onClick,
  isOptional = false
}) => {
  const isNoData = value === 'Chưa có dữ liệu' || value === '—' || value === undefined;
  const accentClass = title.includes('Creator')
    ? 'border-t-pink-400'
    : title.includes('vận đơn')
      ? 'border-t-cyan-400'
      : title.includes('Đã Air')
        ? 'border-t-emerald-400'
        : title.includes('Code Ads')
          ? 'border-t-violet-400'
          : title.includes('thương mại')
            ? 'border-t-orange-400'
            : 'border-t-amber-400';

  const tone =
    title.includes('Creator') ? ['bg-pink-50', 'text-pink-600']
    : title.includes('vận đơn') ? ['bg-sky-50', 'text-sky-600']
    : title.includes('Air') ? ['bg-emerald-50', 'text-emerald-600']
    : title.includes('Code Ads') ? ['bg-indigo-50', 'text-indigo-600']
    : title.includes('Leader') ? ['bg-teal-50', 'text-teal-600']
    : title.includes('thương mại') ? ['bg-orange-50', 'text-orange-600']
    : title.includes('Tổng') ? ['bg-slate-100', 'text-slate-600']
    : ['bg-rose-50', 'text-rose-600'];

  return (
    <div
      id={id}
      onClick={onClick}
      className={`group relative bg-white rounded-2xl border border-slate-200/80 p-4 transition-all duration-200 hover:border-rose-200 min-w-0 min-h-[110px] flex flex-col justify-between ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          <span className="text-xs font-medium text-slate-500 leading-snug break-words">
            {title}
          </span>
          {isOptional && (
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-slate-50 text-slate-500 border border-slate-200 shrink-0 whitespace-nowrap">
              Tùy chọn
            </span>
          )}
        </div>
        <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${tone[0]}`}>
          <Icon className={`w-4 h-4 ${tone[1]}`} />
        </div>
      </div>

      <div className="mt-2.5">
        <div className={`text-xl sm:text-2xl font-bold tracking-tight ${isNoData ? 'text-slate-400 font-normal' : 'text-slate-900'}`}>
          {value || '—'}
        </div>
        
        {change && !isNoData ? (
          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] flex-wrap">
            <span
              className={`inline-flex items-center font-semibold shrink-0 ${
                isPositive ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3 h-3 mr-0.5" />
              ) : (
                <ArrowDownRight className="w-3 h-3 mr-0.5" />
              )}
              {change}
            </span>
            <span className="text-slate-400 text-[10px] sm:text-[11px] leading-tight">{comparisonText}</span>
          </div>
        ) : isNoData ? (
          <div className="mt-1.5 text-[11px] text-slate-400 font-medium">
            {comparisonText && comparisonText !== 'so với kỳ trước' ? comparisonText : 'Chưa có dữ liệu'}
          </div>
        ) : null}
      </div>
    </div>
  );
};
