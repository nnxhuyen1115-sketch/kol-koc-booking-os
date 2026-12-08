import React, { useState } from 'react';
import { Filter, RotateCcw, BookmarkCheck, Plus, ChevronDown, Check } from 'lucide-react';
import { SmartFilterState } from '../../types';
import { AppSelect } from '../common/AppSelect';

interface SmartFilterBarProps {
  filters: SmartFilterState;
  onFilterChange: (newFilters: SmartFilterState) => void;
  onReset: () => void;
  onSavePreset?: () => void;
  totalResultsCount: number;
}

export const SmartFilterBar: React.FC<SmartFilterBarProps> = ({
  filters,
  onFilterChange,
  onReset,
  onSavePreset,
  totalResultsCount
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleSelectChange = (key: keyof SmartFilterState, value: any) => {
    onFilterChange({
      ...filters,
      [key]: value
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Filter label & Quick Primary Selectors */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mr-1">
            <Filter className="w-3.5 h-3.5 text-indigo-600" />
            <span>Smart Filter</span>
          </div>

          <AppSelect ariaLabel="Lọc category" value={filters.category} onChange={(value) => handleSelectChange('category', value)} className="w-[195px]" options={[
            { value: '', label: 'Tất cả Category' }, { value: 'Travel', label: 'Travel' }, { value: 'Outdoor', label: 'Outdoor' }, { value: 'Lifestyle', label: 'Lifestyle' }, { value: 'Beauty', label: 'Beauty' }, { value: 'Home & Living', label: 'Home & Living' }
          ]} />

          <AppSelect ariaLabel="Lọc GMV 30 ngày" value={String(filters.minGmv)} onChange={(value) => handleSelectChange('minGmv', Number(value))} className="w-[255px]" options={[
            { value: '0', label: 'GMV 30D: Tất cả' }, { value: '100000000', label: 'GMV 30D: ≥ 100M VND' }, { value: '200000000', label: 'GMV 30D: ≥ 200M VND' }, { value: '300000000', label: 'GMV 30D: ≥ 300M VND' }
          ]} />

          <AppSelect ariaLabel="Lọc AI Fit Score" value={String(filters.minAiScore)} onChange={(value) => handleSelectChange('minAiScore', Number(value))} className="w-[220px]" options={[
            { value: '0', label: 'AI Fit Score: Tất cả' }, { value: '80', label: 'AI Fit Score: ≥ 80' }, { value: '85', label: 'AI Fit Score: ≥ 85' }, { value: '90', label: 'AI Fit Score: ≥ 90 (Cao)' }
          ]} />

          <AppSelect ariaLabel="Lọc liên hệ" value={filters.contactStatus} onChange={(value) => handleSelectChange('contactStatus', value)} className="w-[225px]" options={[
            { value: '', label: 'Liên hệ: Tất cả' }, { value: 'hasContact', label: 'Có thông tin liên hệ' }, { value: 'hasZalo', label: 'Có Zalo' }, { value: 'hasEmail', label: 'Có Email' }
          ]} />

          {/* Toggle More Filters */}
          <button
            id="btn-toggle-more-filters"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
          >
            <span>{isExpanded ? 'Thu gọn' : '+ Thêm bộ lọc'}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          {onSavePreset && (
            <button
              id="btn-save-filter"
              onClick={onSavePreset}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <BookmarkCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>Lưu bộ lọc</span>
            </button>
          )}

          <button
            id="btn-reset-filter"
            onClick={onReset}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            title="Đặt lại bộ lọc"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>

          <span className="text-xs text-slate-400 pl-1 border-l border-slate-200">
            {totalResultsCount} creators
          </span>
        </div>
      </div>

      {(filters.category || filters.minGmv > 0 || filters.minAiScore > 0 || filters.contactStatus) && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {filters.category && <button onClick={() => handleSelectChange('category', '')} className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700">{filters.category} ×</button>}
          {filters.minGmv > 0 && <button onClick={() => handleSelectChange('minGmv', 0)} className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">GMV ≥ {(filters.minGmv / 1_000_000).toLocaleString('vi-VN')}M ×</button>}
          {filters.minAiScore > 0 && <button onClick={() => handleSelectChange('minAiScore', 0)} className="rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-medium text-purple-700">AI Fit ≥ {filters.minAiScore} ×</button>}
          {filters.contactStatus && <button onClick={() => handleSelectChange('contactStatus', '')} className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">{filters.contactStatus} ×</button>}
        </div>
      )}

      {/* Expanded Row */}
      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 md:grid-cols-4 gap-3 animate-in fade-in-50 duration-150">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Nền tảng</label>
            <select
              value={filters.platform}
              onChange={(e) => handleSelectChange('platform', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
            >
              <option value="">Tất cả platform</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram">Instagram</option>
              <option value="YouTube">YouTube</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Followers</label>
            <select
              value={filters.minFollowers}
              onChange={(e) => handleSelectChange('minFollowers', Number(e.target.value))}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
            >
              <option value="0">Tất cả quy mô</option>
              <option value="50000">≥ 50K (Nano/Micro)</option>
              <option value="100000">≥ 100K (Micro KOC)</option>
              <option value="250000">≥ 250K (Mid-tier)</option>
              <option value="500000">≥ 500K (Macro)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Trạng thái Outreach</label>
            <select
              value={filters.status}
              onChange={(e) => handleSelectChange('status', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="new">Mới</option>
              <option value="qualified">Đủ điều kiện</option>
              <option value="ready_to_contact">Sẵn sàng liên hệ</option>
              <option value="contacted">Đã liên hệ</option>
              <option value="replied">Đã phản hồi</option>
              <option value="sample_sent">Đã gửi sample</option>
              <option value="posted">Đã đăng bài</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Khu vực</label>
            <select
              value={filters.location}
              onChange={(e) => handleSelectChange('location', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
            >
              <option value="">Toàn quốc</option>
              <option value="Hà Nội">Hà Nội</option>
              <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
              <option value="Đà Nẵng">Đà Nẵng</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
