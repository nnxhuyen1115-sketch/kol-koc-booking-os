import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, UserCheck, Shield, CheckSquare, Square, AlertCircle } from 'lucide-react';
import { UserAccount, UserRole, PermissionModule } from '../../types';
import { ALL_PERMISSION_MODULES, DEFAULT_PERMISSIONS } from '../../context/AuthContext';

interface EditMemberModalProps {
  member: UserAccount;
  onClose: () => void;
  onSaveRole: (userId: string, role: UserRole) => void;
  onSavePermissions: (userId: string, permissions: Record<PermissionModule, boolean>) => void;
  isOwnerUser: boolean;
}

export const EditMemberModal: React.FC<EditMemberModalProps> = ({
  member,
  onClose,
  onSaveRole,
  onSavePermissions,
  isOwnerUser,
}) => {
  const [role, setRole] = useState<UserRole>(member.role || 'MEMBER');
  const [permissions, setPermissions] = useState<Record<PermissionModule, boolean>>({
    ...(member.permissions || DEFAULT_PERMISSIONS.MEMBER),
  });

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
    setRole(newRole);
    setPermissions({ ...DEFAULT_PERMISSIONS[newRole] });
  };

  const togglePermission = (modId: PermissionModule) => {
    setPermissions(prev => ({ ...prev, [modId]: !prev[modId] }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRole(member.id, role);
    onSavePermissions(member.id, permissions);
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
        <div className="px-6 py-4 border-b border-rose-100 bg-gradient-to-r from-rose-50/70 to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold shrink-0">
              {member.initials}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">CHỈNH SỬA PHÂN QUYỀN</h2>
              <p className="text-xs text-slate-500 truncate">{member.name} • {member.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 shrink-0"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 text-xs overflow-y-auto">
          {member.isOwner ? (
            <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl text-purple-900 font-semibold flex items-center gap-2">
              <Shield className="w-5 h-5 text-purple-600 shrink-0" />
              <span>Đây là Chủ sở hữu hệ thống (Owner: Xuân Huyền) - luôn có toàn quyền tuyệt đối.</span>
            </div>
          ) : (
            <>
              <div>
                <label className="block font-bold text-slate-800 mb-2">Vai trò hệ thống</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['ADMIN', 'MEMBER', 'VIEWER'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRoleChange(r)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        role === r
                          ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-200 font-bold text-rose-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div>{r}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-bold text-slate-800">Quyền hạn từng module</label>
                </div>
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200 max-h-48 overflow-y-auto">
                  {ALL_PERMISSION_MODULES.map((mod) => {
                    const isChecked = !!permissions[mod.id];
                    return (
                      <label
                        key={mod.id}
                        onClick={() => togglePermission(mod.id)}
                        className={`flex items-start gap-2 p-2 rounded-xl border cursor-pointer select-none transition-colors ${
                          isChecked
                            ? 'bg-rose-50/60 border-rose-200 text-rose-900'
                            : 'bg-white border-slate-200/80 text-slate-600'
                        }`}
                      >
                        <span className="mt-0.5 text-rose-600 shrink-0">
                          {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-xs">{mod.label}</div>
                          <div className="text-[10px] text-slate-400 truncate">{mod.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={member.isOwner}
              className="px-5 py-2 bg-gradient-to-r from-rose-600 to-pink-600 text-white font-bold rounded-xl shadow-md disabled:opacity-50"
            >
              Lưu phân quyền
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
