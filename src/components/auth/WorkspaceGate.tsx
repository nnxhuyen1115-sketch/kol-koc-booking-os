import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, Loader2, LogOut, Plus, Send, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { workspaceApi } from '../../services/workspace';
import { LanguageSwitch, tt, useI18n } from '../../i18n';
import { LoginHero } from './LoginHero';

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
          <div className="text-xs text-slate-500">{tt('Quản lý Creator & Booking cho nhiều công ty', 'Creator & booking management for multiple companies')}</div>
        </div>
        <LanguageSwitch className="ml-auto" />
      </div>
      {children}
    </div>
  </div>
);

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

/** Màn chào 2 giây (linh vật Flo + "Xin chào") trước khi hiện form đăng nhập. */
export const WelcomeSplash: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { t } = useI18n();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setLeaving(true), 1650);
    const b = window.setTimeout(onDone, 2000);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [onDone]);
  return (
    <div role="status" aria-live="polite" className={`welcome-splash fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 px-6 text-center ${leaving ? 'welcome-out' : ''}`}>
      <img src="/mascot/flo-laptop.png" alt="Flo" width={900} height={632} className="welcome-flo h-auto w-[min(420px,80vw)] select-none" draggable={false} />
      <h1 className="welcome-text text-4xl font-bold tracking-tight text-rose-700">{t('Xin chào!', 'Hello!')}</h1>
      <p className="welcome-text text-sm text-rose-500" style={{ animationDelay: '.15s' }}>{t('Chào mừng bạn đến với Creator Flow', 'Welcome to Creator Flow')}</p>
    </div>
  );
};

