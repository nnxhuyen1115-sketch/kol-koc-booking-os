import React, { useState } from 'react';
import { Building2, KeyRound, Loader2, LogIn, LogOut, Plus, Send, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { workspaceApi } from '../../services/workspace';

/**
 * Cổng vào app:
 *  - chưa đăng nhập → đăng nhập Google;
 *  - đã đăng nhập nhưng chưa thuộc công ty nào (hoặc bấm "Thêm công ty") → vào công ty có sẵn / tạo công ty mới.
 * Không có công ty mặc định.
 */

const card = 'bg-white rounded-2xl border border-slate-200 p-5';
const input = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-300 focus:ring-2 focus:ring-rose-100';
const primary = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50';
const secondary = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50';

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-slate-50 flex items-start justify-center px-4 py-12">
    <div className="w-full max-w-xl space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-violet-500 text-white flex items-center justify-center font-bold">CF</div>
        <div>
          <div className="text-lg font-extrabold text-slate-900">CreatorFlow</div>
          <div className="text-xs text-slate-500">Quản lý Creator & Booking cho nhiều công ty</div>
        </div>
      </div>
      {children}
    </div>
  </div>
);

export const LoginScreen: React.FC = () => {
  const expired = new URLSearchParams(window.location.search).get('login') === 'expired';
  return (
    <Shell>
      <div className={`${card} space-y-4 text-center`}>
        <h1 className="text-xl font-bold text-slate-900">Đăng nhập</h1>
        <p className="text-sm text-slate-500">Dùng tài khoản Google công việc. Sau khi đăng nhập, bạn chọn công ty để làm việc; mỗi công ty chỉ thấy dữ liệu của mình.</p>
        {expired && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">Phiên đăng nhập trước đã hết hạn. Bấm đăng nhập lần nữa.</p>}
        <a className={primary} href="/api/fw/auth/login"><LogIn className="w-4 h-4" /> Đăng nhập bằng Google</a>
      </div>
    </Shell>
  );
};

export const CompanyChooser: React.FC<{ onDone?: () => void; onCancel?: () => void }> = ({ onDone, onCancel }) => {
  const { me, reloadMe, switchTenant, logout } = useAuth();
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [newName, setNewName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  if (!me) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };
  const join = () =>
    run(async () => {
      const r = await workspaceApi.join(name, code.trim() || undefined);
      await reloadMe();
      if (r.joined) {
        switchTenant(r.tenant.tenantId);
        onDone?.();
      } else {
        setMsg({ type: 'ok', text: `Đã gửi yêu cầu vào "${r.request.tenantName}". Khi chủ công ty duyệt, bạn bấm "Kiểm tra lại".` });
        setName('');
      }
    });
  const create = () =>
    run(async () => {
      const r = await workspaceApi.requestCompany(newName, note);
      const m = await reloadMe();
      if (r.status === 'approved' && r.tenantId && m?.tenants.some((t) => t.tenantId === r.tenantId)) {
        switchTenant(r.tenantId);
        onDone?.();
      } else setMsg({ type: 'ok', text: 'Đã gửi yêu cầu tạo công ty. Quản trị nền tảng duyệt xong là bạn vào được.' });
    });

  const pendingJoins = me.joinRequests.filter((r) => r.status === 'pending');
  const pendingCreate = me.requests.find((r) => r.status === 'pending');
  const lastRejected = [...me.joinRequests, ...me.requests].find((r) => r.status === 'rejected');

  return (
    <Shell>
      <div className={`${card} space-y-4`}>
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h1 className="text-lg font-bold text-slate-900">{me.tenants.length ? 'Thêm công ty' : 'Bạn làm ở công ty nào?'}</h1>
            <p className="text-xs text-slate-500">Đăng nhập: {me.user.email}</p>
          </div>
          {onCancel ? (
            <button className="text-slate-400 hover:text-slate-700" onClick={onCancel} aria-label="Đóng"><X className="w-5 h-5" /></button>
          ) : (
            <button className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1" onClick={logout}><LogOut className="w-3.5 h-3.5" /> Đăng xuất</button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {([['join', 'Vào công ty có sẵn', Building2], ['create', 'Tạo công ty mới', Plus]] as const).map(([k, label, Icon]) => (
            <button key={k} onClick={() => (setMode(k), setMsg(null))} className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 ${mode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {mode === 'join' ? (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Tên công ty</span>
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="vd: SAKOS" autoFocus />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" /> Mã mời <span className="font-normal text-slate-400">(nếu có)</span></span>
              <input className={`${input} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="vd: SAKOS-7K2P-QM4X" />
            </label>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <b>Có mã mời</b> (chủ công ty gửi): vào xem được ngay. <b>Không có mã</b>: hệ thống gửi yêu cầu, chủ công ty duyệt thì bạn mới xem được dữ liệu.
            </p>
            <button className={`${primary} w-full`} disabled={busy || name.trim().length < 2} onClick={join}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : code.trim() ? <LogIn className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              {code.trim() ? 'Vào công ty' : 'Gửi yêu cầu tham gia'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Tên công ty mới</span>
              <input className={input} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="vd: Công ty TNHH ABC" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Ghi chú cho quản trị <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
              <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ngành hàng, website…" />
            </label>
            <p className="text-[11px] text-slate-500">Bạn sẽ là chủ công ty. {me.isPlatformAdmin ? 'Bạn là quản trị nền tảng nên công ty được tạo ngay.' : 'Quản trị nền tảng duyệt trước khi dùng.'}</p>
            <button className={`${primary} w-full`} disabled={busy || newName.trim().length < 2 || Boolean(pendingCreate)} onClick={create}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} {me.isPlatformAdmin ? 'Tạo công ty' : 'Gửi yêu cầu tạo công ty'}
            </button>
          </div>
        )}

        {msg && <p className={`text-xs rounded-lg px-3 py-2 ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</p>}
      </div>

      {(pendingJoins.length > 0 || pendingCreate || lastRejected) && (
        <div className={`${card} space-y-2`}>
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Yêu cầu của bạn</h2>
            <button className="text-xs text-rose-600 hover:underline" onClick={() => run(async () => { const m = await reloadMe(); const t = m?.tenants[0]; if (t && !me.tenants.length) { switchTenant(t.tenantId); onDone?.(); } })}>Kiểm tra lại</button>
          </div>
          {pendingJoins.map((r) => (
            <div key={r.id} className="flex items-center gap-2 text-xs">
              <span className="flex-1">Vào <b>{r.tenantName}</b> · đang chờ chủ công ty duyệt</span>
              <button className="text-slate-500 underline" onClick={() => run(async () => { await workspaceApi.cancelJoin(r.id); await reloadMe(); })}>Hủy</button>
            </div>
          ))}
          {pendingCreate && (
            <div className="flex items-center gap-2 text-xs">
              <span className="flex-1">Tạo <b>{pendingCreate.companyName}</b> · đang chờ quản trị nền tảng duyệt</span>
              <button className="text-slate-500 underline" onClick={() => run(async () => { await workspaceApi.cancelCompanyRequest(pendingCreate.id); await reloadMe(); })}>Hủy</button>
            </div>
          )}
          {lastRejected && <p className="text-xs text-rose-700">Một yêu cầu bị từ chối{lastRejected.reason ? `: ${lastRejected.reason}` : '.'}</p>}
        </div>
      )}
    </Shell>
  );
};

export const WorkspaceLoading: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>
);
