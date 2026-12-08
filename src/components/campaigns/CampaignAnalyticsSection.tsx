import React, { useState } from 'react';
import {
  Send,
  MessageSquare,
  CheckCircle,
  Video,
  DollarSign,
  ShoppingCart,
  TrendingUp,
  Percent,
  BarChart3,
  Edit3,
  X,
  HelpCircle,
  CheckCircle2,
  Info
} from 'lucide-react';
import { Campaign } from '../../types';

interface CampaignAnalyticsSectionProps {
  campaign: Campaign;
  onUpdateCampaignSales?: (updatedSales: {
    hasSalesData: boolean;
    gmv?: string;
    orders?: number;
    revenue?: string;
    roi?: string;
    conversionRate?: string;
  }) => void;
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const CampaignAnalyticsSection: React.FC<CampaignAnalyticsSectionProps> = ({
  campaign,
  onUpdateCampaignSales,
  onShowToast
}) => {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Determine if sales data is available
  const hasSalesData = Boolean(
    campaign.hasSalesData ||
    campaign.salesPerformance?.gmv ||
    campaign.salesPerformance?.orders ||
    campaign.salesPerformance?.revenue ||
    campaign.salesPerformance?.roi
  );

  // Booking Performance metrics calculation
  const qualified = campaign.qualifiedCount ?? 185;
  const contacted = campaign.contactedCount;
  const replied = campaign.repliedCount ?? 68;
  const accepted = campaign.acceptedCount ?? 42;
  const posted = campaign.postedCount;

  const contactRate = campaign.bookingPerformance?.contactRate ?? (
    qualified > 0 ? Number(((contacted / qualified) * 100).toFixed(1)) : 0
  );
  const replyRate = campaign.bookingPerformance?.replyRate ?? (
    contacted > 0 ? Number(((replied / contacted) * 100).toFixed(1)) : campaign.replyRate
  );
  const acceptanceRate = campaign.bookingPerformance?.acceptedRate ?? (
    replied > 0 ? Number(((accepted / replied) * 100).toFixed(1)) : campaign.acceptedRate
  );
  const postCompletionRate = campaign.bookingPerformance?.postCompletionRate ?? (
    accepted > 0 ? Number(((posted / accepted) * 100).toFixed(1)) : 0
  );

  // Sales Performance values (Optional)
  const salesGmv = campaign.salesPerformance?.gmvDisplay || campaign.salesPerformance?.gmv || campaign.gmvDisplay || (campaign.gmvGenerated ? `₫${(campaign.gmvGenerated / 1000000000).toFixed(1)}B` : undefined);
  const salesOrders = campaign.salesPerformance?.orders;
  const salesRevenue = campaign.salesPerformance?.revenueDisplay || campaign.salesPerformance?.revenue || salesGmv;
  const salesRoi = campaign.salesPerformance?.roi;
  const salesConversion = campaign.salesPerformance?.conversionRate || campaign.salesPerformance?.conversion_rate;

  // Form states for modal
  const [formGmv, setFormGmv] = useState(salesGmv ? String(salesGmv) : '');
  const [formOrders, setFormOrders] = useState(salesOrders !== undefined ? String(salesOrders) : '');
  const [formRevenue, setFormRevenue] = useState(salesRevenue ? String(salesRevenue) : '');
  const [formRoi, setFormRoi] = useState(salesRoi ? String(salesRoi) : '');
  const [formConversion, setFormConversion] = useState(salesConversion ? String(salesConversion) : '');

  const handleOpenModal = () => {
    setFormGmv(salesGmv ? String(salesGmv) : '');
    setFormOrders(salesOrders !== undefined ? String(salesOrders) : '');
    setFormRevenue(salesRevenue ? String(salesRevenue) : '');
    setFormRoi(salesRoi ? String(salesRoi) : '');
    setFormConversion(salesConversion ? String(salesConversion) : '');
    setIsEditModalOpen(true);
  };

  const handleSaveSales = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdateCampaignSales) {
      onUpdateCampaignSales({
        hasSalesData: true,
        gmv: formGmv.trim() || undefined,
        orders: formOrders.trim() ? Number(formOrders) : undefined,
        revenue: formRevenue.trim() || undefined,
        roi: formRoi.trim() || undefined,
        conversionRate: formConversion.trim() || undefined
      });
    }
    setIsEditModalOpen(false);
    if (onShowToast) {
      onShowToast('Đã lưu dữ liệu bán hàng!', 'Các chỉ số Sales Performance đã được cập nhật cho chiến dịch.', 'success');
    }
  };

  const handleClearSales = () => {
    if (onUpdateCampaignSales) {
      onUpdateCampaignSales({
        hasSalesData: false
      });
    }
    setIsEditModalOpen(false);
    if (onShowToast) {
      onShowToast('Đã chuyển về trạng thái mặc định', 'Chưa có dữ liệu bán hàng cho chiến dịch này.', 'info');
    }
  };

  return (
    <div id="campaign-analytics-section" className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900 tracking-tight uppercase">
              CAMPAIGN ANALYTICS
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              {campaign.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Báo cáo phân tách thành 2 nhóm: <strong>Booking Performance</strong> (quy trình tiếp cận) và <strong>Sales Performance</strong> (hiệu suất bán hàng tùy chọn).
          </p>
        </div>

        {/* Database readiness indicator */}
        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Database Ready: gmv, orders, revenue, conversion_rate, roi</span>
        </div>
      </div>

      {/* ========================================================= */}
      {/* NHÓM 1: BOOKING PERFORMANCE */}
      {/* Contact Rate, Reply Rate, Acceptance Rate, Post Completion Rate */}
      {/* ========================================================= */}
      <div id="booking-performance-group" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                1. BOOKING PERFORMANCE (HIỆU SUẤT TIẾP CẬN KOC)
              </h3>
              <p className="text-[11px] text-slate-400">
                Đo lường từng nấc thang chuyển đổi trong quy trình booking từ Qualified đến Posted.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-slate-500 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
            Luôn khả dụng (Core)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Contact Rate */}
          <div className="p-4 rounded-xl bg-indigo-50/40 border border-indigo-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-indigo-900 mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider">Contact Rate</span>
                <div className="p-1 rounded bg-indigo-100 text-indigo-700">
                  <Send className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-2xl font-black text-indigo-700">{contactRate}%</div>
              <p className="text-[11px] text-slate-500 mt-1">
                Tỷ lệ tiếp cận: <strong>{contacted}</strong> đã liên hệ / <strong>{qualified}</strong> qualified
              </p>
            </div>
            <div className="mt-3 w-full bg-indigo-100/70 h-2 rounded-full overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(contactRate, 100)}%` }}
              />
            </div>
          </div>

          {/* 2. Reply Rate */}
          <div className="p-4 rounded-xl bg-purple-50/40 border border-purple-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-purple-900 mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider">Reply Rate</span>
                <div className="p-1 rounded bg-purple-100 text-purple-700">
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-2xl font-black text-purple-700">{replyRate}%</div>
              <p className="text-[11px] text-slate-500 mt-1">
                Tỷ lệ phản hồi: <strong>{replied}</strong> phản hồi / <strong>{contacted}</strong> đã liên hệ
              </p>
            </div>
            <div className="mt-3 w-full bg-purple-100/70 h-2 rounded-full overflow-hidden">
              <div
                className="bg-purple-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(replyRate, 100)}%` }}
              />
            </div>
          </div>

          {/* 3. Acceptance Rate */}
          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-emerald-900 mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider">Acceptance Rate</span>
                <div className="p-1 rounded bg-emerald-100 text-emerald-700">
                  <CheckCircle className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-700">{acceptanceRate}%</div>
              <p className="text-[11px] text-slate-500 mt-1">
                Tỷ lệ đồng ý: <strong>{accepted}</strong> đồng ý / <strong>{replied}</strong> đã phản hồi
              </p>
            </div>
            <div className="mt-3 w-full bg-emerald-100/70 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(acceptanceRate, 100)}%` }}
              />
            </div>
          </div>

          {/* 4. Post Completion Rate */}
          <div className="p-4 rounded-xl bg-teal-50/40 border border-teal-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-teal-900 mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider">Post Completion Rate</span>
                <div className="p-1 rounded bg-teal-100 text-teal-700">
                  <Video className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-2xl font-black text-teal-700">{postCompletionRate}%</div>
              <p className="text-[11px] text-slate-500 mt-1">
                Tỷ lệ hoàn thành: <strong>{posted}</strong> đã đăng / <strong>{accepted}</strong> đã nhận mẫu
              </p>
            </div>
            <div className="mt-3 w-full bg-teal-100/70 h-2 rounded-full overflow-hidden">
              <div
                className="bg-teal-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(postCompletionRate, 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* NHÓM 2: SALES PERFORMANCE (OPTIONAL METRICS) */}
      {/* GMV, Orders, Revenue, ROI */}
      {/* Sales Performance chỉ hiển thị khi có dữ liệu. */}
      {/* Nếu chưa có: "Chưa có dữ liệu bán hàng cho chiến dịch này." */}
      {/* ========================================================= */}
      <div id="sales-performance-group" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  2. SALES PERFORMANCE (HIỆU SUẤT BÁN HÀNG TÙY CHỌN)
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  Optional Metrics
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Chỉ số hiệu quả thương mại từ video (GMV, Orders, Revenue, ROI) – Chỉ hiển thị khi doanh nghiệp có dữ liệu đo lường.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasSalesData ? (
              <button
                type="button"
                onClick={handleOpenModal}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Chỉnh sửa số liệu bán hàng</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenModal}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors"
              >
                <span>+ Nhập số liệu bán hàng (Optional)</span>
              </button>
            )}
          </div>
        </div>

        {/* Display logic: If NO sales data, display the exact requested message */}
        {!hasSalesData ? (
          <div className="p-8 text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200 space-y-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-700">
                Chưa có dữ liệu bán hàng cho chiến dịch này.
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Doanh nghiệp có thể sử dụng hệ thống thuần túy cho quy trình Booking KOC mà không cần theo dõi doanh số. Nếu có dữ liệu GMV hoặc Orders, bạn có thể bổ sung bất kỳ lúc nào.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={handleOpenModal}
                className="px-3.5 py-1.5 text-xs font-semibold text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg shadow-2xs transition-colors"
              >
                + Nhập số liệu bán hàng cho chiến dịch
              </button>
            </div>
          </div>
        ) : (
          /* When sales data exists, display GMV, Orders, Revenue, ROI */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. GMV */}
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">GMV</span>
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {salesGmv || 'Chưa có dữ liệu'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Tổng giá trị hàng hóa phát sinh từ video KOC
                </p>
              </div>
            </div>

            {/* 2. Orders */}
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">Orders</span>
                  <ShoppingCart className="w-3.5 h-3.5 text-indigo-600" />
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {salesOrders !== undefined ? `${salesOrders} đơn` : 'Chưa có dữ liệu'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Số lượng đơn hàng thành công qua link affiliate / giỏ hàng
                </p>
              </div>
            </div>

            {/* 3. Revenue */}
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">Revenue</span>
                  <DollarSign className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {salesRevenue || 'Chưa có dữ liệu'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Doanh thu thực nhận sau khi trừ chiết khấu & hủy đơn
                </p>
              </div>
            </div>

            {/* 4. ROI */}
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider">ROI</span>
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-2xl font-black text-emerald-700">
                  {salesRoi || 'Chưa có dữ liệu'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Hiệu quả đầu tư trên chi phí sản phẩm mẫu & hoa hồng
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Nhập / Sửa số liệu bán hàng */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in-50">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Nhập số liệu Sales Performance
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Các chỉ số này là <strong>Optional</strong>, không bắt buộc. Bạn có thể xóa bất cứ lúc nào để hệ thống quay về hiển thị <em>&quot;Chưa có dữ liệu bán hàng cho chiến dịch này&quot;</em>.
            </p>

            <form onSubmit={handleSaveSales} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  GMV
                </label>
                <input
                  type="text"
                  value={formGmv}
                  onChange={(e) => setFormGmv(e.target.value)}
                  placeholder="Ví dụ: ₫1.2B hoặc ₫450M"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Orders (Số đơn hàng)
                </label>
                <input
                  type="number"
                  value={formOrders}
                  onChange={(e) => setFormOrders(e.target.value)}
                  placeholder="Ví dụ: 320"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Revenue (Doanh thu)
                </label>
                <input
                  type="text"
                  value={formRevenue}
                  onChange={(e) => setFormRevenue(e.target.value)}
                  placeholder="Ví dụ: ₫1.2B"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    ROI
                  </label>
                  <input
                    type="text"
                    value={formRoi}
                    onChange={(e) => setFormRoi(e.target.value)}
                    placeholder="Ví dụ: 4.8x"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Conversion Rate
                  </label>
                  <input
                    type="text"
                    value={formConversion}
                    onChange={(e) => setFormConversion(e.target.value)}
                    placeholder="Ví dụ: 5.6%"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleClearSales}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                >
                  Xóa dữ liệu bán hàng
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="px-3.5 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors"
                  >
                    Lưu số liệu
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
