import React, { useState } from 'react';
import { 
  Clock, 
  XCircle, 
  Lock, 
  LogOut, 
  ShieldCheck, 
  UserCheck, 
  Building2, 
  Mail, 
  Calendar, 
  Sparkles, 
  ChevronRight,
  RefreshCw,
  Info
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AccessBlockedScreen: React.FC = () => {
  const { 
    currentUser, 
    isPending, 
    isRejected, 
    isSuspended, 
    switchUser, 
    allUsers, 
    resetToOwner 
  } = useAuth();

  const [showTesterMenu, setShowTesterMenu] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50/60 via-pink-50/30 to-purple-50/40 flex flex-col justify-between p-4 sm:p-6 lg:p-8 relative overflow-hidden font-sans">
      {/* Background ambient blurs */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-rose-200/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-1/4 w-96 h-96 bg-purple-200/20 rounded-full blur-3xl pointer-events-none" />

      {/* Header bar */}
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-500 flex items-center justify-center text-white font-bold shadow-md shadow-rose-200">
            TG
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <span>SAKOS</span>
              <span className="text-[10px] bg-rose-100/80 text-rose-700 px-2 py-0.5 rounded-full font-semibold">
                CreatorFlow
              </span>
            </div>
            <div className="text-[11px] text-slate-500">Nền tảng vận hành Creator & Booking</div>
          </div>
        </div>

        {/* Quick Switch to Owner bypass helper for demonstration */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => resetToOwner()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/90 hover:bg-white text-rose-700 text-xs font-semibold rounded-xl border border-rose-200/80 shadow-xs transition-all hover:shadow-sm"
            title="Đăng nhập lại với tư cách Chủ sở hữu (Xuân Huyền)"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />
            <span className="hidden sm:inline">Chuyển về Owner:</span>
            <span>Xuân Huyền 👑</span>
          </button>
        </div>
      </header>

      {/* Main card */}
      <main className="max-w-xl w-full mx-auto my-auto py-8 z-10">
        <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-rose-100/80 shadow-xl shadow-rose-900/5 p-6 sm:p-8 transition-all">
          
          {/* PENDING CASE */}
          {isPending && (
            <div className="text-center space-y-6">
              {/* Icon badge */}
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shadow-inner">
                <Clock className="w-8 h-8 animate-pulse" />
              </div>

              {/* Title & Announcement */}
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100/80 text-amber-800 border border-amber-300/50">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  <span>Đang chờ duyệt</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  YÊU CẦU TRUY CẬP ĐÃ ĐƯỢC GỬI
                </h1>
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Xin chào <strong className="text-slate-900">{currentUser.name}</strong>.
                  <br />
                  Tài khoản của bạn đang chờ quản trị viên phê duyệt.
                  <br />
                  Bạn sẽ có thể truy cập hệ thống sau khi được{' '}
                  <span className="font-bold text-rose-700 underline decoration-rose-300">Xuân Huyền</span> duyệt.
                </p>
              </div>

              {/* Account Information Box */}
              <div className="bg-slate-50/80 rounded-2xl border border-slate-200/70 p-4 text-left space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Email
                  </span>
                  <span className="font-semibold text-slate-800 font-mono">{currentUser.email}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> Workspace
                  </span>
                  <span className="font-semibold text-slate-800">{currentUser.workspaceMembership}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Thời gian gửi
                  </span>
                  <span className="font-semibold text-slate-800">{currentUser.requestedAt}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> Người duyệt chính
                  </span>
                  <span className="font-bold text-rose-700">Xuân Huyền (Owner)</span>
                </div>
              </div>

              {/* Status Note */}
              <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-100 flex items-start gap-2.5 text-left text-xs text-rose-800">
                <Info className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-rose-900">Quy tắc bảo mật nội bộ</div>
                  <div className="text-[11px] text-rose-700/90 mt-0.5 leading-relaxed">
                    Mọi tài khoản mới kết nối qua Google đều phải được Owner cấp quyền để bảo vệ dữ liệu giá booking và hợp đồng KOC.
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => resetToOwner()}
                  className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white text-xs font-bold rounded-xl shadow-md shadow-rose-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Duyệt tài khoản này ngay (Vào vai Xuân Huyền)</span>
                </button>
                <button
                  onClick={() => resetToOwner()}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition-all flex items-center justify-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          )}

          {/* REJECTED CASE */}
          {isRejected && (
            <div className="text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 shadow-inner">
                <XCircle className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100/80 text-rose-800 border border-rose-300/50">
                  <span>Chưa được chấp thuận</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  YÊU CẦU TRUY CẬP CHƯA ĐƯỢC CHẤP THUẬN
                </h1>
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Xin chào <strong className="text-slate-900">{currentUser.name}</strong>.
                  <br />
                  Yêu cầu truy cập của bạn chưa được chấp thuận bởi Quản trị viên (Xuân Huyền).
                </p>
              </div>

              {currentUser.rejectionReason && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-left text-xs space-y-1">
                  <div className="font-bold text-rose-900">Lý do từ chối:</div>
                  <div className="text-rose-700">{currentUser.rejectionReason}</div>
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => resetToOwner()}
                  className="w-full sm:w-auto px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Chuyển về tài khoản Xuân Huyền</span>
                </button>
                <button
                  onClick={() => resetToOwner()}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all flex items-center justify-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          )}

          {/* SUSPENDED CASE */}
          {isSuspended && (
            <div className="text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-700 shadow-inner">
                <Lock className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-800 border border-slate-300">
                  <span>Tài khoản tạm khóa</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  TÀI KHOẢN ĐÃ BỊ TẠM KHÓA
                </h1>
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Xin chào <strong className="text-slate-900">{currentUser.name}</strong>.
                  <br />
                  Tài khoản của bạn hiện đã bị tạm khóa bởi Quản trị viên (Xuân Huyền).
                  <br />
                  Vui lòng liên hệ người quản lý để được hỗ trợ mở khóa quyền truy cập.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => resetToOwner()}
                  className="w-full sm:w-auto px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Chuyển về tài khoản Xuân Huyền</span>
                </button>
                <button
                  onClick={() => resetToOwner()}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all flex items-center justify-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          )}

          {/* DEMO TESTER SWITCHER DRAWER / ACCORDION */}
          <div className="mt-8 pt-6 border-t border-slate-200/80">
            <button
              onClick={() => setShowTesterMenu(!showTesterMenu)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Trình giả lập vai trò & Test phân quyền (Sandbox)</span>
              </span>
              <ChevronRight className={`w-4 h-4 transition-transform ${showTesterMenu ? 'rotate-90' : ''}`} />
            </button>

            {showTesterMenu && (
              <div className="mt-3 p-3 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2 animate-in fade-in-50">
                <p className="text-[11px] text-slate-500 mb-2">
                  Bấm vào bất kỳ tài khoản nào bên dưới để kiểm tra trải nghiệm thực tế của từng trạng thái:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {allUsers.map((u) => {
                    const isSelected = u.id === currentUser.id;
                    return (
                      <button
                        key={u.id}
                        onClick={() => switchUser(u.id)}
                        className={`p-2 rounded-xl text-left border text-xs transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-bold text-slate-800 truncate flex items-center gap-1">
                            <span>{u.name}</span>
                            {u.isOwner && <span title="Owner">👑</span>}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono truncate">{u.email}</div>
                        </div>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            u.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : u.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : u.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl w-full mx-auto text-center z-10 text-[11px] text-slate-400 py-2">
        <span>CreatorFlow • Sẵn sàng kiến trúc kết nối Supabase Auth & Row Level Security (RLS)</span>
      </footer>
    </div>
  );
};
