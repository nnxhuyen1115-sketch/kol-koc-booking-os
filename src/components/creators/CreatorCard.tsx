import React from 'react';
import { Creator } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { AIScoreBadge } from '../common/AIScoreBadge';
import { CreatorAvatar } from '../common/CreatorAvatar';
import { Eye, Send, MessageCircle, Mail } from 'lucide-react';

interface CreatorCardProps {
  creator: Creator;
  onSelectCreator: (creator: Creator) => void;
  onQuickOutreach?: (creator: Creator) => void;
}

export const CreatorCard: React.FC<CreatorCardProps> = ({
  creator,
  onSelectCreator,
  onQuickOutreach
}) => {
  return (
    <div
      onClick={() => onSelectCreator(creator)}
      className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md hover:border-slate-300 transition-all cursor-pointer flex flex-col justify-between"
    >
      <div>
        {/* Card Header: Avatar, Name, Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <CreatorAvatar
              avatarUrl={creator.avatar_url ?? creator.avatar}
              avatarSource={creator.avatar_source}
              name={creator.fullName}
              username={creator.username}
              size="lg"
              showSourceBadge
            />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 leading-snug hover:text-indigo-600 transition-colors">
                {creator.fullName}
              </h3>
              <div className="text-xs text-slate-400 font-mono">@{creator.username}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{creator.niche} • {creator.location}</div>
            </div>
          </div>
          <StatusBadge status={creator.status} size="sm" />
        </div>

        {/* Bio snippet */}
        <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">
          {creator.bio}
        </p>

        {/* Tags */}
        <div className="mt-2.5 flex flex-wrap gap-1">
          {creator.tags.slice(0, 3).map((tag, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-600 rounded-md"
            >
              #{tag}
            </span>
          ))}
        </div>

        {/* Metrics Grid */}
        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-50/70 p-2 rounded-lg">
            <div className="text-[11px] text-slate-400">Followers</div>
            <div className="text-xs font-bold text-slate-900 mt-0.5">
              {creator.metrics.followers > 0 ? creator.metrics.followersDisplay : creator.kalodataMetrics?.followers ? Number(creator.kalodataMetrics.followers).toLocaleString('vi-VN') : '—'}
            </div>
          </div>
          <div className="bg-slate-50/70 p-2 rounded-lg">
            <div className="text-[11px] text-slate-400">GMV 30D</div>
            <div className="text-xs font-bold text-emerald-600 mt-0.5">
              {creator.metrics.gmv30DDisplay}
            </div>
          </div>
          <div className="bg-slate-50/70 p-2 rounded-lg">
            <div className="text-[11px] text-slate-400">Engagement</div>
            <div className="text-xs font-bold text-slate-900 mt-0.5">
              {creator.metrics.engagementRate}%
            </div>
          </div>
        </div>
      </div>

      {/* Card Footer */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
        <AIScoreBadge score={creator.aiAnalysis.productFitScore} size="sm" />

        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {onQuickOutreach && (
            <button
              onClick={() => onQuickOutreach(creator)}
              className="px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg flex items-center gap-1 transition-colors"
            >
              <Send className="w-3 h-3" />
              <span>Outreach</span>
            </button>
          )}
          <button
            onClick={() => onSelectCreator(creator)}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
