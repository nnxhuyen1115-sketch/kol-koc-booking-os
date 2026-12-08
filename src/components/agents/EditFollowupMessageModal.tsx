import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Sparkles,
  User,
  Radio,
  Send,
  Check,
  CheckCircle2,
  Calendar,
  Package,
  Layers,
  RotateCcw,
  Copy,
  MessageSquare
} from 'lucide-react';
import { PendingHumanReviewTask } from '../../data/mockAgents';

export interface CreatorFollowupItem {
  id: string;
  creatorName: string;
  username: string;
  avatar: string;
  platform: string;
  channel: string;
  proposedAction: string;
  messageDraft?: string;
  originalDraft?: string;
}

interface EditFollowupMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: PendingHumanReviewTask | null;
  selectedItemId?: string;
  campaignName?: string;
  productName?: string;
  onSave: (taskId: string, itemId: string, newMessage: string) => void;
  onSaveAndApprove: (taskId: string, itemId: string, newMessage: string) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const EditFollowupMessageModal: React.FC<EditFollowupMessageModalProps> = ({
  isOpen,
  onClose,
  task,
  selectedItemId,
  campaignName = 'Travel Creator September - STARGO GARDIS',
  productName = 'Vali Du Lịch STARGO GARDIS 24',
  onSave,
  onSaveAndApprove,
  onShowToast
}) => {
  const [activeItemId, setActiveItemId] = useState<string>('');
  const [messagesMap, setMessagesMap] = useState<Record<string, string>>({});
  const [originalMap, setOriginalMap] = useState<Record<string, string>>({});

  // Initialize state when task or modal opens
  useEffect(() => {
    if (!isOpen || !task) return;

    const initialMsgs: Record<string, string> = {};
    const originals: Record<string, string> = {};

    task.previewItems.forEach((item) => {
      const draft = item.messageDraft || '';
      initialMsgs[item.id] = draft;
      originals[item.id] = draft;
    });

    setMessagesMap(initialMsgs);
    setOriginalMap(originals);

    // Set active item ID
    if (selectedItemId && task.previewItems.some((i) => i.id === selectedItemId)) {
      setActiveItemId(selectedItemId);
    } else if (task.previewItems.length > 0) {
      setActiveItemId(task.previewItems[0].id);
    }
  }, [isOpen, task, selectedItemId]);

  // Lock body scroll
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // Escape key support
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !task) return null;

  const currentItem = task.previewItems.find((i) => i.id === activeItemId) || task.previewItems[0];
  const currentMessage = currentItem ? (messagesMap[currentItem.id] ?? currentItem.messageDraft ?? '') : '';
  const originalMessage = currentItem ? (originalMap[currentItem.id] ?? currentItem.messageDraft ?? '') : '';

  const handleMessageChange = (newVal: string) => {
    if (!currentItem) return;
    setMessagesMap((prev) => ({
      ...prev,
      [currentItem.id]: newVal
    }));
  };

  const handleResetToOriginal = () => {
    if (!currentItem) return;
    handleMessageChange(originalMessage);
    onShowToast('Đã khôi phục', 'Nội dung tin nhắn đã được đặt lại về bản dự thảo gốc của AI.', 'info');
  };

  const handleSaveOnly = () => {
    if (!currentItem) return;
    onSave(task.id, currentItem.id, currentMessage);
    onClose();
  };

  const handleSaveAndApproveClick = () => {
    if (!currentItem) return;
    onSaveAndApprove(task.id, currentItem.id, currentMessage);
    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white rounded-3xl shadow-2xl border border-rose-100/90 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-rose-100/80 bg-gradient-to-r from-rose-50/80 via-pink-50/40 to-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Chỉnh Sửa Kịch Bản Follow-Up
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  {task.agentName}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Tùy chỉnh thông điệp nhắc nhở trước khi gửi cho từng creator
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Main Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          
          {/* Multiple Creators Selector (Requirement 5) */}
          {task.previewItems.length > 1 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>Chọn Creator cần chỉnh sửa ({task.previewItems.length} KOC trong đề xuất):</span>
                <span className="text-slate-400">Click để chuyển nội dung riêng từng người</span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {task.previewItems.map((item) => {
                  const isActive = item.id === currentItem?.id;
                  const isModified = (messagesMap[item.id] ?? item.messageDraft) !== (originalMap[item.id] ?? item.messageDraft);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveItemId(item.id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left transition-all shrink-0 cursor-pointer ${
                        isActive
                          ? 'border-rose-500 bg-rose-50/80 text-rose-950 font-bold shadow-xs ring-1 ring-rose-200'
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <img
                        src={item.avatar}
                        alt={item.creatorName}
                        className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <span className="truncate max-w-[100px]">{item.creatorName}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 font-mono text-slate-500">
                        {item.channel}
                      </span>
                      {isModified && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title="Đã chỉnh sửa" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Context Details Card (Requirement 2: Creator, Channel, Campaign, Product) */}
          {currentItem && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Creator info */}
                <div className="flex items-center gap-3">
                  <img
                    src={currentItem.avatar}
                    alt={currentItem.creatorName}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-xs"
                  />
                  <div>
                    <div className="text-[11px] text-slate-400 font-medium">Creator:</div>
                    <div className="font-bold text-slate-800 text-sm">{currentItem.creatorName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">@{currentItem.username}</div>
                  </div>
                </div>

                {/* Channel & Platform */}
                <div>
                  <div className="text-[11px] text-slate-400 font-medium">Kênh gửi (Channel):</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-bold text-slate-800 text-xs px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 inline-flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                      {currentItem.channel}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      ({currentItem.platform})
                    </span>
                  </div>
                </div>

                {/* Campaign */}
                <div>
                  <div className="text-[11px] text-slate-400 font-medium">Chiến dịch (Campaign):</div>
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                    <Calendar className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span className="truncate">{campaignName}</span>
                  </div>
                </div>

                {/* Product */}
                <div>
                  <div className="text-[11px] text-slate-400 font-medium">Sản phẩm (Product):</div>
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5 truncate">
                    <Package className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    <span className="truncate">{productName}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Original AI Message Reference */}
          {originalMessage && (
            <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 text-slate-700 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-purple-900 font-bold">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-600" />
                  Original AI Message (Bản AI dự thảo ban đầu):
                </span>
                {currentMessage !== originalMessage && (
                  <button
                    type="button"
                    onClick={handleResetToOriginal}
                    className="text-[10px] text-purple-700 hover:text-purple-900 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Khôi phục bản gốc
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600 italic bg-white/70 p-2 rounded-lg border border-purple-100/60 leading-relaxed font-sans">
                "{originalMessage}"
              </p>
            </div>
          )}

          {/* Textarea Editable Message (Requirement 2) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="followup-textarea" className="text-xs font-bold text-slate-800">
                Nội dung tin nhắn <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                {currentMessage.length} ký tự
              </span>
            </div>
            <textarea
              id="followup-textarea"
              rows={5}
              value={currentMessage}
              onChange={(e) => handleMessageChange(e.target.value)}
              placeholder="Nhập nội dung tin nhắn tiếp cận hoặc chỉnh sửa văn phong theo ý bạn..."
              className="w-full text-xs font-sans rounded-2xl border border-slate-200 bg-white p-3.5 text-slate-800 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 outline-none transition-all resize-y leading-relaxed shadow-xs"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span>Gợi ý: Giữ văn phong lịch sự, thân thiện, nhắc ngắn gọn về quyền lợi sản phẩm.</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(currentMessage);
                  onShowToast('Đã sao chép', 'Nội dung tin nhắn đã được lưu vào clipboard.', 'info');
                }}
                className="text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                Sao chép
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions (Requirement 3: Hủy, Lưu thay đổi, Lưu & Duyệt) */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Hủy
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveOnly}
              className="px-4 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              Lưu thay đổi
            </button>

            <button
              type="button"
              onClick={handleSaveAndApproveClick}
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 rounded-xl shadow-xs shadow-emerald-200/50 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Lưu & Duyệt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