export const LoginScreen: React.FC = () => {
  const [welcome, setWelcome] = useState(true);
  const { t } = useI18n();
  const expired = new URLSearchParams(window.location.search).get('login') === 'expired';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signup, setSignup] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await fetch(signup ? '/api/fw/auth/register' : '/api/fw/auth/password', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { message?: string };
        setError(body.message ?? (signup ? t('Không tạo được tài khoản.', 'Could not create the account.') : t('Không đăng nhập được.', 'Could not sign in.')));
        return;
      }
      window.location.assign('/?view=campaign-agent');
    } catch {
      setError(t('Không kết nối được máy chủ. Thử lại sau.', 'Could not reach the server. Please try again.'));
    } finally {
      setBusy(false);
    }
  };
  const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100';
  if (welcome) return <WelcomeSplash onDone={() => setWelcome(false)} />;
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-[#fcf8fa]">
      <div
        className="login-hero relative hidden lg:flex flex-col justify-between overflow-hidden bg-rose-700 p-14 text-white"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`); }}
      >
        <span className="login-blob login-blob-a" /><span className="login-blob login-blob-b" /><span className="login-blob login-blob-c" />
        <div className="relative flex items-center gap-2.5 text-lg font-semibold tracking-tight"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-sm font-bold text-rose-700 shadow-lg shadow-rose-900/30">CF</span> CreatorFlow</div>
        <div className="relative space-y-8">
          <h2 className="login-rise login-shimmer max-w-md text-[36px] font-semibold leading-tight tracking-tight">{t('Booking KOL/KOC gọn gàng, mọi bước do bạn duyệt.', 'Tidy KOL/KOC booking, every step approved by you.')}</h2>
          <LoginHero />
        </div>
        <p className="relative text-xs text-rose-200">© CreatorFlow</p>
      </div>
      <div className="relative flex items-center justify-center overflow-hidden p-6">
        <span className="login-ring -right-24 -top-24 h-72 w-72" /><span className="login-ring -bottom-32 -left-20 h-96 w-96" style={{ animationDelay: '-3s' }} /><span className="login-ring bottom-24 right-10 h-40 w-40" style={{ animationDelay: '-5s' }} />
        <LanguageSwitch className="absolute right-6 top-6" />
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden mb-8 flex items-center gap-2 text-base font-semibold text-slate-900"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-700 text-sm font-bold text-white">CF</span> CreatorFlow</div>
          <div className="login-card-wrap login-rise"><div className="login-card space-y-5 p-8">
            <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{signup ? t('Tạo tài khoản', 'Create account') : t('Đăng nhập', 'Sign in')}</h1>
            {expired && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">{t('Phiên đăng nhập đã hết hạn.', 'Your session has expired.')}</p>}
            <form onSubmit={submit} className="space-y-3">
              <input className={field} type={signup ? 'email' : 'text'} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={signup ? 'Email' : t('Email hoặc tên tài khoản (vd: demo)', 'Email or username (e.g. demo)')} value={email} onChange={(e) => setEmail(e.target.value)} required />
              <input className={field} type="password" autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? t('Mật khẩu (từ 8 ký tự)', 'Password (8+ characters)') : t('Mật khẩu', 'Password')} value={password} onChange={(e) => setPassword(e.target.value)} required />
              {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
              <button type="submit" disabled={busy || !email || !password} className="login-btn flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-transform disabled:opacity-50">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} {signup ? t('Tạo tài khoản', 'Create account') : t('Đăng nhập', 'Sign in')}
              </button>
            </form>
            <div className="flex items-center gap-3 text-[11px] text-slate-400"><span className="h-px flex-1 bg-slate-200" />{t('hoặc', 'or')}<span className="h-px flex-1 bg-slate-200" /></div>
            <a href="/api/fw/auth/login" className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
              <GoogleMark /> {t('Tiếp tục với Google', 'Continue with Google')}
            </a>
            <p className="text-center text-xs text-slate-500">
              {signup ? t('Đã có tài khoản?', 'Already have an account?') : t('Chưa có tài khoản?', "Don't have an account?")}{' '}
              <button type="button" className="font-semibold text-rose-700 hover:underline" onClick={() => { setSignup(!signup); setError(''); }}>
                {signup ? t('Đăng nhập', 'Sign in') : t('Tạo tài khoản', 'Create account')}
              </button>
            </p>
          </div></div>
          <p className="mt-5 text-center text-[11px] text-slate-400"><a href="/terms.html" className="hover:underline">{t('Điều khoản', 'Terms')}</a> · <a href="/privacy.html" className="hover:underline">{t('Chính sách riêng tư', 'Privacy policy')}</a></p>
        </div>
      </div>
    </div>
  );
};

export const CompanyChooser: React.FC<{ onDone?: () => void; onCancel?: () => void }> = ({ onDone, onCancel }) => {
  const { t, lang } = useI18n();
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
        return;
      }
      setMsg({ type: 'ok', text: t(`Đã gửi yêu cầu vào "${r.request.tenantName}". Khi được duyệt, bạn bấm "Kiểm tra lại".`, `Request to join "${r.request.tenantName}" sent. Once it is approved, press "Check again".`) });
      setName('');
      setCode('');
    });
  const create = () =>
    run(async () => {
      const r = await workspaceApi.requestCompany(newName, note);
      const m = await reloadMe();
      if (r.status === 'approved' && r.tenantId && m?.tenants.some((t) => t.tenantId === r.tenantId)) {
        switchTenant(r.tenantId);
        onDone?.();
      } else setMsg({ type: 'ok', text: t('Đã gửi yêu cầu tạo công ty. Quản trị nền tảng duyệt xong là bạn vào được.', 'Company request sent. You can enter once a platform admin approves it.') });
    });

  const pendingJoins = me.joinRequests.filter((r) => r.status === 'pending');
  const pendingCreate = me.requests.find((r) => r.status === 'pending');
  const lastRejected = [...me.joinRequests, ...me.requests].find((r) => r.status === 'rejected');

  return (
    <Shell>
      <div className={`${card} space-y-4`}>
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h1 className="text-lg font-bold text-slate-900">{me.tenants.length ? t('Thêm công ty', 'Add a company') : t('Bạn làm ở công ty nào?', 'Which company do you work at?')}</h1>
            <p className="text-xs text-slate-500">{t('Đăng nhập', 'Signed in')}: {me.user.email}</p>
          </div>
          {onCancel ? (
            <button className="text-slate-400 hover:text-slate-700" onClick={onCancel} aria-label={t('Đóng', 'Close')}><X className="w-5 h-5" /></button>
          ) : (
            <button className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1" onClick={logout}><LogOut className="w-3.5 h-3.5" /> {t('Đăng xuất', 'Sign out')}</button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {([['join', t('Vào công ty có sẵn', 'Join an existing company'), Building2], ['create', t('Tạo công ty mới', 'Create a new company'), Plus]] as const).map(([k, label, Icon]) => (
            <button key={k} onClick={() => (setMode(k), setMsg(null))} className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 ${mode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {mode === 'join' ? (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">{t('Tên công ty', 'Company name')}</span>
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('vd: SAKOS', 'e.g. SAKOS')} autoFocus />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" /> {t('Mã mời', 'Invite code')} <span className="font-normal text-slate-400">{t('(nếu có)', '(if you have one)')}</span></span>
              <input className={`${input} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('vd: SAKOS-7K2P-QM4X', 'e.g. SAKOS-7K2P-QM4X')} />
            </label>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {lang === 'en' ? <>With or without an invite code, a request is sent. You can see the data once the company owner or the system admin approves it.</> : <>Có mã mời hay không thì hệ thống cũng gửi yêu cầu. Chủ công ty hoặc Admin hệ thống duyệt thì bạn mới xem được dữ liệu.</>}
            </p>
            <button className={`${primary} w-full`} disabled={busy || name.trim().length < 2} onClick={join}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t('Gửi yêu cầu tham gia', 'Request to join')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">{t('Tên công ty mới', 'New company name')}</span>
              <input className={input} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('vd: Công ty TNHH ABC', 'e.g. ABC Co., Ltd')} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">{t('Ghi chú cho quản trị', 'Note for the admin')} <span className="font-normal text-slate-400">{t('(không bắt buộc)', '(optional)')}</span></span>
              <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Ngành hàng, website…', 'Industry, website…')} />
            </label>
            <p className="text-[11px] text-slate-500">{t('Bạn sẽ là chủ công ty.', 'You will be the company owner.')} {me.isPlatformAdmin ? t('Bạn là quản trị nền tảng nên công ty được tạo ngay.', 'You are a platform admin, so the company is created right away.') : t('Quản trị nền tảng duyệt trước khi dùng.', 'A platform admin approves it before use.')}</p>
            <button className={`${primary} w-full`} disabled={busy || newName.trim().length < 2 || Boolean(pendingCreate)} onClick={create}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} {me.isPlatformAdmin ? t('Tạo công ty', 'Create company') : t('Gửi yêu cầu tạo công ty', 'Request company creation')}
            </button>
          </div>
        )}

        {msg && <p className={`text-xs rounded-lg px-3 py-2 ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</p>}
      </div>

      {(pendingJoins.length > 0 || pendingCreate || lastRejected) && (
        <div className={`${card} space-y-2`}>
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('Yêu cầu của bạn', 'Your requests')}</h2>
            <button className="text-xs text-rose-600 hover:underline" onClick={() => run(async () => { const m = await reloadMe(); const t = m?.tenants[0]; if (t && !me.tenants.length) { switchTenant(t.tenantId); onDone?.(); } })}>{t('Kiểm tra lại', 'Check again')}</button>
          </div>
          {pendingJoins.map((r) => (
            <div key={r.id} className="flex items-center gap-2 text-xs">
              <span className="flex-1">{t('Vào', 'Join')} <b>{r.tenantName}</b> · {t('đang chờ chủ công ty duyệt', 'waiting for the owner to approve')}</span>
              <button className="text-slate-500 underline" onClick={() => run(async () => { await workspaceApi.cancelJoin(r.id); await reloadMe(); })}>{t('Hủy', 'Cancel')}</button>
            </div>
          ))}
          {pendingCreate && (
            <div className="flex items-center gap-2 text-xs">
              <span className="flex-1">{t('Tạo', 'Create')} <b>{pendingCreate.companyName}</b> · {t('đang chờ quản trị nền tảng duyệt', 'waiting for a platform admin to approve')}</span>
              <button className="text-slate-500 underline" onClick={() => run(async () => { await workspaceApi.cancelCompanyRequest(pendingCreate.id); await reloadMe(); })}>{t('Hủy', 'Cancel')}</button>
            </div>
          )}
          {lastRejected && <p className="text-xs text-rose-700">{t('Một yêu cầu bị từ chối', 'A request was declined')}{lastRejected.reason ? `: ${lastRejected.reason}` : '.'}</p>}
        </div>
      )}
    </Shell>
  );
};

export const WorkspaceLoading: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>
);
