import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Users,
  MessageCircle,
  Sparkles,
  Shield,
  Save,
  Check,
  Plus,
  Key,
  Mail,
  Share2,
  Clock,
  XCircle,
  Lock,
  Unlock,
  Trash2,
  Sliders,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Database,
  ExternalLink,
  Eye,
  Info
} from 'lucide-react';
import { Company, AccessRequest, UserAccount, UserRole, PermissionModule } from '../types';
import { useAuth, ALL_PERMISSION_MODULES } from '../context/AuthContext';
import { ApprovalModal } from '../components/auth/ApprovalModal';
import { RejectReasonModal } from '../components/auth/RejectReasonModal';
import { EditMemberModal } from '../components/auth/EditMemberModal';
import { CompanyAccessPanel } from '../components/auth/CompanyAccessPanel';
import { PrivateVaultPanel } from '../components/settings/PrivateVaultPanel';

interface SettingsPageProps {
  activeCompany: Company;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  activeCompany,
  onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'members' | 'channels' | 'ai' | 'vault'>('members');

  const {
    currentUser,
    allUsers,
    accessRequests,
    pendingRequestsCount,
    isOwner,
    isAdmin,
    approveAccessRequest,
    rejectAccessRequest,
    suspendUser,
    unsuspendUser,
    updateUserRole,
    updateUserPermissions,
    removeUser,
    inviteUser,
  } = useAuth();
  const [inviteEmail, setInviteEmail] = useState('');

  // General state
  const [companyName, setCompanyName] = useState(activeCompany.name);
  const [tagline, setTagline] = useState(activeCompany.tagline);
  const [industry, setIndustry] = useState(activeCompany.industry);

  // Channels state
  const [zaloOaId, setZaloOaId] = useState('289381029381');
  const [zaloSecretKey, setZaloSecretKey] = useState('••••••••••••••••••••');
  const [tiktokSellerId, setTiktokSellerId] = useState('VN_TIKTOK_SHOP_8829');
  const [senderEmail, setSenderEmail] = useState('collab@brand-official.vn');

  // AI Knowledge state
  const [brandVoice, setBrandVoice] = useState(activeCompany.aiBrandKnowledge.brandVoice);
  const [targetAudience, setTargetAudience] = useState(activeCompany.aiBrandKnowledge.targetAudience);

  // Modals state
  const [selectedRequestForApproval, setSelectedRequestForApproval] = useState<AccessRequest | null>(null);
  const [selectedRequestForReject, setSelectedRequestForReject] = useState<AccessRequest | null>(null);
  const [selectedMemberForEdit, setSelectedMemberForEdit] = useState<UserAccount | null>(null);
  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState(false);
  const [previewRequest, setPreviewRequest] = useState<AccessRequest | null>(null);
  const [gmailStatus, setGmailStatus] = useState<{ connected: boolean; email?: string | null; reason?: string | null }>({ connected: false });
  const [gmailTestOpen, setGmailTestOpen] = useState(false);
  const [gmailTo, setGmailTo] = useState('');
  const [gmailSubject, setGmailSubject] = useState('CreatorFlow - Test Gmail');
  const [gmailBody, setGmailBody] = useState('Đây là email kiểm tra gửi từ hệ thống CreatorFlow.');
  const [gmailSending, setGmailSending] = useState(false);
  const [gmailSyncing, setGmailSyncing] = useState(false);

  useEffect(() => {
    setCompanyName(activeCompany.name);
    setTagline(activeCompany.tagline);
    setIndustry(activeCompany.industry);
    setBrandVoice(activeCompany.aiBrandKnowledge.brandVoice);
    setTargetAudience(activeCompany.aiBrandKnowledge.targetAudience);
  }, [activeCompany.id, activeCompany.name, activeCompany.tagline, activeCompany.industry]);

