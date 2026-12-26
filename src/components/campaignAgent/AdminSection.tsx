import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Check, LogOut, RefreshCw, Shield, X } from 'lucide-react';

import type { Campaign } from '../../framework/core/campaign/model';
import { Me, TenantRequest, call, post, primary, secondary, card, Toast, input } from './shared';
import { locale, tt } from '../../i18n';

/** Người chưa thuộc công ty nào: gửi yêu cầu tạo công ty, quản trị nền tảng duyệt. */
export const Onboarding: React.FC<{ me: Me; reload: () => Promise<void>; onLogout: () => void; toast: Toast; onCreated: (tenantId: string) => void }> = ({ me, reload, onLogout, toast, onCreated }) => {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = me.requests.find((r) => r.status === 'pending');
  const last = me.requests[0];
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      const r = (await fn()) as Partial<TenantRequest> | undefined;
      toast(ok, '', 'success');
      await reload();
      if (r?.status === 'approved' && r.tenantId) onCreated(r.tenantId);
    } catch (e) {
      toast(tt('Không thực hiện được', 'Could not complete the action'), (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${card} space-y-4`}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0"><Building2 className="w-5 h-5" /></div>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-slate-900">{me.isPlatformAdmin ? tt('Tạo công ty mới', 'Create a new company') : tt('Đưa công ty của bạn lên Campaign Agent', 'Bring your company to Campaign Agent')}</h1>
          <p className="text-xs text-slate-500">{tt('Đăng nhập:', 'Signed in:')} {me.user.email}. {me.isPlatformAdmin ? tt('Bạn là quản trị nền tảng nên công ty được tạo ngay, bạn là owner + approver.', 'You are a platform admin, so the company is created right away and you become owner + approver.') : tt('Nếu công ty bạn đã dùng hệ thống, nhờ owner công ty mời email này. Nếu chưa, gửi yêu cầu tạo công ty bên dưới.', 'If your company already uses the system, ask its owner to invite this email. If not, send a company request below.')}</p>
        </div>
        <button className={secondary} onClick={onLogout}><LogOut className="w-3.5 h-3.5" /> {tt('Thoát', 'Sign out')}</button>
      </div>
      {pending ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 flex flex-wrap items-center gap-2">
          <span className="flex-1">{tt('Yêu cầu tạo', 'Request to create')} <b>{pending.companyName}</b> {tt('đang chờ quản trị nền tảng duyệt.', 'is waiting for a platform admin to approve it.')}</span>
          <button className={secondary} disabled={busy} onClick={() => reload()}><RefreshCw className="w-3.5 h-3.5" /> {tt('Kiểm tra lại', 'Check again')}</button>
          <button className={secondary} disabled={busy} onClick={() => act(() => post(`/api/fw/tenant-requests/${pending.id}/cancel`), tt('Đã hủy yêu cầu', 'Request cancelled'))}>{tt('Hủy yêu cầu', 'Cancel request')}</button>
        </div>
      ) : (
        <>
          {last?.status === 'rejected' && <p className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">{tt('Yêu cầu', 'Request')} "{last.companyName}" {tt('bị từ chối:', 'was declined:')} {last.reason}</p>}
          <div className="grid gap-2">
            <input className={input} placeholder={tt('Tên công ty (vd: Công ty TNHH Balo Đông Á)', 'Company name (e.g. Dong A Backpack Co., Ltd)')} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
            <textarea className={input} rows={3} placeholder={tt('Giới thiệu ngắn: ngành hàng, nhu cầu booking KOL/KOC… (không bắt buộc)', 'Short intro: industry, KOL/KOC booking needs… (optional)')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            <div><button className={primary} disabled={busy || name.trim().length < 2} onClick={() => act(() => post('/api/fw/tenant-requests', { companyName: name, note }), me.isPlatformAdmin ? tt('Đã tạo công ty', 'Company created') : tt('Đã gửi yêu cầu', 'Request sent'))}>{me.isPlatformAdmin ? tt('Tạo công ty', 'Create company') : tt('Gửi yêu cầu tạo công ty', 'Request company creation')}</button></div>
          </div>
          <p className="text-[11px] text-slate-400">{tt('Khi được duyệt, bạn thành owner + approver của công ty mới, tự mời thành viên và nhập danh sách KOC. Không cần API key. Dữ liệu các công ty tách biệt hoàn toàn.', 'Once approved, you become owner + approver of the new company, can invite members and import a creator list. No API key needed. Each company\'s data is fully separate.')}</p>
        </>
      )}
    </div>
  );
};

/** Quản trị nền tảng: duyệt công ty đăng ký, tạm khóa/mở lại. Không xem được dữ liệu bên trong công ty. */
export const AdminPanel: React.FC<{ toast: Toast; onChanged: () => void }> = ({ toast, onChanged }) => {
  const [requests, setRequests] = useState<TenantRequest[]>([]);
  const [tenants, setTenants] = useState<Array<{ tenantId: string; name: string; status: string; members: number; createdAt: string }>>([]);
  const [joins, setJoins] = useState<Array<{ id: string; email: string; tenantName: string; createdAt: string }>>([]);
  const [users, setUsers] = useState<Array<{ userId: string; email: string; name: string | null; blocked: boolean; isPlatformAdmin: boolean; tenants: Array<{ tenantId: string; name: string; roles: string[] }> }>>([]);
  const [joinRole, setJoinRole] = useState<Record<string, 'viewer' | 'approver'>>({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [r, t, j] = await Promise.all([call<TenantRequest[]>('/api/fw/admin/tenant-requests'), call<typeof tenants>('/api/fw/admin/tenants'), call<typeof joins>('/api/fw/admin/join-requests')]);
    call<typeof users>('/api/fw/admin/users').then(setUsers).catch(() => undefined);
    setRequests(r);
    setTenants(t);
    setJoins(j);
  }, []);
  useEffect(() => { load().catch((e) => toast(tt('Không tải được', 'Could not load'), e.message, 'error')); }, [load, toast]);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, '', 'success');
      onChanged();
    } catch (e) {
      toast(tt('Không thực hiện được', 'Could not complete the action'), (e as Error).message, 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };
  const pending = requests.filter((r) => r.status === 'pending');
  const [acc, setAcc] = useState({ email: '', name: '', username: '', password: '' });
  const accOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acc.email.trim()) && acc.password.length >= 8;
  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-1">{tt('Tạo tài khoản đăng nhập bằng mật khẩu', 'Create a password sign-in account')}</h2>
        <p className="text-xs text-slate-500 mb-3">{tt('Dùng cho người không đăng nhập bằng Google. Nhập lại email đã có để đặt lại mật khẩu. Sau khi tạo, thêm họ vào công ty ở mục Thành viên.', 'For people who do not sign in with Google. Enter an existing email to reset its password. After creating it, add them to the company under Members.')}</p>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input className={input} type="email" placeholder="Email" value={acc.email} onChange={(e) => setAcc({ ...acc, email: e.target.value })} />
          <input className={input} placeholder={tt('Tên hiển thị (tùy chọn)', 'Display name (optional)')} value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} />
          <input className={input} autoCapitalize="none" placeholder={tt('Tên tài khoản để đăng nhập, vd: demo (tùy chọn)', 'Sign-in username, e.g. demo (optional)')} value={acc.username} onChange={(e) => setAcc({ ...acc, username: e.target.value })} />
          <input className={input} type="password" autoComplete="new-password" placeholder={tt('Mật khẩu (từ 8 ký tự)', 'Password (8+ characters)')} value={acc.password} onChange={(e) => setAcc({ ...acc, password: e.target.value })} />
          <button className={primary} disabled={busy || !accOk} onClick={() => act(() => post('/api/fw/admin/users/password', { email: acc.email.trim(), name: acc.name, username: acc.username.trim(), password: acc.password }).then(() => setAcc({ email: '', name: '', username: '', password: '' })), tt('Đã lưu tài khoản', 'Account saved'))}>{tt('Lưu', 'Save')}</button>
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1.5"><Shield className="w-4 h-4 text-rose-500" /> {tt('Yêu cầu tạo công ty (', 'Company requests (')}{pending.length} {tt('chờ duyệt)', 'awaiting approval)')}</h2>
        {pending.length === 0 && <p className="text-xs text-slate-400">{tt('Không có yêu cầu nào đang chờ.', 'No requests are waiting.')}</p>}
        <div className="space-y-2">
          {pending.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-100 p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm text-slate-900 flex-1">{r.companyName}</b>
                <span className="text-slate-500">{r.email} · {new Date(r.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              {r.note && <p className="text-slate-600">{r.note}</p>}
              <div className="flex gap-2 pt-1">
                <button className={primary} disabled={busy} onClick={() => act(() => post(`/api/fw/admin/tenant-requests/${r.id}/approve`), tt(`Đã tạo công ty ${r.companyName}`, `Company ${r.companyName} created`))}><Check className="w-3.5 h-3.5" /> {tt('Duyệt & tạo công ty', 'Approve & create company')}</button>
                <button className={secondary} disabled={busy} onClick={() => { const reason = prompt(tt('Lý do từ chối (người gửi sẽ thấy):', 'Reason for declining (the sender will see it):')); if (reason?.trim()) act(() => post(`/api/fw/admin/tenant-requests/${r.id}/reject`, { reason }), tt('Đã từ chối', 'Declined')); }}><X className="w-3.5 h-3.5" /> {tt('Từ chối', 'Decline')}</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2">{tt('Yêu cầu vào công ty (', 'Requests to join a company (')}{joins.length})</h2>
        <p className="text-xs text-slate-500 mb-2">{tt('Người có tài khoản gõ tên công ty nhưng không có mã. Bạn duyệt ở đây, hoặc chủ công ty đó duyệt trong Cài đặt công ty.', 'People who typed a company name without a code. You approve here, or that company\'s owner approves in Company settings.')}</p>
        {joins.length === 0 && <p className="text-xs text-slate-400">{tt('Không có ai đang chờ.', 'Nobody is waiting.')}</p>}
        <div className="space-y-2">
          {joins.map((j) => (
            <div key={j.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 p-3 text-xs">
              <b className="text-slate-900">{j.email}</b>
              <span className="text-slate-500 flex-1">→ {j.tenantName} · {new Date(j.createdAt).toLocaleString(locale())}</span>
              <select className={input} style={{ width: 'auto' }} value={joinRole[j.id] ?? 'viewer'} onChange={(e) => setJoinRole({ ...joinRole, [j.id]: e.target.value as 'viewer' | 'approver' })}>
                <option value="viewer">{tt('Người xem', 'Viewer')}</option>
                <option value="approver">{tt('Người duyệt', 'Approver')}</option>
              </select>
              <button className={primary} disabled={busy} onClick={() => act(() => post(`/api/fw/admin/join-requests/${j.id}/approve`, { roles: [joinRole[j.id] ?? 'viewer'] }), tt(`Đã cho ${j.email} vào ${j.tenantName}`, `${j.email} was added to ${j.tenantName}`))}>{tt('Duyệt', 'Approve')}</button>
              <button className={secondary} disabled={busy} onClick={() => act(() => post(`/api/fw/admin/join-requests/${j.id}/reject`, {}), tt('Đã từ chối', 'Declined'))}>{tt('Từ chối', 'Decline')}</button>
            </div>
          ))}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2">{tt('Người dùng trong hệ thống (', 'Users in the system (')}{users.length})</h2>
        <p className="text-xs text-slate-500 mb-2">{tt('Kick sẽ gỡ người đó khỏi mọi công ty, thu hồi phiên đăng nhập và kết nối Gmail/Zalo/TikTok, rồi chặn họ đăng nhập lại. Có thể khôi phục sau.', 'Kicking removes the person from every company, revokes their sessions and Gmail/Zalo/TikTok connections, and blocks them from signing in again. You can restore them later.')}</p>
        <div className="divide-y divide-slate-100">
          {users.map((u) => (
            <div key={u.userId} className="flex flex-wrap items-center gap-2 py-2 text-xs">
              <div className="min-w-0 flex-1">
                <b className="text-slate-900">{u.email}</b>{u.name ? <span className="text-slate-500"> · {u.name}</span> : null}
                <p className="text-slate-400">{u.tenants.length ? u.tenants.map((t) => `${t.name} (${t.roles.join(', ')})`).join(' · ') : tt('Chưa thuộc công ty nào', 'Not in any company')}</p>
              </div>
              {u.isPlatformAdmin ? <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">{tt('Admin hệ thống', 'System admin')}</span>
                : u.blocked ? (<><span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">{tt('Đã bị chặn', 'Blocked')}</span><button className={secondary} disabled={busy} onClick={() => act(() => post(`/api/fw/admin/users/${u.userId}/restore`, {}), tt(`Đã khôi phục ${u.email}`, `Restored ${u.email}`))}>{tt('Khôi phục', 'Restore')}</button></>)
                : <button className="inline-flex items-center rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50" disabled={busy} onClick={() => { if (confirm(tt(`Kick ${u.email} khỏi hệ thống? Họ sẽ bị gỡ khỏi mọi công ty và không đăng nhập lại được cho tới khi bạn khôi phục.`, `Kick ${u.email} from the system? They will be removed from every company and cannot sign in until you restore them.`))) act(() => post(`/api/fw/admin/users/${u.userId}/kick`, {}), tt(`Đã kick ${u.email}`, `Kicked ${u.email}`)); }}>{tt('Kick khỏi hệ thống', 'Kick from system')}</button>}
            </div>
          ))}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2">{tt('Các công ty (', 'Companies (')}{tenants.length})</h2>
        <table className="w-full text-xs">
          <thead className="text-slate-400 text-left"><tr><th className="py-1">{tt('Công ty', 'Company')}</th><th>{tt('Mã', 'Code')}</th><th>{tt('Thành viên', 'Members')}</th><th>{tt('Trạng thái', 'Status')}</th><th /></tr></thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.tenantId} className="border-t border-slate-100">
                <td className="py-1.5 font-semibold text-slate-800">{t.name}</td>
                <td className="text-slate-500">{t.tenantId}</td>
                <td>{t.members}</td>
                <td className={t.status === 'active' ? 'text-emerald-600' : 'text-rose-600'}>{t.status === 'active' ? tt('hoạt động', 'active') : tt('tạm khóa', 'suspended')}</td>
                <td className="text-right">
                  <button className={secondary} disabled={busy} onClick={() => { const next = t.status === 'active' ? 'suspended' : 'active'; if (next === 'active' || confirm(tt(`Tạm khóa ${t.name}? Mọi tác vụ của công ty này sẽ dừng.`, `Suspend ${t.name}? All of this company's tasks will stop.`))) act(() => post(`/api/fw/admin/tenants/${t.tenantId}/status`, { status: next }), next === 'active' ? tt('Đã mở lại', 'Reactivated') : tt('Đã tạm khóa', 'Suspended')); }}>
                    {t.status === 'active' ? tt('Tạm khóa', 'Suspend') : tt('Mở lại', 'Reactivate')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-slate-400 mt-2">{tt('Quản trị nền tảng chỉ thấy thông tin chung; không xem được campaign, KOC hay tin nhắn bên trong công ty.', 'Platform admins only see general information; they cannot see campaigns, creators or messages inside a company.')}</p>
      </section>
    </div>
  );
};
