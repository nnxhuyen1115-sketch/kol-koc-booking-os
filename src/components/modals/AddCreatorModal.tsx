import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, UserPlus, Sparkles } from 'lucide-react';
import { Creator, Company } from '../../types';

interface AddCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCompany: Company;
  onAddCreator: (creator: Partial<Creator>) => void;
}

export const AddCreatorModal: React.FC<AddCreatorModalProps> = ({
  isOpen,
  onClose,
  activeCompany,
  onAddCreator
}) => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [niche, setNiche] = useState('Travel');
  const [followers, setFollowers] = useState(150000);
  const [gmv30D, setGmv30D] = useState(180000000);
  const [engagementRate, setEngagementRate] = useState(4.2);
  const [zalo, setZalo] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('TP. Hồ Chí Minh');
  const [bio, setBio] = useState('Chia sẻ nội dung chân thực và review sản phẩm chất lượng.');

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

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim()) return;

    const cleanUsername = username.replace(/^@/, '');
    const followersInK = Math.round(followers / 1000);
    const gmvInM = Math.round(gmv30D / 1000000);

    onAddCreator({
      fullName,
      username: cleanUsername,
      avatar: `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80`,
      bio,
      niche,
      location,
      tags: [niche, 'Review', 'Lifestyle'],
      platforms: ['TikTok', 'Instagram'],
      companyId: activeCompany.id,
      priority: 'Medium',
      status: 'new',
      metrics: {
        followers,
        followersDisplay: `${followersInK}K`,
        gmv30D,
        gmv30DDisplay: `₫${gmvInM}M`,
        engagementRate,
        avgViews: Math.round(followers * 0.4),
        avgViewsDisplay: `${Math.round(followersInK * 0.4)}K`,
        postsCount: 15
      },
      contact: {
        zalo,
        phone: zalo,
        email,
        tiktok: `@${cleanUsername}`,
        instagram: `@${cleanUsername}`,
        hasFullContact: Boolean(zalo || email)
      },
      aiAnalysis: {
        productFitScore: 86,
        brandFitScore: 84,
        overallScore: 86,
        riskLevel: 'Thấp',
        summary: `Creator mới thêm có độ tương thích tốt với các sản phẩm ngành ${niche}.`,
        strengths: ['Tệp theo dõi tự nhiên', 'Nội dung video trực quan'],
        cautions: ['Cần xác nhận lại thông tin báo giá chi tiết'],
        suggestedAngles: 'Video review mở hộp và trải nghiệm thực tế.',
        collaborationProposal: '1 video TikTok gắn giỏ hàng affiliate',
        bestOutreachTime: 'Thứ 3 – Thứ 5 lúc 10:00 – 12:00'
      },
      recentVideos: []
    });

    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Thêm Mới Creator / KOC</h3>
              <p className="text-[11px] text-slate-400">Vào workspace: {activeCompany.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tên Creator <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Hà Linh, Tuấn Trần..."
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                TikTok Handle (@username) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: halinh.official"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Niche / Ngành</label>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              >
                <option value="Travel">Travel</option>
                <option value="Outdoor">Outdoor</option>
                <option value="Beauty">Beauty</option>
                <option value="Lifestyle">Lifestyle</option>
                <option value="Home & Living">Home & Living</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Khu vực sinh sống</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Followers</label>
              <input
                type="number"
                value={followers}
                onChange={(e) => setFollowers(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">GMV 30D (VNĐ)</label>
              <input
                type="number"
                value={gmv30D}
                onChange={(e) => setGmv30D(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Engagement (%)</label>
              <input
                type="number"
                step="0.1"
                value={engagementRate}
                onChange={(e) => setEngagementRate(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Số điện thoại / Zalo</label>
              <input
                type="text"
                placeholder="VD: 0912 345 678"
                value={zalo}
                onChange={(e) => setZalo(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Email liên hệ công việc</label>
              <input
                type="email"
                placeholder="booking@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Tiểu sử (Bio tóm tắt)</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 rounded-xl transition-all shadow-xs shadow-rose-200/50"
            >
              Lưu Creator
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
