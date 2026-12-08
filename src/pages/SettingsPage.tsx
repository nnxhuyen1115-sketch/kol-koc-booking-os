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
import { SimulateGoogleLoginModal } from '../components/auth/SimulateGoogleLoginModal';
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
  } = useAuth();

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
        <div className="space-y-6 text-xs">
          {/* Current Active Account Header Card */}
          <div className="bg-gradient-to-r from-rose-50/80 via-pink-50/40 to-purple-50/40 border border-rose-200/80 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-600 to-pink-600 text-white font-black flex items-center justify-center text-sm shadow-md shadow-rose-300 ring-2 ring-white">
                {currentUser.initials}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-900">{currentUser.name}</span>
                  {currentUser.isOwner ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-2xs">
                      👑 OWNER (Toàn quyền)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                      {currentUser.role}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                    • {currentUser.title}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">{currentUser.email}</div>
                <div className="text-[11px] text-rose-700 font-medium mt-0.5 flex items-center gap-1">
                  <span>Workspace hiện tại: <strong>{currentUser.workspaceMembership}</strong></span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => setIsSimulateModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-rose-700 font-bold rounded-xl border border-rose-200 hover:bg-rose-50 transition-colors shadow-2xs"
                title="Mời thành viên đăng nhập bằng Google để phê duyệt quyền"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Mời thành viên</span>
              </button>
            </div>
          </div>

          {/* SECTION 1: YÊU CẦU TRUY CẬP (ACCESS REQUESTS) */}
          <div className="bg-white rounded-2xl border border-rose-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-rose-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 tracking-tight">YÊU CẦU TRUY CẬP</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                      {pendingRequests.length} yêu cầu mới
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Tài khoản mới đăng nhập qua Google phải được Owner (Xuân Huyền) phê duyệt trước khi được truy cập dữ liệu
                  </p>
                </div>
              </div>
            </div>

            {pendingRequests.length === 0 ? (
              <div className="py-8 text-center bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <div className="font-bold text-slate-700">Không có yêu cầu nào đang chờ duyệt</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Mọi tài khoản yêu cầu truy cập đã được xử lý xong.
                </p>
                <button
                  onClick={() => setIsSimulateModalOpen(true)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 font-bold rounded-xl border border-rose-200 hover:bg-rose-100 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Mời thành viên đăng nhập Google</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 text-[11px] text-slate-500 font-bold border-b border-slate-200">
                      <th className="p-3">Người dùng</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Workspace yêu cầu</th>
                      <th className="p-3">Thời gian yêu cầu</th>
                      <th className="p-3">Trạng thái</th>
                      <th className="p-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {pendingRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-rose-50/30 transition-colors">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-xs">
                              {req.initials}
                            </div>
                            <span className="font-bold text-slate-900">{req.userName}</span>
                          </div>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-slate-600">{req.email}</td>
                        <td className="p-3 font-semibold text-rose-700">{req.workspaceName}</td>
                        <td className="p-3 text-slate-500 font-medium">{req.requestedAt}</td>
                        <td className="p-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            Chờ duyệt
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setPreviewRequest(req)}
                              className="px-2.5 py-1 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 font-semibold text-[11px] transition-colors"
                            >
                              Xem
                            </button>
                            <button
                              onClick={() => setSelectedRequestForApproval(req)}
                              className="px-3 py-1 rounded-lg text-white bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 font-bold text-[11px] shadow-2xs transition-all flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              <span>Duyệt</span>
                            </button>
                            <button
                              onClick={() => setSelectedRequestForReject(req)}
                              className="px-2.5 py-1 rounded-lg text-rose-700 bg-rose-50 hover:bg-rose-100 font-semibold text-[11px] transition-colors"
                            >
                              Từ chối
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION 2: DANH SÁCH THÀNH VIÊN & PHÂN QUYỀN (TEAM MEMBERS) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Danh Sách Thành Viên & Trạng Thái Truy Cập</h3>
                <p className="text-[11px] text-slate-400">
                  Quản lý quyền hạn chi tiết, tạm khóa hoặc thu hồi quyền nhân sự
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500 font-medium">
                  Tổng: <strong>{allUsers.length}</strong> tài khoản
                </span>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] text-slate-500 font-bold border-b border-slate-200">
                    <th className="p-3">Thành viên</th>
                    <th className="p-3">Vai trò (Role)</th>
                    <th className="p-3">Workspace</th>
                    <th className="p-3">Hoạt động gần nhất</th>
                    <th className="p-3">Trạng thái (Status)</th>
                    <th className="p-3 text-right">Thao tác (Actions)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {allUsers.map((m) => {
                    const isSelf = m.id === currentUser.id;
                    return (
                      <tr
                        key={m.id}
                        className={`hover:bg-slate-50 transition-colors ${
                          isSelf ? 'bg-rose-50/25' : ''
                        }`}
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-9 h-9 rounded-xl font-bold flex items-center justify-center text-xs shadow-2xs ${
                                m.isOwner
                                  ? 'bg-gradient-to-tr from-purple-600 to-pink-600 text-white'
                                  : m.role === 'ADMIN'
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {m.initials}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{m.name}</span>
                                {m.isOwner && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 font-extrabold">
                                    OWNER
                                  </span>
                                )}
                                {isSelf && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-bold">
                                    Bạn
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">{m.email}</div>
                            </div>
                          </div>
                        </td>

                        {/* Role Badge */}
                        <td className="p-3">
                          {m.role === 'OWNER' || m.isOwner ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-2xs">
                              👑 OWNER
                            </span>
                          ) : m.role === 'ADMIN' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              ADMIN
                            </span>
                          ) : m.role === 'MEMBER' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              MEMBER
                            </span>
                          ) : m.role === 'VIEWER' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              VIEWER
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-400">
                              Chưa cấp
                            </span>
                          )}
                        </td>

                        <td className="p-3 font-medium text-slate-700">{m.workspaceMembership}</td>
                        <td className="p-3 text-slate-400 text-[11px]">{m.lastActive || 'Chưa đăng nhập'}</td>

                        {/* Status Badge with requested color palette:
                            Approved: Mint
                            Pending: Amber
                            Rejected: Soft Red
                            Suspended: Gray / Rose
                        */}
                        <td className="p-3">
                          {m.status === 'APPROVED' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Check className="w-3 h-3" />
                              Active (Đã duyệt)
                            </span>
                          )}
                          {m.status === 'PENDING' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock className="w-3 h-3" />
                              Chờ duyệt
                            </span>
                          )}
                          {m.status === 'REJECTED' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <XCircle className="w-3 h-3" />
                              Từ chối
                            </span>
                          )}
                          {m.status === 'SUSPENDED' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                              <Lock className="w-3 h-3 text-slate-500" />
                              Tạm khóa
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-3 text-right">
                          {m.isOwner ? (
                            <span className="text-[11px] font-semibold text-purple-700 italic">
                              Chủ sở hữu hệ thống
                            </span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setSelectedMemberForEdit(m)}
                                className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                title="Chỉnh sửa vai trò & phân quyền"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleSuspendToggle(m)}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  m.status === 'SUSPENDED'
                                    ? 'text-emerald-600 hover:bg-emerald-50'
                                    : 'text-amber-600 hover:bg-amber-50'
                                }`}
                                title={m.status === 'SUSPENDED' ? 'Mở khóa tài khoản' : 'Tạm khóa tài khoản'}
                              >
                                {m.status === 'SUSPENDED' ? (
                                  <Unlock className="w-3.5 h-3.5" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() => handleRemove(m)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                title="Xóa quyền truy cập"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 3: BẢNG PHÂN CẤP VAI TRÒ (RBAC CONSTITUTION) */}
          <div className="bg-slate-50/80 rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-rose-600" />
              <span>Nguyên Tắc Phân Quyền Vai Trò (RBAC & Owner Protection)</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="p-3 bg-white rounded-xl border border-purple-200 space-y-1">
                <div className="font-bold text-purple-900 flex items-center gap-1">
                  <span>👑 OWNER</span>
                  <span className="text-[10px] text-purple-600 font-normal">(Xuân Huyền)</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Toàn quyền hệ thống: duyệt/từ chối tài khoản mới, phân quyền, khóa thành viên, quản lý workspace và tích hợp AI. Bất khả xâm phạm.
                </p>
              </div>

              <div className="p-3 bg-white rounded-xl border border-indigo-200 space-y-1">
                <div className="font-bold text-indigo-900">🛡️ ADMIN</div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Quản lý creator, campaign, outreach, analytics và vận hành team. Không được xóa hoặc thay đổi quyền của Owner.
                </p>
              </div>

              <div className="p-3 bg-white rounded-xl border border-blue-200 space-y-1">
                <div className="font-bold text-blue-900">👤 MEMBER</div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Xem và cập nhật KOC/chiến dịch được phân công, thực hiện outreach, theo dõi mã vận đơn và link Air clip.
                </p>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                <div className="font-bold text-slate-800">👁️ VIEWER</div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Chỉ có quyền đọc (Read-only) báo cáo và hồ sơ KOC. Không thể chỉnh sửa dữ liệu, gửi outreach hay import file.
                </p>
              </div>
            </div>
          </div>

          {/* SECTION 4: SUPABASE AUTH & RLS READY BANNER */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-200 flex items-start gap-3">
            <Database className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-950 text-xs flex items-center gap-2">
                <span>Kiến trúc phân quyền sẵn sàng kết nối Supabase Auth & Row-Level Security (RLS)</span>
                <span className="px-1.5 py-0.2 rounded bg-emerald-200 text-emerald-800 text-[10px]">
                  Production Ready
                </span>
              </div>
              <p className="text-[11px] text-emerald-800/90 mt-0.5 leading-relaxed">
                Tất cả quy tắc Owner Approval, Account Status (PENDING, APPROVED, REJECTED, SUSPENDED) và bảng PermissionModule được tách lớp hoàn toàn trong <code>AuthContext</code>. Khi triển khai backend, UI này sẽ gọi trực tiếp Supabase Auth Trigger và áp dụng PostgreSQL RLS Policies mà không cần viết lại bất kỳ component nào.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: General Workspace */}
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

      {isSimulateModalOpen && (
        <SimulateGoogleLoginModal
          onClose={() => setIsSimulateModalOpen(false)}
          onSuccess={(name) => {
            onShowToast(
              'Yêu cầu truy cập mới đã tạo',
              `Tài khoản ${name} vừa đăng nhập và đang chờ duyệt.`,
              'info'
            );
          }}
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
