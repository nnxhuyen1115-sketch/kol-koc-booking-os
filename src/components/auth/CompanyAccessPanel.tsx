import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, RefreshCw, UserCheck, X } from 'lucide-react';
import { wsCall, wsPost } from '../../services/workspace';
import { tt } from '../../i18n';

/**
 * Cho chủ công ty: mã mời (vào xem ngay) và yêu cầu tham gia (chỉ gõ tên công ty, chờ duyệt).
 * Mã chỉ hiện một lần khi tạo vì server chỉ giữ bản băm; lộ mã thì bấm "Đổi mã".
 */

type Toast = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
interface JoinReq { id: string; email: string; createdAt: string }

const card = 'bg-white rounded-2xl border border-slate-200 p-4';
const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50';

export const CompanyAccessPanel: React.FC<{ tenantId: string; companyName: string; isOwner: boolean; toast: Toast; onChanged?: () => void }> = ({ tenantId, companyName, isOwner, toast, onChanged }) => {
  const T = `/api/fw/tenants/${encodeURIComponent(tenantId)}`;
  const [info, setInfo] = useState<{ active: boolean; createdAt: string | null } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [requests, setRequests] = useState<JoinReq[]>([]);
  const [roles, setRoles] = useState<Record<string, 'viewer' | 'approver'>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!isOwner) return;
    const [i, r] = await Promise.all([wsCall<typeof info>(`${T}/join-code`), wsCall<JoinReq[]>(`${T}/join-requests`)]);
    setInfo(i);
    setRequests(r);
  }, [T, isOwner]);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok, '', 'success');
      onChanged?.();
    } catch (e) {
      toast(tt('Không thực hiện được', 'Could not complete the action'), e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };

  if (!isOwner) return <section className={card}><p className="text-xs text-slate-500">{tt('Chỉ chủ công ty quản lý mã mời và duyệt người xin vào.', 'Only the company owner manages invite codes and approves join requests.')}</p></section>;

  return (
    <div className="space-y-4">
      <section className={`${card} space-y-3`}>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><KeyRound className="w-4 h-4 text-rose-500" /> {tt('Mã mời vào công ty', 'Company invite code')}</h2>
        <p className="text-xs text-slate-500">
          {tt('Gửi cho nhân viên', 'Send to staff')} <b>{tt('tên công ty', 'the company name')} "{companyName}"</b> {tt('và mã mời. Họ đăng nhập Google, gõ đúng tên + mã là vào xem được ngay (vai trò Người xem). Không có mã thì họ gửi yêu cầu, bạn duyệt bên dưới.', 'and the invite code. They sign in, type the exact name + code and get in right away (Viewer role). Without a code they send a request and you approve it below.')}
        </p>
        {fresh ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <code className="flex-1 text-base font-bold tracking-wider text-emerald-900">{fresh}</code>
              <button className={`${btn} bg-white border border-emerald-200 text-emerald-800`} onClick={() => navigator.clipboard?.writeText(fresh).then(() => toast(tt('Đã sao chép mã', 'Code copied'), '', 'success'))}><Copy className="w-3.5 h-3.5" /> {tt('Sao chép', 'Copy')}</button>
            </div>
            <p className="text-[11px] text-emerald-800">{tt('Mã chỉ hiện lần này. Lưu lại hoặc gửi ngay cho nhân viên.', 'The code is shown only this once. Save it or send it to staff now.')}</p>
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            {info === null ? tt('Đang tải…', 'Loading…') : info.active ? tt(`Đang có mã hiệu lực (tạo lúc ${new Date(info.createdAt!).toLocaleString('vi-VN')}). Mã không xem lại được; cần thì đổi mã mới.`, `An active code exists (created ${new Date(info.createdAt!).toLocaleString('en-US')}). The code cannot be viewed again; generate a new one if needed.`) : tt('Chưa có mã mời.', 'No invite code yet.')}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button className={`${btn} bg-rose-600 text-white hover:bg-rose-700`} disabled={busy} onClick={() => act(async () => setFresh((await wsPost<{ code: string }>(`${T}/join-code`)).code))}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} {info?.active ? tt('Đổi mã (mã cũ hết hiệu lực)', 'Change code (the old one stops working)') : tt('Tạo mã mời', 'Create invite code')}
          </button>
          {info?.active && (
            <button className={`${btn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`} disabled={busy} onClick={() => confirm(tt('Thu hồi mã? Người chưa vào sẽ không dùng mã này được nữa.', 'Revoke the code? People who have not joined yet will no longer be able to use it.')) && act(async () => { await wsCall(`${T}/join-code`, { method: 'DELETE', body: '{}' }); setFresh(null); }, tt('Đã thu hồi mã', 'Code revoked'))}>
              {tt('Thu hồi mã', 'Revoke code')}
            </button>
          )}
        </div>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><UserCheck className="w-4 h-4 text-rose-500" /> {tt('Yêu cầu tham gia (', 'Join requests (')}{requests.length})</h2>
        {requests.length === 0 && <p className="text-xs text-slate-400">{tt('Không có ai đang chờ.', 'Nobody is waiting.')}</p>}
        {requests.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-2 text-xs border-t border-slate-100 pt-2">
            <span className="flex-1 min-w-[160px]">
              <span className="block font-semibold text-slate-800">{r.email}</span>
              <span className="block text-[10px] text-slate-400">{new Date(r.createdAt).toLocaleString('vi-VN')}</span>
            </span>
            <select className="rounded-lg border border-slate-200 px-2 py-1" value={roles[r.id] ?? 'viewer'} onChange={(e) => setRoles({ ...roles, [r.id]: e.target.value as 'viewer' | 'approver' })}>
              <option value="viewer">{tt('Người xem', 'Viewer')}</option>
              <option value="approver">{tt('Người duyệt', 'Approver')}</option>
            </select>
            <button className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={busy} onClick={() => act(() => wsPost(`${T}/join-requests/${r.id}/approve`, { roles: [roles[r.id] ?? 'viewer'] }), tt(`Đã cho ${r.email} vào công ty`, `${r.email} was added to the company`))}><Check className="w-3.5 h-3.5" /> {tt('Duyệt', 'Approve')}</button>
            <button className={`${btn} bg-white border border-slate-200 text-slate-600`} disabled={busy} onClick={() => act(() => wsPost(`${T}/join-requests/${r.id}/reject`, { reason: tt('Chủ công ty từ chối', 'Company owner declined') }), tt('Đã từ chối', 'Declined'))}><X className="w-3.5 h-3.5" /> {tt('Từ chối', 'Decline')}</button>
          </div>
        ))}
      </section>
    </div>
  );
};
