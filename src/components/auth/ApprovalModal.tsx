import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  ShieldCheck, 
  User, 
  Mail, 
  Building2, 
  CheckSquare, 
  Square, 
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import { AccessRequest, UserRole, PermissionModule } from '../../types';
import { ALL_PERMISSION_MODULES, DEFAULT_PERMISSIONS } from '../../context/AuthContext';

interface ApprovalModalProps {
  request: AccessRequest;
  onClose: () => void;
  onApprove: (
    requestId: string,
    role: UserRole,
    permissions: Record<PermissionModule, boolean>,
    note?: string
  ) => void;
}

export const ApprovalModal: React.FC<ApprovalModalProps> = ({
  request,
  onClose,
  onApprove,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('MEMBER');
  const [permissions, setPermissions] = useState<Record<PermissionModule, boolean>>({
    ...DEFAULT_PERMISSIONS.MEMBER,
  });
  const [note, setNote] = useState<string>('');

  // Lock body scroll while modal is active
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const handleRoleChange = (newRole: UserRole) => {
    setSelectedRole(newRole);
    // Apply role default permissions as preset
    setPermissions({ ...DEFAULT_PERMISSIONS[newRole] });
  };

  const togglePermission = (modId: PermissionModule) => {
    setPermissions(prev => ({
      ...prev,
      [modId]: !prev[modId],
    }));
  };

  const handleSelectAll = (select: boolean) => {
    const updated: Record<PermissionModule, boolean> = {} as any;
    ALL_PERMISSION_MODULES.forEach(m => {
      updated[m.id] = select;
    });
    setPermissions(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApprove(request.id, selectedRole, permissions, note);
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
        className="relative z-[110] bg-white rounded-3xl border border-rose-100 shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-rose-100 bg-gradient-to-r from-rose-50/70 via-pink-50/40 to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-md shadow-rose-200 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 tracking-tight truncate">PHÊ DUYỆT THÀNH VIÊN</h2>
              <p className="text-xs text-slate-500 truncate">Quyết định vai trò và phân quyền truy cập cho nhân sự mới</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs overflow-y-auto">
          {/* Member Card Information */}
          <div className="bg-slate-50/80 rounded-2xl border border-slate-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <User className="w-3.5 h-3.5" /> Họ tên
              </span>
              <span className="font-bold text-slate-800 text-sm">{request.userName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Mail className="w-3.5 h-3.5" /> Email Google
              </span>
              <span className="font-semibold text-slate-800 font-mono">{request.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                <Building2 className="w-3.5 h-3.5" /> Workspace yêu cầu
              </span>
              <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-200">
                {request.workspaceName}
              </span>
            </div>
          </div>

          {/* Role Selection */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-800">
              Chọn vai trò hệ thống <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {/* Owner */}
              <button
                type="button"
                onClick={() => handleRoleChange('OWNER')}
                className={`p-3 rounded-2xl text-left border transition-all ${
                  selectedRole === 'OWNER'
                    ? 'bg-purple-50/80 border-purple-400 ring-2 ring-purple-200 text-purple-900 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="font-bold text-xs">Owner</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">Toàn quyền như chủ sở hữu.</div>
              </button>
              {/* Admin */}
              <button
                type="button"
                onClick={() => handleRoleChange('ADMIN')}
                className={`p-3 rounded-2xl text-left border transition-all ${
                  selectedRole === 'ADMIN'
                    ? 'bg-indigo-50/80 border-indigo-400 ring-2 ring-indigo-200 text-indigo-900 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="font-bold text-xs">Admin</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                  Quản lý chiến dịch, data, creator và điều phối team.
                </div>
              </button>

              {/* Member */}
              <button
                type="button"
                onClick={() => handleRoleChange('MEMBER')}
                className={`p-3 rounded-2xl text-left border transition-all ${
                  selectedRole === 'MEMBER'
                    ? 'bg-rose-50/80 border-rose-400 ring-2 ring-rose-200 text-rose-900 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="font-bold text-xs">Member</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                  Thực hiện booking, outreach, cập nhật tracking & air.
                </div>
              </button>

              {/* Viewer */}
              <button
                type="button"
                onClick={() => handleRoleChange('VIEWER')}
                className={`p-3 rounded-2xl text-left border transition-all ${
                  selectedRole === 'VIEWER'
                    ? 'bg-slate-100 border-slate-400 ring-2 ring-slate-200 text-slate-900 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="font-bold text-xs">Viewer</div>
                <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                  Chỉ xem báo cáo & dữ liệu, không có quyền chỉnh sửa.
                </div>
              </button>
            </div>
          </div>

          {/* Granular Permissions Checkboxes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800">
                Phân quyền chi tiết từng module
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleSelectAll(true)}
                  className="text-rose-600 hover:underline font-semibold"
                >
                  Chọn tất cả
                </button>
                <span className="text-slate-300">•</span>
                <button
                  type="button"
                  onClick={() => handleSelectAll(false)}
                  className="text-slate-500 hover:underline"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-50/60 p-3 rounded-2xl border border-slate-200/80 max-h-48 overflow-y-auto">
              {ALL_PERMISSION_MODULES.map((mod) => {
                const isChecked = !!permissions[mod.id];
                return (
                  <label
                    key={mod.id}
                    onClick={() => togglePermission(mod.id)}
                    className={`flex items-start gap-2 p-2 rounded-xl border cursor-pointer select-none transition-colors ${
                      isChecked
                        ? 'bg-rose-50/60 border-rose-200 text-rose-900'
                        : 'bg-white border-slate-200/80 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span className="mt-0.5 text-rose-600 shrink-0">
                      {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-xs leading-tight">{mod.label}</div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">{mod.description}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Ghi chú phê duyệt */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Ghi chú nội bộ (Tùy chọn)
            </label>
            <input
              type="text"
              placeholder="Ví dụ: Đã xác thực hợp đồng với HR..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs focus:bg-white focus:outline-rose-500 transition-colors"
            />
          </div>

          {/* Security Notice */}
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center gap-2 text-[11px] text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Quyết định này được thực hiện bởi <strong>Xuân Huyền (Owner)</strong> và lưu vào Audit Trail.
            </span>
          </div>

          {/* Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-bold rounded-xl shadow-md shadow-rose-500/20 transition-all"
            >
              Duyệt thành viên
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
