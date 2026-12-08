import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  X,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Check,
  Edit2,
  AlertTriangle,
  Send,
  Eye,
  CheckCheck
} from 'lucide-react';
import { AIAgent, Creator, Company, Campaign } from '../../types';
import { currentUser } from '../../data/currentUser';

interface RunAgentModalProps {
  agent: AIAgent;
  isOpen: boolean;
  onClose: () => void;
  activeCompany: Company;
  currentCampaign?: Campaign;
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info') => void;
  onReviewActionComplete?: (agentId: string) => void;
}

export const RunAgentModal: React.FC<RunAgentModalProps> = ({
  agent,
  isOpen,
  onClose,
  activeCompany,
  currentCampaign,
  onShowToast,
  onReviewActionComplete
}) => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isProcessing, setIsProcessing] = useState<boolean>(true);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [humanApprovalState, setHumanApprovalState] = useState<'pending' | 'approved' | 'rejected' | 'editing'>('pending');
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [customRecommendation, setCustomRecommendation] = useState<string>('');

  const steps = [
    { num: 1, title: 'Đọc campaign & dữ liệu đầu vào' },
    { num: 2, title: 'Phân tích creator & chỉ số GMV' },
    { num: 3, title: 'Kiểm tra điều kiện & lọc vi phạm' },
    { num: 4, title: 'Tạo kết quả & dự thảo' },
    { num: 5, title: 'Chờ Xuân Huyền duyệt (Human-in-the-loop)' }
  ];

  // Lock body scroll while modal is active
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Animate steps execution
  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(1);
      setIsProcessing(true);
      setIsCompleted(false);
      setHumanApprovalState('pending');
      return;
    }

    let timer1: NodeJS.Timeout;
    let timer2: NodeJS.Timeout;
    let timer3: NodeJS.Timeout;
    let timer4: NodeJS.Timeout;

    setCurrentStep(1);
    setIsProcessing(true);
    setIsCompleted(false);

    timer1 = setTimeout(() => setCurrentStep(2), 600);
    timer2 = setTimeout(() => setCurrentStep(3), 1200);
    timer3 = setTimeout(() => setCurrentStep(4), 1800);
    timer4 = setTimeout(() => {
      setCurrentStep(5);
      setIsProcessing(false);
    }, 2400);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  }, [isOpen, agent.id]);

  const handleApprove = () => {
    setHumanApprovalState('approved');
    setIsCompleted(true);
    onShowToast?.(
      'Đã duyệt hành động của Agent!',
      `${agent.name}: Kết quả đã được áp dụng vào quy trình.`,
      'success'
    );
    onReviewActionComplete?.(agent.id);
  };

  const handleReject = () => {
    setHumanApprovalState('rejected');
    onShowToast?.(
      'Đã bỏ qua đề xuất!',
      `Đã hủy phiên làm việc của ${agent.name}.`,
      'info'
    );
    setTimeout(() => onClose(), 600);
  };

  if (!isOpen) return null;

  // Custom mock result based on agent type
  const getAgentOutputSummary = () => {
    if (agent.id === 'agent-discovery') {
      return {
        metric: '42 creator phù hợp',
        details: 'Tìm thấy 50 KOC • 42 KOC đạt chuẩn GMV >= 100M & AI Fit > 80% • 8 KOC bị loại do thiếu thông tin liên hệ.',
        recommendation: 'Đã sẵn sàng thêm 42 KOC vào phễu tiếp cận của chiến dịch Travel Creator September.'
      };
    }
    if (agent.id === 'agent-fit') {
      return {
        metric: 'AI Fit Score TB: 89.4%',
        details: 'Đã phân tích 42 creator: 28 creator nhóm Rất Phù Hợp, 12 creator nhóm Phù Hợp, 2 creator rủi ro lệch tệp khán giả.',
        recommendation: 'Ưu tiên gửi mẫu cho Top 5 creator có điểm Fit trên 92% (Tuấn Phượt Bụi, Linh Châu, Hiền Daily).'
      };
    }
    if (agent.id === 'agent-outreach') {
      return {
        metric: '20 kịch bản mời hợp tác',
        details: 'Đã tạo 20 tin nhắn Zalo/TikTok cá nhân hóa theo phong cách từng KOC kèm mức hoa hồng 15% và bộ sản phẩm du lịch STARGO GARDIS.',
        recommendation: 'Tin nhắn đang ở chế độ Chờ Duyệt. Không có tin nhắn nào tự động gửi ra ngoài.'
      };
    }
    if (agent.id === 'agent-followup') {
      return {
        metric: '18 creator cần follow-up',
        details: 'Phát hiện 18 KOC đã gửi tin nhắn quá 48h nhưng chưa phản hồi. Đã soạn sẵn 18 tin nhắn nhắc nhở lịch sự kèm CTA rõ ràng.',
        recommendation: 'Khung giờ gửi tốt nhất: 19:00 - 21:00 tối nay.'
      };
    }
    if (agent.id === 'agent-shipping') {
      return {
        metric: '7 creator thiếu mã vận đơn',
        details: 'Phát hiện 7 KOC Accepted nhưng bộ phận fulfillment kho chưa nhập mã vận đơn J&T Express / Viettel Post.',
        recommendation: 'Đã tạo phiếu yêu cầu đối soát gửi sang bộ phận kho để cập nhật trong 24h.'
      };
    }
    if (agent.id === 'agent-content') {
      return {
        metric: '5 creator quá hạn Air',
        details: 'Có 1 KOC trễ hạn nghiêm trọng (Nam Trần - trễ 4 ngày) và 4 KOC đến hạn đăng bài trong 48 giờ tới.',
        recommendation: 'Đề xuất gửi thông báo kiểm tra tiến độ quay/dựng video.'
      };
    }
    return {
      metric: '84% Booking Target',
      details: 'Chiến dịch đạt 42/50 Accepted KOC. Dự kiến đạt 100% mục tiêu nếu kích hoạt thêm 8 KOC từ danh sách Qualified.',
      recommendation: 'Tỷ lệ reply rate đạt 35% (vượt mục tiêu chuẩn 25%).'
    };
  };

  const output = getAgentOutputSummary();

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white rounded-2xl max-w-lg w-full max-h-[85vh] border border-rose-100 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-rose-100/80 bg-gradient-to-r from-rose-50/80 via-purple-50/40 to-pink-50/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-purple-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {agent.name}
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100/80 text-rose-800 border border-rose-200/60">
                  {isProcessing ? 'Đang chạy' : 'Đã hoàn thành phân tích'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentCampaign?.name || 'Chiến dịch Travel Creator September'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Execution Progress Steps */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center justify-between">
              <span>Tiến trình xử lý của Agent</span>
              <span className="font-mono text-rose-600">
                {currentStep}/5 bước
              </span>
            </div>

            <div className="space-y-2.5">
              {steps.map((step) => {
                const isStepDone = step.num < currentStep;
                const isStepCurrent = step.num === currentStep;

                return (
                  <div
                    key={step.num}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs transition-all ${
                      isStepDone
                        ? 'bg-emerald-50/50 border-emerald-200/70 text-emerald-800'
                        : isStepCurrent
                        ? 'bg-rose-50/70 border-rose-200 text-rose-950 font-semibold shadow-2xs ring-1 ring-rose-300/40'
                        : 'bg-slate-50/50 border-slate-100 text-slate-400'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                        isStepDone
                          ? 'bg-emerald-500 text-white'
                          : isStepCurrent
                          ? 'bg-rose-500 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isStepDone ? (
                        <Check className="w-3 h-3 stroke-[3]" />
                      ) : isStepCurrent && isProcessing ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        step.num
                      )}
                    </div>
                    <span className="flex-1">{step.title}</span>
                    {isStepDone && (
                      <span className="text-[10px] font-semibold text-emerald-600">
                        Xong
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Result Card when reached Step 5 */}
          {!isProcessing && (
            <div className="rounded-2xl border border-purple-200/80 bg-gradient-to-br from-purple-50/50 via-rose-50/40 to-white p-4 space-y-3 animate-in fade-in-50 duration-300 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  Kết quả Agent đề xuất
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                  {output.metric}
                </span>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">
                {output.details}
              </p>

              {isEditing ? (
                <div className="space-y-1.5 p-3 rounded-xl bg-white border border-rose-200">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                    <span>Nội dung khuyến nghị / kịch bản:</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {(customRecommendation || output.recommendation).length} ký tự
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={customRecommendation || output.recommendation}
                    onChange={(e) => setCustomRecommendation(e.target.value)}
                    className="w-full text-xs font-sans rounded-xl border border-slate-200 p-2.5 text-slate-800 focus:border-rose-400 focus:ring-1 focus:ring-rose-200 outline-none transition-all"
                  />
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-white border border-rose-100 text-[11px] text-slate-600">
                  <strong className="text-rose-700 font-semibold">Khuyến nghị AI:</strong>{' '}
                  {customRecommendation || output.recommendation}
                </div>
              )}

              {/* Human-in-the-loop Guard Banner */}
              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <div className="font-bold flex items-center gap-1">
                    <span>Chờ {currentUser.name} duyệt</span>
                    <span className="text-[10px] font-normal text-amber-700">(Human-in-the-loop)</span>
                  </div>
                  <p className="text-[11px] text-amber-800/90 mt-0.5 leading-snug">
                    Agent không tự động gửi tin nhắn hoặc thay đổi trạng thái đối tác khi chưa có sự xác nhận của bạn.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-rose-100 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Đóng
          </button>

          {!isProcessing ? (
            isEditing ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    onShowToast?.('Đã lưu kịch bản', 'Nội dung đề xuất đã được cập nhật thành công.', 'success');
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  Lưu thay đổi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    handleApprove();
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Lưu & Duyệt</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleReject}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Bỏ qua
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomRecommendation(customRecommendation || output.recommendation);
                    setIsEditing(true);
                  }}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Chỉnh sửa</span>
                </button>
                <button
                  onClick={handleApprove}
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Duyệt & Áp dụng</span>
                </button>
              </div>
            )
          ) : (
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
              <span>Đang tính toán...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
