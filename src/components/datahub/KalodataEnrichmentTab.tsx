import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Search,
  Check,
  RefreshCw,
  Send,
  AlertTriangle,
  TrendingUp,
  Eye,
  CheckCircle2,
  Users,
  Filter,
  BarChart2,
  ExternalLink,
  Layers
} from 'lucide-react';
import { KalodataCreator } from '../../data/mockDataHub';
import { Creator } from '../../types';
import { CreatorAvatar } from '../common/CreatorAvatar';

interface KalodataEnrichmentTabProps {
  onSendToOutreach: (selectedCreators: KalodataCreator[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
  realCreators?: Creator[];
  onSyncAll?: () => Promise<void>;
}

export const KalodataEnrichmentTab: React.FC<KalodataEnrichmentTabProps> = ({
  onSendToOutreach,
  onShowToast,
  realCreators = []
  , onSyncAll
}) => {
  const formatNumber = (value: number | string | undefined, fallback = '—') => {
    if (value === undefined || value === null || value === '') return fallback;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric.toLocaleString('vi-VN') : String(value);
  };
  const formatMoney = (value: number | string | undefined, fallback = '—') => {
    if (value === undefined || value === null || value === '') return fallback;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? `${numeric.toLocaleString('vi-VN')} ₫` : String(value);
  };
  const toKalodataRow = (creator: Creator): KalodataCreator => ({
    id: creator.id,
    username: creator.username,
    fullName: creator.fullName,
    avatar: creator.avatar_url || creator.avatar,
    category: creator.niche || '',
    followers: formatNumber(creator.kalodataMetrics?.followers, creator.metrics.followersDisplay || '—'),
    gmv: formatMoney(creator.kalodataMetrics?.revenue30d, creator.metrics.gmv30DDisplay || '—'),
    engagement: creator.kalodataMetrics?.engagement !== undefined
      ? `${formatNumber(creator.kalodataMetrics.engagement)}%`
      : (creator.metrics.engagementRate > 0 ? `${creator.metrics.engagementRate}%` : '—'),
    salesVolume: formatNumber(creator.kalodataMetrics?.salesVolume30d, '0'),
    views: formatNumber(creator.kalodataMetrics?.videoViews30d ?? creator.viewsCount),
    videos: formatNumber(creator.kalodataMetrics?.videos30d ?? creator.videoCount),
    source: creator.dataLineage?.source || (creator.sourceType === 'kalodata' ? 'Excel / Kalodata' : creator.sourceType) || '—',
    creatorType: creator.candidatePool ? 'Candidate' : 'Creator',
    enrichStatus: creator.kalodataSyncStatus === 'synced' ? 'updated' : 'pending',
    lastEnriched: creator.kalodataLastSyncedAt
  });
  const [creators, setCreators] = useState<KalodataCreator[]>(() => realCreators.map(toKalodataRow));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'updated' | 'need_review' | 'not_found' | 'pending'>('all');
  const [isEnriching, setIsEnriching] = useState(false);

  useEffect(() => {
    setCreators(realCreators.map(toKalodataRow));
  }, [realCreators]);

  // Toggle selection
  const handleToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredCreators.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCreators.map((c) => c.id));
    }
  };

  const handleEnrich = async () => {
    if (selectedIds.length === 0) {
      onShowToast('Chưa chọn creator', 'Vui lòng chọn ít nhất 1 creator để Enrich dữ liệu.', 'info');
      return;
    }

    setIsEnriching(true);
    try {
      if (onSyncAll) await onSyncAll();
      else onShowToast('Chưa cấu hình đồng bộ Kalodata', 'Không tìm thấy kết nối server Kalodata.', 'info');
    } finally {
      setIsEnriching(false);
    }
  };

  const handleCreateOutreach = () => {
    const chosen = creators.filter((c) => selectedIds.includes(c.id));
    if (chosen.length === 0) {
      onShowToast('Chưa chọn creator', 'Vui lòng chọn các creator muốn chuyển sang Outreach.', 'info');
      return;
    }
    onSendToOutreach(chosen);
  };

  const filteredCreators = creators.filter((c) => {
    const matchesSearch =
      c.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.enrichStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4">
      {/* Banner info */}
      <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50/70 via-rose-50/40 to-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Kalodata E-commerce Intelligence Enrichment
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                TikTok Shop Database
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
              Tự động tra cứu và bổ sung các chỉ số thương mại thực tế: <strong>Followers, GMV 30 ngày, Tỷ lệ tương tác (Engagement)</strong> và <strong>Creator Type</strong> giúp lọc ra KOC ra đơn tốt nhất trước khi tiếp cận.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleEnrich}
            disabled={isEnriching || selectedIds.length === 0}
            className="px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-purple-600 via-pink-600 to-rose-600 hover:opacity-95 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className={`w-4 h-4 ${isEnriching ? 'animate-spin' : ''}`} />
            <span>{isEnriching ? 'Đang Enrich...' : `Enrich from Kalodata (${selectedIds.length})`}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateOutreach}
            disabled={selectedIds.length === 0}
            className="px-4 py-2.5 text-xs font-bold text-rose-950 bg-rose-100 hover:bg-rose-200 border border-rose-300 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
          >
            <Send className="w-4 h-4 text-rose-600" />
            <span>Tạo Outreach Queue ({selectedIds.length})</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white rounded-xl border border-rose-100 shadow-2xs">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo username, tên hoặc ngành..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-1 focus:ring-purple-400"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'updated', label: 'Đã Enrich (Updated)' },
            { id: 'need_review', label: 'Cần Review' },
            { id: 'not_found', label: 'Không tìm thấy' },
            { id: 'pending', label: 'Chờ Enrich' }
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id as any)}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-rose-100/90 shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-rose-100/60 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-bold text-slate-800">
              Đã chọn {selectedIds.length} / {filteredCreators.length} creator
            </span>
            <span>•</span>
            <span>Sẵn sàng gửi sang bước Outreach</span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={handleSelectAll}
              className="text-xs font-semibold text-purple-700 hover:underline cursor-pointer"
            >
              {selectedIds.length === filteredCreators.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-rose-50/40 border-b border-rose-100 text-slate-600 font-bold text-[11px]">
                <th className="p-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filteredCreators.length && filteredCreators.length > 0}
                    onChange={handleSelectAll}
                    className="rounded border-slate-300 text-purple-600"
                  />
                </th>
                <th className="p-3">Nhà sáng tạo (Creator)</th>
                <th className="p-3">Followers (Kalodata)</th>
                <th className="p-3">GMV 30 Days</th>
                <th className="p-3">Số đơn</th>
                <th className="p-3">Tương tác (Engagement)</th>
                <th className="p-3">Video / Views</th>
                <th className="p-3">Creator Type</th>
                <th className="p-3 text-center">Trạng thái Enrich</th>
                <th className="p-3 text-center">Data Lineage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCreators.map((c) => {
                const isSelected = selectedIds.includes(c.id);
                return (
                  <tr
                    key={c.id}
                    className={`hover:bg-rose-50/30 transition-colors ${
                      isSelected ? 'bg-purple-50/30' : ''
                    }`}
                  >
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggle(c.id)}
                        className="rounded border-slate-300 text-purple-600 cursor-pointer"
                      />
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <CreatorAvatar name={c.fullName} handle={c.username} src={c.avatar} size="sm" />
                        <div>
                          <div className="font-bold text-slate-900">{c.fullName}</div>
                          <div className="text-[11px] text-purple-700 font-medium">{c.username}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 font-semibold text-slate-900 font-mono">{c.followers}</td>
                    <td className="p-3">
                      {c.gmv !== '—' ? (
                        <span className="font-bold text-emerald-700 font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {c.gmv}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Chưa có số liệu</span>
                      )}
                    </td>
                    <td className="p-3 font-bold text-cyan-700 font-mono">{c.salesVolume ?? '0'}</td>
                    <td className="p-3 font-semibold text-slate-800 font-mono">{c.engagement}</td>
                    <td className="p-3 text-slate-700 font-mono">
                      <div>{c.videos || '—'} video</div>
                      <div className="text-[10px] text-slate-400">{c.views || '—'} views</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200">
                        {c.creatorType}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {c.enrichStatus === 'updated' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>Updated</span>
                        </span>
                      )}
                      {c.enrichStatus === 'need_review' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Need review</span>
                        </span>
                      )}
                      {c.enrichStatus === 'not_found' && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Not found
                        </span>
                      )}
                      {c.enrichStatus === 'pending' && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Chờ Enrich
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="inline-flex flex-col text-[10px] text-slate-400 leading-tight">
                        <span>Source: {c.source || '—'}</span>
                        <span className="text-purple-600 font-semibold">{c.enrichStatus === 'updated' ? 'Enriched: Kalodata' : 'Chờ enrich'}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
