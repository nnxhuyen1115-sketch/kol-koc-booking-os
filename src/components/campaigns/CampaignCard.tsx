import React from 'react';
import { Campaign, Company } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { Users, Send, MessageSquare, PackageCheck, Video, DollarSign, Calendar } from 'lucide-react';

interface CampaignCardProps {
  campaign: Campaign;
  companyName: string;
  onSelectCampaign: (campaign: Campaign) => void;
}

export const CampaignCard: React.FC<CampaignCardProps> = ({
  campaign,
  companyName,
  onSelectCampaign
}) => {
  return (
    <div
      onClick={() => onSelectCampaign(campaign)}
      className="bg-white rounded-2xl border border-rose-100/80 p-5 hover:shadow-md hover:border-rose-200 transition-all cursor-pointer flex flex-col justify-between"
    >
      <div>
        {/* Top bar */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-400">{companyName}</span>
              <span className="text-slate-300">•</span>
              <span className="text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200/60 px-2 py-0.5 rounded-md">
                {campaign.productCategory}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1 hover:text-rose-600 transition-colors">
              {campaign.name}
            </h3>
          </div>
          <StatusBadge status={campaign.status} size="sm" />
        </div>

        {/* Description */}
        <p className="mt-2.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
          {campaign.description}
        </p>

        {/* Date range */}
        <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{campaign.startDate} – {campaign.endDate}</span>
        </div>

        {/* Main GMV highlight (Optional) */}
        <div className="mt-4 p-3 rounded-xl bg-rose-50/20 border border-rose-100/60 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">GMV tạo ra</span>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 border border-slate-200">
              Tùy chọn
            </span>
          </div>
          <span className={`text-base font-bold ${campaign.hasSalesData && campaign.gmvDisplay ? 'text-emerald-600' : 'text-slate-400'}`}>
            {campaign.hasSalesData && campaign.gmvDisplay ? campaign.gmvDisplay : '—'}
          </span>
        </div>

        {/* Key Metrics Grid (Target, Accepted, Contacted, GMV) */}
        {(() => {
          const target = campaign.targetCreators || 50;
          const accepted = campaign.acceptedCount ?? 42;
          const remaining = Math.max(0, target - accepted);
          const percent = Math.min(100, Math.round((accepted / target) * 100));
          const isFull = accepted >= target;

          return (
            <>
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] text-slate-400">Target</div>
                  <div className="text-xs font-bold text-slate-800 mt-0.5">{target}</div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-[10px] text-emerald-700 font-medium">Accepted</div>
                  <div className="text-xs font-bold text-emerald-700 mt-0.5">{accepted}</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] text-slate-400">Đã liên hệ</div>
                  <div className="text-xs font-bold text-slate-800 mt-0.5">{campaign.contactedCount}</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] text-slate-400">Còn lại</div>
                  <div className={`text-xs font-bold mt-0.5 ${remaining === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {remaining}
                  </div>
                </div>
              </div>

              {/* Progress towards booking target */}
              <div className="mt-4 pt-3 border-t border-rose-100/60">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <span>Booking Progress ({accepted}/{target})</span>
                    {isFull ? (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                        Đã đủ
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200/60">
                        Đang booking
                      </span>
                    )}
                  </span>
                  <span className="font-bold text-slate-700">
                    {percent}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isFull ? 'bg-emerald-500' : 'bg-gradient-to-r from-rose-400 to-pink-500'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
};
