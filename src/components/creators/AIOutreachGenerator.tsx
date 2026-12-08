import React, { useState } from 'react';
import { Sparkles, Copy, Check, Edit2, RefreshCw, Send, ExternalLink, CheckCircle } from 'lucide-react';
import { Creator, Company } from '../../types';
import { currentUser } from '../../data/currentUser';

interface AIOutreachGeneratorProps {
  creator: Creator;
  activeCompany: Company;
  onMarkSent: (creatorId: string) => void;
  onCopyMessage: (text: string) => void;
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const AIOutreachGenerator: React.FC<AIOutreachGeneratorProps> = ({
  creator,
  activeCompany,
  onMarkSent,
  onCopyMessage,
  onShowToast
}) => {
  const [activeChannel, setActiveChannel] = useState<'Zalo' | 'TikTok' | 'Email'>('Zalo');
  const [isEditing, setIsEditing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Template message variations based on channel
  const [messages, setMessages] = useState<Record<'Zalo' | 'TikTok' | 'Email', string>>({
    Zalo: `Chào bạn ${creator.fullName},

Mình là ${currentUser.name} từ ${activeCompany.name}.

Mình rất thích những nội dung ${creator.niche.toLowerCase()} và khám phá của bạn, đặc biệt là cách bạn chia sẻ trải nghiệm rất tự nhiên và gần gũi.

Hiện bên mình đang triển khai một chiến dịch dành cho nhóm sản phẩm ${creator.niche === 'Beauty' ? 'chăm sóc da thuần chay' : creator.niche === 'Home & Living' ? 'decor không gian sống' : 'du lịch khám phá'} và thấy phong cách của bạn khá phù hợp.

Bên mình muốn gửi sản phẩm để bạn trải nghiệm và trao đổi thêm về cơ hội hợp tác nhé.

Nếu bạn quan tâm mình có thể gửi thông tin chi tiết qua đây nha.

Cảm ơn bạn!`,
    TikTok: `Chào ${creator.fullName}! ${currentUser.name} từ ${activeCompany.name} đây ạ. Team mình siêu mê video ${creator.niche.toLowerCase()} vừa rồi của bạn! Bên mình đang có campaign mới rất hợp gu bạn và muốn gửi tặng bạn 1 set sản phẩm trải nghiệm kèm deal hợp tác hấp dẫn. Bạn check DM hoặc cho mình xin Zalo để trao đổi nhanh nhé! ✨`,
    Email: `Kính gửi bạn ${creator.fullName},

Tôi là ${currentUser.name}, ${currentUser.title || 'Quản lý Booking Creator'} tại ${activeCompany.name}.

Theo dõi kênh của bạn tại ${creator.username}, chúng tôi rất ấn tượng với nội dung chân thật và sự tương tác tích cực từ cộng đồng của bạn.

Hiện tại, ${activeCompany.name} đang triển khai chiến dịch trọng điểm và mong muốn mời bạn hợp tác với vai trò KOC trải nghiệm dòng sản phẩm mới.

Quyền lợi dành cho bạn:
1. Nhận bộ sản phẩm trải nghiệm miễn phí trị giá cao.
2. Hoa hồng affiliate cạnh tranh cùng phí booking video thỏa thuận.

Rất mong có cơ hội trao đổi chi tiết hơn cùng bạn.

Trân trọng,
${currentUser.name}
${currentUser.title || 'KOL/KOC Booking Manager'} - ${activeCompany.name}`
  });

  const currentMessage = messages[activeChannel];

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessages({
      ...messages,
      [activeChannel]: e.target.value
    });
  };

  const handleRegenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      const variations = [
        `Chào ${creator.fullName}! ${currentUser.name} từ ${activeCompany.name} nhắn bạn nè. Bên mình vừa xem qua kênh của bạn và cực kỳ thích năng lượng trẻ trung của bạn. Bên mình có bộ sản phẩm mới muốn gửi tặng bạn trải nghiệm thực tế trong tuần này. Nếu bạn thấy hợp gu, mình trao đổi chi tiết qua Zalo nhé!`,
        `Hi ${creator.fullName}, mình là ${currentUser.name} từ ${activeCompany.name}. Theo dõi hành trình sáng tạo của bạn đã lâu, team mình rất muốn đồng hành cùng bạn trong chiến dịch mới này với chính sách hoa hồng & quà tặng siêu hấp dẫn. Rất mong nhận được phản hồi từ bạn!`,
        `Chào bạn ${creator.fullName}, mình là ${currentUser.name} đại diện thương hiệu ${activeCompany.name}. Phong cách chia sẻ chân thực của bạn là chính xác những gì bên mình đang tìm kiếm cho đợt review sản phẩm này. Bên mình xin phép gửi tặng bạn 1 combo dùng thử để trải nghiệm nhé!`
      ];
      const randomVar = variations[Math.floor(Math.random() * variations.length)];
      setMessages((prev) => ({
        ...prev,
        [activeChannel]: randomVar
      }));
    }, 450);
  };

  const handleCopy = () => {
    onCopyMessage(currentMessage);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleOpenSimulate = () => {
    const contactMethod = activeChannel;
    if (onShowToast) {
      onShowToast(`Đang mở kết nối qua kênh ${contactMethod}`, `Chuyển tiếp trực tiếp tới @${creator.username}`, 'info');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-rose-100/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-xs">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              TIN NHẮN GỢI Ý (AI OUTREACH)
            </h3>
            <span className="text-[11px] text-slate-400">Tạo tin nhắn cá nhân hóa tức thì</span>
          </div>
        </div>

        <button
          onClick={handleRegenerate}
          disabled={isGenerating}
          className="text-xs text-rose-600 hover:text-rose-800 font-medium flex items-center gap-1 hover:bg-rose-50 px-2 py-1 rounded-md transition-colors"
          title="Tạo lại biến thể khác"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          <span>Tạo lại</span>
        </button>
      </div>

      {/* Channel Tabs */}
      <div className="flex items-center gap-1 p-1 bg-rose-50/40 border border-rose-100/70 rounded-xl">
        {(['Zalo', 'TikTok', 'Email'] as const).map((channel) => (
          <button
            key={channel}
            onClick={() => setActiveChannel(channel)}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
              activeChannel === channel
                ? 'bg-white text-rose-700 shadow-xs font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {channel}
          </button>
        ))}
      </div>

      {/* Message Content Body */}
      <div className="relative">
        {isEditing ? (
          <textarea
            value={currentMessage}
            onChange={handleTextChange}
            rows={8}
            className="w-full text-xs text-slate-700 bg-rose-50/20 border border-rose-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-rose-500/20 leading-relaxed font-sans"
          />
        ) : (
          <div className="text-xs text-slate-700 bg-rose-50/10 border border-rose-100 rounded-xl p-3 whitespace-pre-line leading-relaxed min-h-[160px] select-text">
            {currentMessage}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Lưu chỉnh sửa' : 'Chỉnh sửa'}</span>
          </button>

          <button
            onClick={handleCopy}
            className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/70 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isCopied ? 'Đã sao chép' : 'Sao chép'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenSimulate}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Mở {activeChannel}</span>
          </button>

          <button
            onClick={() => onMarkSent(creator.id)}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl flex items-center gap-1.5 shadow-xs shadow-rose-200/50 transition-all"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Đánh dấu đã gửi</span>
          </button>
        </div>
      </div>
    </div>
  );
};
