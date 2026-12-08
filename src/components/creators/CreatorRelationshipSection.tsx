import React from 'react';
import {
  History,
  Calendar,
  Layers,
  Package,
  ExternalLink,
  Building2,
  Sparkles,
  CheckCircle2,
  Clock,
  Truck,
  Video,
  FileText
} from 'lucide-react';
import {
  CollaborationRecord,
  ProductCollaboration,
  CreatorRelationshipSummary,
  RelationshipStatus
} from '../../types';

interface CreatorRelationshipSectionProps {
  summary: CreatorRelationshipSummary;
  history: CollaborationRecord[];
  products: ProductCollaboration[];
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const CreatorRelationshipBadge: React.FC<{ status: RelationshipStatus; size?: 'sm' | 'md' }> = ({
  status,
  size = 'md'
}) => {
  if (status === 'Frequent Collaborator') {
    return (
      <span
        className={`inline-flex items-center gap-1 font-semibold rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 ${
          size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <Sparkles className="w-3 h-3 text-rose-500" />
        Frequent Collaborator
      </span>
    );
  }

  if (status === 'Returning Creator') {
    return (
      <span
        className={`inline-flex items-center gap-1 font-semibold rounded-full bg-purple-50 text-purple-700 border border-purple-200/80 ${
          size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <Clock className="w-3 h-3 text-purple-500" />
        Returning Creator
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium rounded-full bg-slate-100 text-slate-600 border border-slate-200 ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      New Creator
    </span>
  );
};

export const CreatorRelationshipSection: React.FC<CreatorRelationshipSectionProps> = ({
  summary,
  history,
  products,
  onShowToast
}) => {
  const getCompanyBadgeClass = (companyName: string) => {
    if (companyName.includes('Travel')) {
      return 'bg-rose-50 text-rose-700 border-rose-200/70';
    }
    if (companyName.includes('Beauty')) {
      return 'bg-pink-50 text-pink-700 border-pink-200/70';
    }
    if (companyName.includes('Home')) {
      return 'bg-amber-50 text-amber-700 border-amber-200/70';
    }
    return 'bg-purple-50 text-purple-700 border-purple-200/70';
  };

  const getStatusPill = (status: string, type: 'booking' | 'content' | 'tracking') => {
    if (type === 'booking') {
      if (status === 'Accepted' || status === 'Completed') {
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      }
      return 'bg-slate-100 text-slate-600 border-slate-200';
    }
    if (type === 'content') {
      if (status === 'Posted') {
        return 'bg-rose-50 text-rose-700 border-rose-200';
      }
      if (status === 'Approved') {
        return 'bg-purple-50 text-purple-700 border-purple-200';
      }
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    if (type === 'tracking') {
      if (status === 'Delivered') {
        return 'bg-teal-50 text-teal-700 border-teal-200';
      }
      return 'bg-blue-50 text-blue-700 border-blue-200';
    }
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  return (
    <div className="space-y-5">
      {/* 1. CREATOR RELATIONSHIP SUMMARY CARD */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs transition-all">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/60 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-rose-50 text-rose-600">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                CREATOR RELATIONSHIP
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Tổng hợp mức độ gắn bó và quan hệ hợp tác qua các chiến dịch
              </p>
            </div>
          </div>

          <CreatorRelationshipBadge status={summary.relationshipStatus} />
        </div>

        {/* 4 Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-rose-50/40 border border-rose-100/70">
            <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-rose-500" />
              Tổng số lần hợp tác
            </span>
            <div className="text-xl font-extrabold text-slate-900 mt-1">
              {summary.totalCollaborations}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              {summary.totalCollaborations > 0 ? 'Tất cả các workspace' : 'Chưa có hợp tác'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-purple-50/40 border border-purple-100/70">
            <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-500" />
              Lần gần nhất
            </span>
            <div className="text-sm sm:text-base font-bold text-slate-900 mt-1 truncate">
              {summary.lastCollaborationDate}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">Chiến dịch gần nhất</span>
          </div>

          <div className="p-3.5 rounded-xl bg-pink-50/40 border border-pink-100/70">
            <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-pink-500" />
              Campaign
            </span>
            <div className="text-xl font-extrabold text-slate-900 mt-1">
              {summary.campaignsCount}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">Chiến dịch tham gia</span>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-100/70">
            <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-emerald-600" />
              Sản phẩm
            </span>
            <div className="text-xl font-extrabold text-slate-900 mt-1">
              {summary.productsCount}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">Sản phẩm đã trải nghiệm</span>
          </div>
        </div>
      </div>

      {/* 2. PRODUCT HISTORY (SẢN PHẨM ĐÃ TỪNG HỢP TÁC) */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs">
        <div className="flex items-center justify-between border-b border-rose-100/60 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-rose-500" />
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              SẢN PHẨM ĐÃ TỪNG HỢP TÁC
            </h4>
          </div>
          <span className="text-[11px] text-slate-400">
            {products.length} sản phẩm (Đa công ty / Multi-Company)
          </span>
        </div>

        {products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {products.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-rose-50/20 border border-rose-100/70 hover:border-rose-300/80 hover:bg-white transition-all shadow-2xs group"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-xs text-slate-800 line-clamp-1 group-hover:text-rose-600 transition-colors">
                    {item.productName}
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-rose-200/70 text-rose-700">
                    {item.collaborationCount} lần
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${getCompanyBadgeClass(
                      item.companyName
                    )}`}
                  >
                    <Building2 className="w-2.5 h-2.5" />
                    {item.companyName}
                  </span>
                  <span className="text-slate-400 text-[10px]">{item.lastDate}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-400 bg-rose-50/10 rounded-xl border border-dashed border-rose-100">
            Chưa có lịch sử sản phẩm hợp tác trước đây.
          </div>
        )}
      </div>

      {/* 3. COLLABORATION HISTORY (LỊCH SỬ HỢP TÁC TABLE) */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-rose-100/60 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-rose-500" />
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              LỊCH SỬ HỢP TÁC
            </h4>
          </div>
          <span className="text-[11px] text-slate-400">
            Chi tiết các chiến dịch và kết quả xuất bản
          </span>
        </div>

        {history.length > 0 ? (
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-left text-xs border-collapse min-w-[950px]">
              <thead>
                <tr className="border-b border-rose-100/80 bg-rose-50/40 text-slate-600 text-[11px]">
                  <th className="py-2.5 px-3 font-semibold rounded-l-lg">Thời gian</th>
                  <th className="py-2.5 px-3 font-semibold">Company / Workspace</th>
                  <th className="py-2.5 px-3 font-semibold">Campaign</th>
                  <th className="py-2.5 px-3 font-semibold">Product</th>
                  <th className="py-2.5 px-3 font-semibold">Compensation Type</th>
                  <th className="py-2.5 px-2.5 font-semibold text-center">Commission</th>
                  <th className="py-2.5 px-2.5 font-semibold text-center">Booking Fee</th>
                  <th className="py-2.5 px-2 font-semibold text-center">Booking Status</th>
                  <th className="py-2.5 px-2 font-semibold text-center">Content Status</th>
                  <th className="py-2.5 px-2 font-semibold text-center">Tracking Status</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Published Link</th>
                  <th className="py-2.5 px-3 font-semibold rounded-r-lg">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/50">
                {history.map((row) => (
                  <tr key={row.id} className="hover:bg-rose-50/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                      {row.period}
                    </td>

                    {/* Company / Workspace */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${getCompanyBadgeClass(
                          row.companyName
                        )}`}
                      >
                        <Building2 className="w-2.5 h-2.5" />
                        {row.companyName}
                      </span>
                    </td>

                    {/* Campaign */}
                    <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {row.campaignName}
                    </td>

                    {/* Product */}
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap font-medium">
                      {row.productName}
                    </td>

                    {/* Compensation Type */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {row.compensationType && row.compensationType !== '—' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          {row.compensationType}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono">—</span>
                      )}
                    </td>

                    {/* Commission */}
                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      {row.commissionRate && row.commissionRate !== '—' ? (
                        <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                          {row.commissionRate}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono">—</span>
                      )}
                    </td>

                    {/* Booking Fee */}
                    <td className="py-3 px-2.5 text-center whitespace-nowrap font-mono text-[11px] text-slate-700">
                      {row.bookingFee && row.bookingFee !== '—' ? (
                        <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-[11px] border border-indigo-200">
                          {row.bookingFee}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono">—</span>
                      )}
                    </td>

                    {/* Booking Status */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border ${getStatusPill(
                          row.bookingStatus,
                          'booking'
                        )}`}
                      >
                        {row.bookingStatus}
                      </span>
                    </td>

                    {/* Content Status */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border ${getStatusPill(
                          row.contentStatus,
                          'content'
                        )}`}
                      >
                        {row.contentStatus}
                      </span>
                    </td>

                    {/* Tracking Status */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border ${getStatusPill(
                          row.trackingStatus,
                          'tracking'
                        )}`}
                      >
                        {row.trackingStatus}
                      </span>
                    </td>

                    {/* Published Link */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {row.publishedLink ? (
                        <a
                          href={row.publishedLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (onShowToast) {
                              onShowToast('Mở nội dung xuất bản', row.publishedLink, 'info');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-[11px] border border-rose-200/80 transition-colors"
                        >
                          <Video className="w-3 h-3" />
                          <span>View Content</span>
                          <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
                        </a>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>

                    {/* Note */}
                    <td className="py-3 px-3 text-slate-600 text-[11px] max-w-xs truncate" title={row.note}>
                      {row.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400 bg-rose-50/10 rounded-xl border border-dashed border-rose-100">
            Chưa có dữ liệu lịch sử hợp tác.
          </div>
        )}
      </div>
    </div>
  );
};
