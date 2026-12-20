import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Check, LogOut, RefreshCw, Shield, X } from 'lucide-react';

import type { Campaign } from '../../framework/core/campaign/model';
import { Me, TenantRequest, call, post, primary, secondary, card, Toast, input } from './shared';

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
      toast('Không thực hiện được', (e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${card} space-y-4`}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0"><Building2 className="w-5 h-5" /></div>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-slate-900">{me.isPlatformAdmin ? 'Tạo công ty mới' : 'Đưa công ty của bạn lên Campaign Agent'}</h1>
          <p className="text-xs text-slate-500">Đăng nhập: {me.user.email}. {me.isPlatformAdmin ? 'Bạn là quản trị nền tảng nên công ty được tạo ngay, bạn là owner + approver.' : 'Nếu công ty bạn đã dùng hệ thống, nhờ owner công ty mời email này. Nếu chưa, gửi yêu cầu tạo công ty bên dưới.'}</p>
        </div>
        <button className={secondary} onClick={onLogout}><LogOut className="w-3.5 h-3.5" /> Thoát</button>
      </div>
      {pending ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 flex flex-wrap items-center gap-2">
          <span className="flex-1">Yêu cầu tạo <b>{pending.companyName}</b> đang chờ quản trị nền tảng duyệt.</span>
          <button className={secondary} disabled={busy} onClick={() => reload()}><RefreshCw className="w-3.5 h-3.5" /> Kiểm tra lại</button>
          <button className={secondary} disabled={busy} onClick={() => act(() => post(`/api/fw/tenant-requests/${pending.id}/cancel`), 'Đã hủy yêu cầu')}>Hủy yêu cầu</button>
        </div>
      ) : (
        <>
          {last?.status === 'rejected' && <p className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">Yêu cầu "{last.companyName}" bị từ chối: {last.reason}</p>}
          <div className="grid gap-2">
            <input className={input} placeholder="Tên công ty (vd: Công ty TNHH Balo Đông Á)" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
            <textarea className={input} rows={3} placeholder="Giới thiệu ngắn: ngành hàng, nhu cầu booking KOL/KOC… (không bắt buộc)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            <div><button className={primary} disabled={busy || name.trim().length < 2} onClick={() => act(() => post('/api/fw/tenant-requests', { companyName: name, note }), me.isPlatformAdmin ? 'Đã tạo công ty' : 'Đã gửi yêu cầu')}>{me.isPlatformAdmin ? 'Tạo công ty' : 'Gửi yêu cầu tạo công ty'}</button></div>
          </div>
          <p className="text-[11px] text-slate-400">Khi được duyệt, bạn thành owner + approver của công ty mới, tự mời thành viên và nhập danh sách KOC. Không cần API key. Dữ liệu các công ty tách biệt hoàn toàn.</p>
        </>
      )}
    </div>
  );
};

/** Quản trị nền tảng: duyệt công ty đăng ký, tạm khóa/mở lại. Không xem được dữ liệu bên trong công ty. */
export const AdminPanel: React.FC<{ toast: Toast; onChanged: () => void }> = ({ toast, onChanged }) => {
  const [requests, setRequests] = useState<TenantRequest[]>([]);
  const [tenants, setTenants] = useState<Array<{ tenantId: string; name: string; status: string; members: number; createdAt: string }>>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [r, t] = await Promise.all([call<TenantRequest[]>('/api/fw/admin/tenant-requests'), call<typeof tenants>('/api/fw/admin/tenants')]);
    setRequests(r);
    setTenants(t);
  }, []);
  useEffect(() => { load().catch((e) => toast('Không tải được', e.message, 'error')); }, [load, toast]);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, '', 'success');
      onChanged();
    } catch (e) {
      toast('Không thực hiện được', (e as Error).message, 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };
  const pending = requests.filter((r) => r.status === 'pending');
  const [acc, setAcc] = useState({ email: '', name: '', password: '' });
  const accOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acc.email.trim()) && acc.password.length >= 8;
  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-1">Tạo tài khoản đăng nhập bằng mật khẩu</h2>
        <p className="text-xs text-slate-500 mb-3">Dùng cho người không đăng nhập bằng Google. Nhập lại email đã có để đặt lại mật khẩu. Sau khi tạo, thêm họ vào công ty ở mục Thành viên.</p>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input className={input} type="email" placeholder="Email" value={acc.email} onChange={(e) => setAcc({ ...acc, email: e.target.value })} />
          <input className={input} placeholder="Tên hiển thị (tùy chọn)" value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} />
          <input className={input} type="password" autoComplete="new-password" placeholder="Mật khẩu (từ 8 ký tự)" value={acc.password} onChange={(e) => setAcc({ ...acc, password: e.target.value })} />
          <button className={primary} disabled={busy || !accOk} onClick={() => act(() => post('/api/fw/admin/users/password', { email: acc.email.trim(), name: acc.name, password: acc.password }).then(() => setAcc({ email: '', name: '', password: '' })), 'Đã lưu tài khoản')}>Lưu</button>
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1.5"><Shield className="w-4 h-4 text-rose-500" /> Yêu cầu tạo công ty ({pending.length} chờ duyệt)</h2>
        {pending.length === 0 && <p className="text-xs text-slate-400">Không có yêu cầu nào đang chờ.</p>}
        <div className="space-y-2">
          {pending.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-100 p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm text-slate-900 flex-1">{r.companyName}</b>
                <span className="text-slate-500">{r.email} · {new Date(r.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              {r.note && <p className="text-slate-600">{r.note}</p>}
              <div className="flex gap-2 pt-1">
                <button className={primary} disabled={busy} onClick={() => act(() => post(`/api/fw/admin/tenant-requests/${r.id}/approve`), `Đã tạo công ty ${r.companyName}`)}><Check className="w-3.5 h-3.5" /> Duyệt & tạo công ty</button>
                <button className={secondary} disabled={busy} onClick={() => { const reason = prompt('Lý do từ chối (người gửi sẽ thấy):'); if (reason?.trim()) act(() => post(`/api/fw/admin/tenant-requests/${r.id}/reject`, { reason }), 'Đã từ chối'); }}><X className="w-3.5 h-3.5" /> Từ chối</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900 mb-2">Các công ty ({tenants.length})</h2>
        <table className="w-full text-xs">
          <thead className="text-slate-400 text-left"><tr><th className="py-1">Công ty</th><th>Mã</th><th>Thành viên</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.tenantId} className="border-t border-slate-100">
                <td className="py-1.5 font-semibold text-slate-800">{t.name}</td>
                <td className="text-slate-500">{t.tenantId}</td>
                <td>{t.members}</td>
                <td className={t.status === 'active' ? 'text-emerald-600' : 'text-rose-600'}>{t.status === 'active' ? 'hoạt động' : 'tạm khóa'}</td>
                <td className="text-right">
                  <button className={secondary} disabled={busy} onClick={() => { const next = t.status === 'active' ? 'suspended' : 'active'; if (next === 'active' || confirm(`Tạm khóa ${t.name}? Mọi tác vụ của công ty này sẽ dừng.`)) act(() => post(`/api/fw/admin/tenants/${t.tenantId}/status`, { status: next }), next === 'active' ? 'Đã mở lại' : 'Đã tạm khóa'); }}>
                    {t.status === 'active' ? 'Tạm khóa' : 'Mở lại'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-slate-400 mt-2">Quản trị nền tảng chỉ thấy thông tin chung; không xem được campaign, KOC hay tin nhắn bên trong công ty.</p>
      </section>
    </div>
  );
};
