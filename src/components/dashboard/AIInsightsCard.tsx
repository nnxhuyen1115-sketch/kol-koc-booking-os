import React from 'react';
import { Sparkles, Clock, Target, ArrowRight } from 'lucide-react';
import { Company } from '../../types';

interface AIInsightsCardProps {
  activeCompany?: Company;
  onExploreSegment?: (segment: string) => void;
}

export const AIInsightsCard: React.FC<AIInsightsCardProps> = ({ activeCompany, onExploreSegment }) => {
  const companyId = activeCompany?.id || 'travel-gear';

  const getSegments = () => {
    if (companyId === 'beauty-house') {
      return [
        {
          title: '1. Skincare & Treatment Creators',
          badge: 'Phản hồi cao nhất: 52%',
          badgeColor: 'bg-purple-50 text-purple-700 border border-purple-200/80',
          desc: 'Nhóm creator phản hồi tin nhắn nhanh nhất trong 4 giờ, tỷ lệ mở tin nhắn Zalo đạt trên 85%.',
          category: 'Skincare'
        },
        {
          title: '2. Micro Beauty KOC (15K–60K)',
          badge: 'Acceptance: 78%',
          badgeColor: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
          desc: 'Tỷ lệ đồng ý nhận mẫu cao nhất, cam kết lên video swatch và đánh giá đúng hạn.',
          category: 'Micro'
        },
        {
          title: '3. Dòng Serum B5 Phục Hồi',
          badge: '36 KOC Đã đồng ý',
          badgeColor: 'bg-rose-50 text-rose-700 border border-rose-200/80',
          desc: 'Category có số lượng creator Accepted nhiều nhất, đã đạt 90% quota mục tiêu chiến dịch.',
          category: 'Makeup'
        }
      ];
    }

    if (companyId === 'home-living') {
      return [
        {
          title: '1. Home Decor & Room Makeover',
          badge: 'Phản hồi cao nhất: 46%',
          badgeColor: 'bg-purple-50 text-purple-700 border border-purple-200/80',
          desc: 'Nhóm creator phản hồi nhanh và chủ động hỏi kích thước sản phẩm để setup góc phòng.',
          category: 'Decor'
        },
        {
          title: '2. Micro Living KOC (20K–80K)',
          badge: 'Acceptance: 74%',
          badgeColor: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
          desc: 'Tỷ lệ đồng ý nhận sample cao, chủ động gửi ảnh góc quay trước khi tiến hành quay clip.',
          category: 'Kitchen'
        },
        {
          title: '3. Máy Khuếch Tán & Đèn Phòng',
          badge: '30 KOC Đã đồng ý',
          badgeColor: 'bg-rose-50 text-rose-700 border border-rose-200/80',
          desc: 'Category dẫn đầu về số lượng creator Accepted, sẵn sàng chuyển bước cập nhật vận đơn.',
          category: 'Lifestyle'
        }
      ];
    }

    // Default SAKOS
    return [
      {
        title: '1. Travel & Outdoor Reviewers',
        badge: 'Phản hồi cao nhất: 48%',
        badgeColor: 'bg-purple-50 text-purple-700 border border-purple-200/80',
        desc: 'Nhóm creator có tỷ lệ phản hồi lời mời hợp tác cao nhất trong vòng 6 giờ đầu tiếp cận.',
        category: 'Outdoor'
      },
      {
        title: '2. Micro KOC (15K–60K followers)',
        badge: 'Acceptance: 76%',
        badgeColor: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
        desc: 'Tỷ lệ đồng ý hợp tác cao nhất, thời gian hoàn thành lên video đúng hạn trung bình 5 ngày.',
        category: 'Micro'
      },
      {
        title: '3. Balo Du Lịch STARGO GARDIS',
        badge: '42 KOC Đã đồng ý',
        badgeColor: 'bg-rose-50 text-rose-700 border border-rose-200/80',
        desc: 'Category có nhiều creator Accepted nhất, đã đạt 84% tiến độ booking target (42/50).',
        category: 'Lifestyle'
      }
    ];
  };

  const segments = getSegments();

  return (
    <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs space-y-4 h-auto min-w-0">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-xs shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              AI INSIGHTS
            </h3>
            <span className="text-[11px] text-slate-400">Đề xuất tối ưu hóa booking</span>
          </div>
        </div>

        <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/70 px-2 py-0.5 rounded-full shrink-0">
          Booking ML
        </span>
      </div>

      {/* Ideal Segments Section */}
      <div>
        <div className="text-xs font-bold text-slate-800 mb-2.5 flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-rose-500 shrink-0" />
          <span className="leading-snug break-words">Phân khúc creator lý tưởng ({activeCompany?.industry || 'Đa ngành'})</span>
        </div>

        <div className="space-y-2.5">
          {segments.map((seg, idx) => (
            <div
              key={idx}
              onClick={() => onExploreSegment && onExploreSegment(seg.category)}
              className="p-3 rounded-xl bg-rose-50/20 hover:bg-rose-50/50 border border-rose-100/60 hover:border-rose-200 transition-all cursor-pointer group"
            >
              <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-slate-900 group-hover:text-rose-600 transition-colors leading-snug break-words flex-1 min-w-0">
                  {seg.title}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap self-start ${seg.badgeColor}`}>
                  {seg.badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed break-words">
                {seg.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Best Outreach Timing Box */}
      <div className="p-3.5 rounded-xl bg-gradient-to-br from-amber-50/80 via-rose-50/30 to-amber-50/60 border border-amber-200/60 shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="leading-snug">Thời gian outreach hiệu quả nhất</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 font-semibold">
          <span>Thứ 3 – Thứ 5</span>
          <span className="bg-amber-100 text-amber-900 border border-amber-200/70 px-2.5 py-0.5 rounded-md text-[11px] shrink-0 font-semibold">
            10:00 – 12:00
          </span>
        </div>
        <p className="text-[11px] text-amber-800/90 mt-1.5 leading-relaxed break-words">
          Tỷ lệ mở và phản hồi qua Zalo tăng 38% so với các khung giờ khác trong tuần.
        </p>
      </div>
    </div>
  );
};
