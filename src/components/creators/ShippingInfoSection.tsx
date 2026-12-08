import React, { useState } from 'react';
import { Truck, Copy, Check, Clock, CheckCircle2, AlertCircle, Edit3, X } from 'lucide-react';
import { ShippingInfo, CreatorStatus } from '../../types';

interface ShippingInfoSectionProps {
  shippingInfo?: ShippingInfo;
  creatorStatus: CreatorStatus;
  onUpdateShipping: (info: ShippingInfo) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const ShippingInfoSection: React.FC<ShippingInfoSectionProps> = ({
  shippingInfo,
  creatorStatus,
  onUpdateShipping,
  onShowToast
}) => {
  const [isCopied, setIsCopied] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Default state for form
  const [carrier, setCarrier] = useState(shippingInfo?.carrier || 'J&T Express');
  const [trackingCode, setTrackingCode] = useState(shippingInfo?.trackingCode || '849201384729');
  const [status, setStatus] = useState<ShippingInfo['status']>(shippingInfo?.status || 'has_tracking');
  const [updatedDate, setUpdatedDate] = useState(shippingInfo?.updatedDate || '21/09/2026');
  const [receivedDate, setReceivedDate] = useState(shippingInfo?.receivedDate || '');
  const [notes, setNotes] = useState(
    shippingInfo?.notes || 'Mã vận đơn do bộ phận fulfillment cung cấp. Sản phẩm: Set trải nghiệm 1 combo.'
  );

  const handleCopyTracking = (code: string) => {
    navigator.clipboard?.writeText(code);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
    onShowToast('Đã sao chép mã vận đơn!', code, 'success');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ShippingInfo = {
      carrier,
      trackingCode,
      status,
      updatedDate,
      receivedDate: receivedDate || undefined,
      notes
    };
    onUpdateShipping(updated);
    setIsModalOpen(false);
    onShowToast('Đã cập nhật thông tin vận chuyển!', `Mã vận đơn ${trackingCode} (${carrier})`, 'success');
  };

  const getStatusBadge = (st?: ShippingInfo['status']) => {
    switch (st) {
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Đã giao hàng
          </span>
        );
      case 'shipping':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Truck className="w-3 h-3 text-blue-600" />
            Đang vận chuyển
          </span>
        );
      case 'has_tracking':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
            <Check className="w-3 h-3 text-teal-600" />
            Đã có mã vận đơn
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <Clock className="w-3 h-3 text-slate-400" />
            Chưa có mã vận đơn
          </span>
        );
    }
  };

  // Timeline step statuses
  const currentStep = (() => {
    if (creatorStatus === 'posted' || creatorStatus === 'completed') return 5;
    if (shippingInfo?.status === 'delivered') return 3;
    if (shippingInfo?.trackingCode) return 2;
    return 1;
  })();

  const timelineSteps = [
    { step: 1, label: 'Đồng ý (Accepted)', done: currentStep >= 1 },
    { step: 2, label: 'Cập nhật mã vận đơn', done: currentStep >= 2 },
    { step: 3, label: 'Đã nhận hàng', done: currentStep >= 3 },
    { step: 4, label: 'Đang làm nội dung', done: currentStep >= 4 },
    { step: 5, label: 'Đã đăng bài (Posted)', done: currentStep >= 5 }
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                THÔNG TIN VẬN CHUYỂN
              </h3>
              {getStatusBadge(shippingInfo?.status)}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Bộ phận gửi hàng phụ trách đóng gói & cung cấp mã vận đơn. Bạn theo dõi tiến độ tại đây.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200/80 rounded-lg shadow-2xs transition-colors"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Cập nhật mã vận đơn</span>
        </button>
      </div>

      {/* Mini Visual Timeline */}
      <div className="p-3 bg-slate-50/70 rounded-xl border border-slate-100">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
          Tiến độ giao nhận & Đăng bài
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {timelineSteps.map((s, idx) => (
            <div key={idx} className="flex flex-col items-start gap-1">
              <div className="flex items-center gap-1.5 w-full">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    s.done
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {s.done ? <Check className="w-3 h-3" /> : s.step}
                </div>
                <div
                  className={`flex-1 h-1 rounded-full ${
                    s.done ? 'bg-teal-500' : 'bg-slate-200'
                  }`}
                />
              </div>
              <span
                className={`text-[10px] leading-tight ${
                  s.done ? 'font-semibold text-slate-800' : 'text-slate-400'
                }`}
              >
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Carrier */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Đơn vị vận chuyển (Carrier)
          </div>
          <div className="text-xs font-bold text-slate-900 mt-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>{shippingInfo?.carrier || 'Chưa cập nhật'}</span>
          </div>
        </div>

        {/* Tracking Code */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center justify-between">
            <span>Mã vận đơn (Tracking Code)</span>
            {shippingInfo?.trackingCode && (
              <span className="text-[10px] text-indigo-600 font-semibold cursor-pointer" onClick={() => handleCopyTracking(shippingInfo.trackingCode)}>
                {isCopied ? 'Đã chép' : 'Sao chép'}
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-indigo-700">
              {shippingInfo?.trackingCode || 'Chưa có mã vận đơn'}
            </span>
            {shippingInfo?.trackingCode && (
              <button
                onClick={() => handleCopyTracking(shippingInfo.trackingCode)}
                className="p-1 rounded hover:bg-slate-200/60 text-slate-400 hover:text-slate-700"
                title="Sao chép mã vận đơn"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Dates */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Ngày cập nhật / Giao
          </div>
          <div className="text-xs font-semibold text-slate-800 mt-1">
            <span>Cập nhật: {shippingInfo?.updatedDate || '—'}</span>
            {shippingInfo?.receivedDate && (
              <div className="text-[11px] text-emerald-700 font-medium">
                Đã giao: {shippingInfo.receivedDate}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Shipping Note */}
      {shippingInfo?.notes && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2 text-xs text-slate-600">
          <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-slate-800 font-semibold">Ghi chú vận chuyển: </strong>
            <span>{shippingInfo.notes}</span>
          </div>
        </div>
      )}

      {/* Modal: Cập nhật mã vận đơn */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in-50">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Cập nhật thông tin vận chuyển
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Đơn vị vận chuyển (Carrier)
                </label>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="J&T Express">J&T Express</option>
                  <option value="Giao Hàng Tiết Kiệm (GHTK)">Giao Hàng Tiết Kiệm (GHTK)</option>
                  <option value="Viettel Post">Viettel Post</option>
                  <option value="VNPost (Bưu Điện Việt Nam)">VNPost (Bưu Điện Việt Nam)</option>
                  <option value="Shopee Xpress (SPX)">Shopee Xpress (SPX)</option>
                  <option value="AhaMove / GrabExpress">AhaMove / GrabExpress</option>
                  <option value="Khác">Đơn vị vận chuyển khác</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Mã vận đơn (Tracking Code)
                </label>
                <input
                  type="text"
                  required
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  placeholder="Ví dụ: 849201384729 hoặc VNPOST-99210"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Trạng thái vận chuyển
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="has_tracking">Đã có mã vận đơn</option>
                    <option value="shipping">Đang vận chuyển</option>
                    <option value="delivered">Đã giao hàng thành công</option>
                    <option value="no_tracking">Chưa có mã</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Ngày cập nhật mã
                  </label>
                  <input
                    type="text"
                    value={updatedDate}
                    onChange={(e) => setUpdatedDate(e.target.value)}
                    placeholder="21/09/2026"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Ngày creator nhận hàng (nếu có)
                </label>
                <input
                  type="text"
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                  placeholder="Ví dụ: 23/09/2026 (hoặc để trống nếu đang vận chuyển)"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Ghi chú cho bộ phận / Team
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ví dụ: Mã vận đơn do bộ phận fulfillment cung cấp. Sản phẩm: Balo du lịch 40L chống nước."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
                >
                  Lưu thông tin vận chuyển
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