  useEffect(() => {
    fetch('/api/integrations/gmail/status', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((status) => {
      if (status) setGmailStatus(status);
    }).catch(() => undefined);
  }, []);

  const handleSaveSettings = () => {
    onShowToast('Đã lưu cấu hình!', 'Mọi thay đổi đã được cập nhật vào workspace.', 'success');
  };

  const sendGmailTest = async () => {
    setGmailSending(true);
    try {
      const response = await fetch('/api/integrations/gmail/send-test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: gmailTo, subject: gmailSubject, body: gmailBody }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Gửi email thất bại.');
      setGmailTestOpen(false);
      onShowToast('Đã gửi email thành công', `Email đã được gửi từ ${gmailStatus.email || 'Gmail booking'}.`, 'success');
    } catch (error) { onShowToast('Không thể gửi email', error instanceof Error ? error.message : 'Gửi email thất bại.', 'error'); }
    finally { setGmailSending(false); }
  };
  const syncGmailReplies = async () => {
    setGmailSyncing(true);
    try {
      const response = await fetch('/api/integrations/gmail/sync-replies', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không thể đồng bộ phản hồi Gmail.');
      onShowToast('Đã đồng bộ Gmail', `Đã nhập ${data.synced || 0} phản hồi mới.`, 'success');
    } catch (error) { onShowToast('Không thể đồng bộ Gmail', error instanceof Error ? error.message : 'Vui lòng kết nối lại Gmail.', 'error'); }
    finally { setGmailSyncing(false); }
  };

  const handleApprove = (
    requestId: string,
    role: UserRole,
    permissions: Record<PermissionModule, boolean>,
    note?: string
  ) => {
    approveAccessRequest(requestId, role, permissions, note);
    onShowToast('Đã phê duyệt thành công!', `Tài khoản đã được cấp vai trò ${role}.`, 'success');
  };

  const handleReject = (requestId: string, reason: string) => {
    rejectAccessRequest(requestId, reason);
    onShowToast('Đã từ chối yêu cầu', 'Trạng thái tài khoản đã được chuyển sang Chưa chấp thuận.', 'info');
  };

  const handleSuspendToggle = (member: UserAccount) => {
    if (member.isOwner) {
      onShowToast('Không được phép', 'Không thể tạm khóa Chủ sở hữu hệ thống (Owner)!', 'warning');
      return;
    }
    if (member.status === 'SUSPENDED') {
      unsuspendUser(member.id);
      onShowToast('Đã mở khóa tài khoản', `Thành viên ${member.name} đã được phục hồi quyền truy cập.`, 'success');
    } else {
      suspendUser(member.id);
      onShowToast('Đã tạm khóa tài khoản', `Thành viên ${member.name} đã bị khóa quyền truy cập.`, 'info');
    }
  };

  const handleRemove = (member: UserAccount) => {
    if (member.isOwner) {
      onShowToast('Không được phép', 'Không thể xóa Chủ sở hữu hệ thống (Owner)!', 'warning');
      return;
    }
    if (window.confirm(`Bạn có chắc chắn muốn xóa quyền truy cập của ${member.name}?`)) {
      removeUser(member.id);
      onShowToast('Đã xóa thành viên', `Đã thu hồi toàn bộ quyền của ${member.name}.`, 'info');
    }
  };

  const pendingRequests = accessRequests.filter(r => r.status === 'PENDING');

  return (
    <div className="space-y-6 max-w-6xl pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Cài Đặt Workspace & Bảo Mật</h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
              Owner Approval Protocol
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý thông tin workspace {activeCompany.name}, cơ chế phê duyệt thành viên và bảo vệ dữ liệu hợp đồng KOC
          </p>
        </div>
        <button
          onClick={handleSaveSettings}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white rounded-xl font-bold text-xs shadow-md shadow-rose-500/20 transition-all self-start sm:self-auto"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Lưu thay đổi</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto gap-2">
        {isOwner && (
          <button
            onClick={() => setActiveTab('vault')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'vault'
                ? 'border-violet-600 text-violet-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Kho dữ liệu riêng</span>
            <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-black text-violet-700">OWNER</span>
          </button>
        )}
        <button
          onClick={() => setActiveTab('members')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors relative whitespace-nowrap ${
            activeTab === 'members'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Thành viên & Quyền hạn</span>
          {pendingRequestsCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-600 text-white animate-pulse">
              {pendingRequestsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('general')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'general'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Thông tin Workspace</span>
        </button>

        <button
          onClick={() => setActiveTab('channels')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'channels'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <MessageCircle className="w-4 h-4" />
          <span>Kết nối Kênh Tiếp Cận</span>
        </button>

        <button
          onClick={() => setActiveTab('ai')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'ai'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Sparkles className="w-4 h-4 text-purple-600" />
          <span>AI Brand Knowledge</span>
        </button>
      </div>

      {activeTab === 'vault' && isOwner && (
        <PrivateVaultPanel ownerId={currentUser.id} onShowToast={onShowToast} />
      )}

      {/* Tab 1: Members & Permissions with OWNER APPROVAL */}
      {activeTab === 'members' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 text-xs">
          <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Thành viên {activeCompany.name} ({allUsers.length})</h2>
              <span className="text-[11px] text-slate-400">Bạn: {currentUser.isSystemOwner ? 'Admin hệ thống' : currentUser.role === 'OWNER' ? 'Chủ công ty' : currentUser.role === 'ADMIN' ? 'Người duyệt' : 'Người xem'}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {allUsers.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="w-7 h-7 rounded-full bg-violet-100 text-violet-700 text-[10px] font-bold flex items-center justify-center">{m.initials}</span>
                  <span className="flex-1 min-w-[160px]">
                    <span className="block font-semibold text-slate-800">{m.name}</span>
                    <span className="block text-[10px] text-slate-400">{m.email}</span>
                  </span>
                  {isOwner && m.id !== currentUser.id ? (
                    <>
                      <select className="rounded-lg border border-slate-200 px-2 py-1" value={m.role ?? 'VIEWER'} onChange={(e) => updateUserRole(m.id, e.target.value as UserRole)}>
                        <option value="OWNER">Chủ công ty</option>
                        <option value="ADMIN">Người duyệt</option>
                        <option value="VIEWER">Người xem</option>
                      </select>
                      <button className="text-slate-400 hover:text-rose-600 underline" onClick={() => confirm(`Gỡ ${m.email} khỏi ${activeCompany.name}?`) && removeUser(m.id)}>Gỡ</button>
                    </>
                  ) : (
                    <span className="text-[11px] text-slate-500">{m.role === 'OWNER' ? 'Chủ công ty' : m.role === 'ADMIN' ? 'Người duyệt' : 'Người xem'}</span>
                  )}
                </div>
              ))}
            </div>
            {isOwner && (
              <div className="flex gap-2 rounded-xl bg-slate-50 p-2">
                <input className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5" type="email" placeholder="Mời trực tiếp bằng email Google" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                <button className="rounded-lg bg-rose-600 px-3 font-semibold text-white disabled:opacity-50" disabled={!inviteEmail.includes('@')} onClick={() => { inviteUser('', inviteEmail.trim()); onShowToast('Đã mời', `${inviteEmail} đăng nhập Google bằng đúng email này là vào được (Người xem).`, 'success'); setInviteEmail(''); }}>Mời</button>
              </div>
            )}
            <p className="text-[11px] text-slate-400">Chủ công ty: toàn quyền, quản lý thành viên. Người duyệt: sửa dữ liệu, duyệt danh sách KOC. Người xem: chỉ xem.</p>
          </section>
          <CompanyAccessPanel tenantId={activeCompany.id} companyName={activeCompany.name} isOwner={isOwner} toast={onShowToast} />
        </div>
      )}

      {activeTab === 'general' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Thông tin Thương hiệu & Workspace</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tên thương hiệu / Workspace</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:bg-white focus:outline-rose-500"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Lĩnh vực hoạt động chính</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:bg-white focus:outline-rose-500"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Khẩu hiệu / Giới thiệu ngắn</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:bg-white focus:outline-rose-500"
            />
          </div>
        </div>
      )}

      {/* Tab 3: Channels */}
      {activeTab === 'channels' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Kết nối Kênh Tiếp Cận KOC</h3>

          <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-800">Gmail booking</div>
                <p className="text-[11px] text-slate-500 mt-0.5">Kết nối Gmail để gửi email booking bằng tài khoản của bạn.</p>
              </div>
              {gmailStatus.connected ? (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={syncGmailReplies} disabled={gmailSyncing} className="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-indigo-700 font-bold hover:bg-indigo-100 transition-colors disabled:opacity-50">{gmailSyncing ? 'Đang đồng bộ...' : 'Đồng bộ phản hồi'}</button>
                  <button type="button" onClick={() => setGmailTestOpen(true)} className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 font-bold hover:bg-emerald-100 transition-colors">Gửi email thử</button>
                  <button type="button" onClick={async () => { await fetch('/api/integrations/gmail/disconnect', { method: 'POST' }); setGmailStatus({ connected: false }); }} className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold hover:bg-emerald-100 transition-colors">Ngắt kết nối</button>
                </div>
              ) : (
                <button type="button" onClick={() => { window.location.href = '/api/auth/google'; }} className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 font-bold hover:bg-rose-100 transition-colors">Kết nối Gmail</button>
              )}
            </div>
            <p className="text-[10px] text-slate-500">{gmailStatus.connected ? <><span className="text-emerald-700 font-bold">● Đã kết nối</span> · Tài khoản: {gmailStatus.email || 'Đã xác thực'}</> : 'Gmail sẽ yêu cầu quyền gửi email booking và đọc hộp thư.'}</p>
          </div>

          {gmailTestOpen && createPortal(
            <div className="fixed inset-0 z-[100] bg-slate-900/30 flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setGmailTestOpen(false); }}>
              <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-5 space-y-4">
                <div className="flex items-center justify-between"><h3 className="font-bold text-slate-900">Gửi email thử</h3><button type="button" onClick={() => setGmailTestOpen(false)}><XCircle className="w-5 h-5 text-slate-400" /></button></div>
                <label className="block text-xs font-bold text-slate-700">Người nhận *<input value={gmailTo} onChange={(event) => setGmailTo(event.target.value)} type="email" className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 font-normal" placeholder="email@example.com" /></label>
                <label className="block text-xs font-bold text-slate-700">Tiêu đề *<input value={gmailSubject} onChange={(event) => setGmailSubject(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 font-normal" /></label>
                <label className="block text-xs font-bold text-slate-700">Nội dung *<textarea value={gmailBody} onChange={(event) => setGmailBody(event.target.value)} rows={5} className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 font-normal" /></label>
                <button type="button" disabled={gmailSending} onClick={sendGmailTest} className="w-full rounded-xl bg-rose-600 text-white font-bold py-2.5 disabled:opacity-50">{gmailSending ? 'Đang gửi...' : 'Gửi email'}</button>
              </div>
            </div>, document.body
          )}

          {/* Zalo OA */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-blue-500" />
                <span className="font-bold text-slate-800">Zalo Official Account (ZNS & Tin nhắn Tư Vấn)</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                Đã kết nối
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">OA ID</label>
                <input
                  type="text"
                  value={zaloOaId}
                  onChange={(e) => setZaloOaId(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2 text-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">Secret Key</label>
                <input
                  type="password"
                  value={zaloSecretKey}
                  onChange={(e) => setZaloSecretKey(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl p-2 text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* TikTok Shop */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-slate-900" />
                <span className="font-bold text-slate-800">TikTok Shop Creator Center (Affiliate Link)</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                Hoạt động
              </span>
            </div>
            <div>
              <label className="text-[11px] text-slate-500 block mb-1">Seller Partner ID</label>
              <input
                type="text"
                value={tiktokSellerId}
                onChange={(e) => setTiktokSellerId(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl p-2 text-slate-800"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: AI Knowledge */}
      {activeTab === 'ai' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-600" />
            <h3 className="text-sm font-bold text-slate-900">Định hình AI Brand Knowledge</h3>
          </div>
          <p className="text-[11px] text-slate-500">
            Hệ thống AI sẽ sử dụng các thông tin này để tính toán AI Fit Score và sinh tin nhắn Outreach chuẩn tone-of-voice.
          </p>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Brand Voice (Phong thái, tone giọng)</label>
            <input
              type="text"
              value={brandVoice}
              onChange={(e) => setBrandVoice(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:bg-white focus:outline-rose-500"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Tệp khách hàng mục tiêu</label>
            <textarea
              rows={3}
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:bg-white focus:outline-rose-500"
            />
          </div>
        </div>
      )}

      {/* MODALS */}
      {selectedRequestForApproval && (
        <ApprovalModal
          request={selectedRequestForApproval}
          onClose={() => setSelectedRequestForApproval(null)}
          onApprove={handleApprove}
        />
      )}

      {selectedRequestForReject && (
        <RejectReasonModal
          request={selectedRequestForReject}
          onClose={() => setSelectedRequestForReject(null)}
          onConfirm={handleReject}
        />
      )}

      {selectedMemberForEdit && (
        <EditMemberModal
          member={selectedMemberForEdit}
          onClose={() => setSelectedMemberForEdit(null)}
          onSaveRole={updateUserRole}
          onSavePermissions={updateUserPermissions}
          isOwnerUser={selectedMemberForEdit.isOwner === true}
        />
      )}

      {/* Request Details Preview Modal */}
      {previewRequest && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewRequest(null);
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative z-[110] bg-white rounded-3xl border border-rose-100 shadow-2xl max-w-sm w-full p-6 space-y-4 text-xs animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">Chi Tiết Yêu Cầu Truy Cập</h3>
              <button
                type="button"
                onClick={() => setPreviewRequest(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2">
              <div>
                <span className="text-slate-400 block text-[10px]">Họ tên</span>
                <span className="font-bold text-slate-800 text-sm">{previewRequest.userName}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Email</span>
                <span className="font-mono text-slate-700">{previewRequest.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Workspace</span>
                <span className="font-semibold text-rose-700">{previewRequest.workspaceName}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Thời gian gửi</span>
                <span className="text-slate-600">{previewRequest.requestedAt}</span>
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewRequest(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRequestForApproval(previewRequest);
                  setPreviewRequest(null);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl"
              >
                Duyệt ngay
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
