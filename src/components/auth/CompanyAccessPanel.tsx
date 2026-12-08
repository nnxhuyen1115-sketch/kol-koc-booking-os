import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, RefreshCw, UserCheck, X } from 'lucide-react';
import { wsCall, wsPost } from '../../services/workspace';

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
      toast('Không thực hiện được', e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };

  if (!isOwner) return <section className={card}><p className="text-xs text-slate-500">Chỉ chủ công ty quản lý mã mời và duyệt người xin vào.</p></section>;

  return (
    <div className="space-y-4">
      <section className={`${card} space-y-3`}>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><KeyRound className="w-4 h-4 text-rose-500" /> Mã mời vào công ty</h2>
        <p className="text-xs text-slate-500">
          Gửi cho nhân viên <b>tên công ty "{companyName}"</b> và mã mời. Họ đăng nhập Google, gõ đúng tên + mã là vào xem được ngay (vai trò Người xem). Không có mã thì họ gửi yêu cầu, bạn duyệt bên dưới.
        </p>
        {fresh ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <code className="flex-1 text-base font-bold tracking-wider text-emerald-900">{fresh}</code>
              <button className={`${btn} bg-white border border-emerald-200 text-emerald-800`} onClick={() => navigator.clipboard?.writeText(fresh).then(() => toast('Đã sao chép mã', '', 'success'))}><Copy className="w-3.5 h-3.5" /> Sao chép</button>
            </div>
            <p className="text-[11px] text-emerald-800">Mã chỉ hiện lần này. Lưu lại hoặc gửi ngay cho nhân viên.</p>
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            {info === null ? 'Đang tải…' : info.active ? `Đang có mã hiệu lực (tạo lúc ${new Date(info.createdAt!).toLocaleString('vi-VN')}). Mã không xem lại được; cần thì đổi mã mới.` : 'Chưa có mã mời.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button className={`${btn} bg-rose-600 text-white hover:bg-rose-700`} disabled={busy} onClick={() => act(async () => setFresh((await wsPost<{ code: string }>(`${T}/join-code`)).code))}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} {info?.active ? 'Đổi mã (mã cũ hết hiệu lực)' : 'Tạo mã mời'}
          </button>
          {info?.active && (
            <button className={`${btn} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`} disabled={busy} onClick={() => confirm('Thu hồi mã? Người chưa vào sẽ không dùng mã này được nữa.') && act(async () => { await wsCall(`${T}/join-code`, { method: 'DELETE', body: '{}' }); setFresh(null); }, 'Đã thu hồi mã')}>
              Thu hồi mã
            </button>
          )}
        </div>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><UserCheck className="w-4 h-4 text-rose-500" /> Yêu cầu tham gia ({requests.length})</h2>
        {requests.length === 0 && <p className="text-xs text-slate-400">Không có ai đang chờ.</p>}
        {requests.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-2 text-xs border-t border-slate-100 pt-2">
            <span className="flex-1 min-w-[160px]">
              <span className="block font-semibold text-slate-800">{r.email}</span>
              <span className="block text-[10px] text-slate-400">{new Date(r.createdAt).toLocaleString('vi-VN')}</span>
            </span>
            <select className="rounded-lg border border-slate-200 px-2 py-1" value={roles[r.id] ?? 'viewer'} onChange={(e) => setRoles({ ...roles, [r.id]: e.target.value as 'viewer' | 'approver' })}>
              <option value="viewer">Người xem</option>
              <option value="approver">Người duyệt</option>
            </select>
            <button className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={busy} onClick={() => act(() => wsPost(`${T}/join-requests/${r.id}/approve`, { roles: [roles[r.id] ?? 'viewer'] }), `Đã cho ${r.email} vào công ty`)}><Check className="w-3.5 h-3.5" /> Duyệt</button>
            <button className={`${btn} bg-white border border-slate-200 text-slate-600`} disabled={busy} onClick={() => act(() => wsPost(`${T}/join-requests/${r.id}/reject`, { reason: 'Chủ công ty từ chối' }), 'Đã từ chối')}><X className="w-3.5 h-3.5" /> Từ chối</button>
          </div>
        ))}
      </section>
    </div>
  );
};
