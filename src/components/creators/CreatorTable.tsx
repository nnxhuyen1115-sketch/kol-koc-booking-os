import React from 'react';
import {
  ExternalLink,
  Mail,
  Phone,
  MessageCircle,
  Instagram,
  Eye,
  Send,
  MoreHorizontal,
  CheckCircle2,
  PlusCircle,
  Calendar,
  Sparkles
} from 'lucide-react';
import { Creator } from '../../types';
import { AIScoreBadge } from '../common/AIScoreBadge';
import { CreatorAvatar } from '../common/CreatorAvatar';

interface CreatorTableProps {
  creators: Creator[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onSelectCreator: (creator: Creator) => void;
  onQuickOutreach?: (creator: Creator) => void;
  onMarkQualified?: (creator: Creator) => void;
  onAddToCampaign?: (creator: Creator) => void;
  onSendToOutreach?: (creator: Creator) => void;
  onPromoteToBooking?: (creator: Creator) => void;
}

export const CreatorTable: React.FC<CreatorTableProps> = ({
  creators,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onSelectCreator,
  onQuickOutreach,
  onMarkQualified,
  onAddToCampaign,
  onSendToOutreach,
  onPromoteToBooking
}) => {
  const formatGmv = (value: number) => value >= 1_000_000_000
    ? `${(value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`
    : value >= 1_000_000
      ? `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} triệu`
      : `${value.toLocaleString('vi-VN')} ₫`;
  const collaborationStage = (creator: Creator) => creator.publishedContentUrl || creator.actualPostDate
    ? 'Đã đăng bài'
    : (creator.collaborationHistory?.length || creator.sampleTrackingCode || creator.contentTracking)
      ? 'Đang hợp tác'
      : '—';
  const isAllSelected = creators.length > 0 && selectedIds.length === creators.length;

  if (creators.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
          🔍
        </div>
        <h3 className="text-sm font-semibold text-slate-800">Không tìm thấy creator nào</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          Thử điều chỉnh lại bộ lọc hoặc từ khóa tìm kiếm để khám phá thêm các creator tiềm năng.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-rose-100/80 overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-rose-50/30 border-b border-rose-100/80 text-slate-500 font-medium">
              <th className="p-3.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={onToggleSelectAll}
                  className="rounded border-rose-200 text-rose-600 focus:ring-rose-500"
                />
              </th>
              <th className="p-3.5 font-semibold text-slate-700">Creator</th>
              <th className="p-3.5 font-semibold text-slate-700">GMV 30D</th>
              <th className="p-3.5 font-semibold text-slate-700">Followers</th>
              <th className="p-3.5 font-semibold text-slate-700">AI Fit</th>
              <th className="p-3.5 text-right font-semibold text-slate-700">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rose-100/50">
            {creators.map((creator) => {
              const isSelected = selectedIds.includes(creator.id);

              return (
                <tr
                  key={creator.id}
                  className={`hover:bg-rose-50/30 transition-colors cursor-pointer ${
                    isSelected ? 'bg-rose-50/50' : ''
                  }`}
                  onClick={() => onSelectCreator(creator)}
                >
                  {/* Checkbox */}
                  <td
                    className="p-3.5 text-center"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelect(creator.id);
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="rounded border-rose-200 text-rose-600 focus:ring-rose-500"
                    />
                  </td>

                  {/* Creator Info */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <CreatorAvatar
                        avatarUrl={creator.avatar_url ?? creator.avatar}
                        avatarSource={creator.avatar_source}
                        name={creator.fullName}
                        username={creator.username}
                        size="md"
                        showSourceBadge
                      />
                      <div>
                        <div className="font-semibold text-slate-900 hover:text-rose-600 transition-colors flex items-center gap-1.5">
                          <span>{creator.kalodataResolvedHandle || creator.username.replace(/^@/, '')}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{creator.fullName}</div>
                        {creator.niche && !['koc', 'travel', 'koc travel', 'koc / travel'].includes(creator.niche.trim().toLowerCase()) && (
                          <span className="inline-flex mt-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]">
                            {creator.niche}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* GMV + Data Period (Requirement 13) */}
                  <td className="p-3.5">
                    <div className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md inline-block">
                      {creator.kalodataMetrics?.revenue30d !== undefined && creator.kalodataMetrics?.revenue30d !== null
                        ? formatGmv(Number(creator.kalodataMetrics.revenue30d))
                        : 'Chưa đồng bộ'}
                    </div>
                    {creator.dataPeriod ? (
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5 whitespace-nowrap" title="Kỳ dữ liệu sàn">
                        Kỳ: {creator.dataPeriod}
                      </div>
                    ) : null}
                    {creator.kalodataMetrics?.revenue30d !== undefined && <div className="text-[9px] text-rose-500 font-semibold">Nguồn: Kalodata</div>}
                  </td>

                  {/* Followers */}
                  <td className="p-3.5 font-semibold text-slate-800">
                    <div>{creator.kalodataMetrics?.followers !== undefined && creator.kalodataMetrics?.followers !== null ? Number(creator.kalodataMetrics.followers).toLocaleString('vi-VN') : 'Chưa đồng bộ'}</div>
                    <div className={`text-[10px] font-medium mt-0.5 ${creator.kalodataSyncStatus === 'synced' ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {creator.kalodataSyncStatus === 'synced' ? '✓ Đã đồng bộ' : creator.kalodataSyncStatus === 'syncing' ? 'Đang lấy dữ liệu' : creator.kalodataSyncStatus === 'resolving' ? 'Đang tìm Creator' : creator.kalodataSyncStatus === 'not_found' ? 'Không tìm thấy' : creator.kalodataSyncStatus === 'ambiguous' ? 'Cần kiểm tra' : creator.kalodataSyncStatus === 'error' ? 'Lỗi đồng bộ' : creator.kalodataCreatorId ? 'Đã tìm thấy' : 'Chưa đồng bộ'}
                    </div>
                    {creator.kalodataCreatorId && (
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5" title="Kalodata Creator ID">
                        ID: {creator.kalodataCreatorId}
                      </div>
                    )}
                  </td>

                  {/* AI Fit Score */}
                  <td className="p-3.5">
                      {creator.aiFitScore != null ? (
                        <div title={`AI Fit: ${creator.aiFitLabel || 'Đã tính'}`}><AIScoreBadge score={creator.aiFitScore} size="sm" /><div className="mt-0.5 text-[10px] text-slate-500">{creator.aiFitLabel}</div></div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa tính</span>
                      )}
                  </td>

                  {/* Actions (Requirement 6 & Requirement 8) */}
                  <td
                    className="p-3.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      {/* PROMOTE TO BOOKING BUTTON (when accepted) */}
                      {creator.status === 'accepted' && onPromoteToBooking && (
                        <button
                          onClick={() => onPromoteToBooking(creator)}
                          title="Chuyển sang Booking"
                          className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs shadow-emerald-200 transition-all shrink-0"
                        >
                          <Calendar className="w-3 h-3" />
                          <span>Chuyển sang Booking</span>
                        </button>
                      )}

                      {/* CANDIDATE POOL SPECIFIC ACTIONS */}
                      {(creator.candidatePool || creator.status === 'imported' || creator.status === 'unreviewed') && (
                        <>
                          {onMarkQualified && (
                            <button
                              onClick={() => onMarkQualified(creator)}
                              title="Đánh dấu Qualified"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onAddToCampaign && (
                            <button
                              onClick={() => onAddToCampaign(creator)}
                              title="Thêm vào Campaign"
                              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors"
                            >
                              <PlusCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onSendToOutreach && (
                            <button
                              onClick={() => onSendToOutreach(creator)}
                              title="Đưa sang Outreach"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}

                      {/* Default quick outreach */}
                      {onQuickOutreach && creator.status !== 'accepted' && !creator.candidatePool && (
                        <button
                          onClick={() => onQuickOutreach(creator)}
                          title="Tạo tin nhắn AI"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Xem Profile */}
                      <button
                        onClick={() => onSelectCreator(creator)}
                        title="Xem Profile chi tiết"
                        className="px-2.5 py-1 rounded-lg text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors text-[11px] font-semibold"
                      >
                        Chi tiết
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
