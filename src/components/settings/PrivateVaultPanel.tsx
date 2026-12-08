import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, FileText, KeyRound, Link, Lock, LockKeyhole, Plus, Save, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { privateVaultService, PrivateVaultData, PrivateVaultItem, PrivateVaultItemType } from '../../services/privateVault';

interface Props {
  ownerId: string;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

const EMPTY_FORM = { type: 'note' as PrivateVaultItemType, title: '', content: '' };
const typeLabels: Record<PrivateVaultItemType, string> = { note: 'Ghi chú', contact: 'Liên hệ', link: 'Liên kết', secret: 'Thông tin nhạy cảm' };
const TypeIcon = ({ type }: { type: PrivateVaultItemType }) => type === 'contact' ? <UserRound className="h-4 w-4" /> : type === 'link' ? <Link className="h-4 w-4" /> : type === 'secret' ? <KeyRound className="h-4 w-4" /> : <FileText className="h-4 w-4" />;

export const PrivateVaultPanel: React.FC<Props> = ({ ownerId, onShowToast }) => {
  const [hasVault, setHasVault] = useState(() => privateVaultService?.exists(ownerId) || false);
  const [vault, setVault] = useState<PrivateVaultData | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const filteredItems = useMemo(() => (vault?.items || []).filter((item) => `${item.title} ${item.content}`.toLowerCase().includes(query.toLowerCase())), [query, vault]);

  const setup = async () => {
    if (pin !== confirmPin) return onShowToast('PIN chưa khớp', 'Vui lòng nhập lại hai mã PIN giống nhau.', 'warning');
    setBusy(true);
    try { const created = await privateVaultService!.create(ownerId, pin); setVault(created); setHasVault(true); setConfirmPin(''); onShowToast('Đã tạo Kho dữ liệu riêng', 'Dữ liệu được mã hóa và kho đang mở.', 'success'); }
    catch (error) { onShowToast('Không thể tạo kho', error instanceof Error ? error.message : 'Vui lòng thử lại.', 'error'); }
    finally { setBusy(false); }
  };

  const unlock = async () => {
    setBusy(true);
    try { setVault(await privateVaultService!.unlock(ownerId, pin)); onShowToast('Đã mở khóa', 'Kho dữ liệu riêng chỉ mở trong phiên hiện tại.', 'success'); }
    catch (error) { onShowToast('Không thể mở khóa', error instanceof Error ? error.message : 'PIN không đúng.', 'error'); }
    finally { setBusy(false); }
  };

  const persist = async (next: PrivateVaultData) => {
    await privateVaultService!.save(ownerId, pin, next);
    setVault(next);
  };

  const saveItem = async () => {
    if (!vault || !form.title.trim() || !form.content.trim()) return;
    const now = new Date().toISOString();
    const nextItems = editingId
      ? vault.items.map((item) => item.id === editingId ? { ...item, ...form, updatedAt: now } : item)
      : [{ id: crypto.randomUUID(), ...form, createdAt: now, updatedAt: now }, ...vault.items];
    setBusy(true);
    try { await persist({ ...vault, items: nextItems }); setForm(EMPTY_FORM); setEditingId(null); onShowToast('Đã lưu vào kho riêng', 'Nội dung đã được mã hóa lại.', 'success'); }
    catch { onShowToast('Không thể lưu', 'Kho đã bị thay đổi hoặc phiên mở khóa không còn hợp lệ.', 'error'); }
    finally { setBusy(false); }
  };

  const deleteItem = async (item: PrivateVaultItem) => {
    if (!vault || !window.confirm(`Xóa “${item.title}” khỏi kho riêng?`)) return;
    await persist({ ...vault, items: vault.items.filter((entry) => entry.id !== item.id) });
  };

  if (!vault) return (
    <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700"><LockKeyhole className="h-7 w-7" /></div>
      <h2 className="mt-4 text-lg font-black text-slate-900">{hasVault ? 'Mở Kho dữ liệu riêng' : 'Tạo Kho dữ liệu riêng'}</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">Chỉ Owner thấy mục này. Nội dung được mã hóa AES‑GCM và cần PIN riêng để đọc.</p>
      <div className="relative mt-5"><input autoFocus type={showPin ? 'text' : 'password'} value={pin} onChange={(event) => setPin(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && hasVault) void unlock(); }} placeholder="PIN tối thiểu 6 ký tự" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 pr-10 text-sm outline-none focus:border-violet-400" /><button onClick={() => setShowPin((value) => !value)} className="absolute right-3 top-2.5 text-slate-400">{showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
      {!hasVault && <input type={showPin ? 'text' : 'password'} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value)} placeholder="Nhập lại PIN" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400" />}
      <button disabled={busy || pin.length < 6} onClick={() => void (hasVault ? unlock() : setup())} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-40"><Lock className="h-4 w-4" />{busy ? 'Đang xử lý...' : hasVault ? 'Mở khóa' : 'Tạo kho mã hóa'}</button>
      <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-left text-[10px] leading-4 text-amber-800"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />PIN không thể khôi phục. Hãy lưu PIN ở nơi an toàn; mất PIN đồng nghĩa không thể đọc lại dữ liệu.</div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><div className="rounded-xl bg-violet-600 p-2 text-white"><ShieldCheck className="h-5 w-5" /></div><div><div className="text-sm font-black text-slate-900">Kho riêng đang mở</div><div className="text-[11px] text-slate-500">{vault.items.length} mục · Không chia sẻ với AI hoặc Team Chat</div></div></div><button onClick={() => { setVault(null); setPin(''); setForm(EMPTY_FORM); }} className="flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-bold text-violet-700"><Lock className="h-3.5 w-3.5" />Khóa ngay</button></div>
      <div className="grid gap-4 lg:grid-cols-[.75fr_1.25fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-black text-slate-900">{editingId ? 'Sửa thông tin' : 'Thêm thông tin'}</h3>{editingId && <button onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}><X className="h-4 w-4 text-slate-400" /></button>}</div><select value={form.type} onChange={(event) => setForm((value) => ({ ...value, type: event.target.value as PrivateVaultItemType }))} className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">{Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><input value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))} placeholder="Tiêu đề" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" /><textarea value={form.content} onChange={(event) => setForm((value) => ({ ...value, content: event.target.value }))} rows={6} placeholder="Nội dung riêng tư..." className="mt-2 w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs" /><button disabled={busy || !form.title.trim() || !form.content.trim()} onClick={() => void saveItem()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-40"><Save className="h-4 w-4" />Lưu mã hóa</button></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-black text-slate-900">Thông tin đã lưu</h3><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm trong kho..." className="w-40 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px]" /></div><div className="mt-3 space-y-2">{filteredItems.length ? filteredItems.map((item) => <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 gap-2"><div className="rounded-lg bg-white p-2 text-violet-600"><TypeIcon type={item.type} /></div><div className="min-w-0"><div className="truncate text-xs font-bold text-slate-900">{item.title}</div><div className="text-[9px] font-semibold uppercase text-slate-400">{typeLabels[item.type]}</div></div></div><div className="flex gap-1"><button onClick={() => { setEditingId(item.id); setForm({ type: item.type, title: item.title, content: item.content }); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-violet-600"><FileText className="h-3.5 w-3.5" /></button><button onClick={() => void deleteItem(item)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button></div></div><div className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-5 text-slate-600">{item.content}</div></div>) : <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400"><Plus className="mb-2 h-5 w-5" />Chưa có thông tin trong kho riêng.</div>}</div></div>
      </div>
      <button onClick={() => { if (window.confirm('Xóa toàn bộ Kho dữ liệu riêng? Hành động này không thể khôi phục.')) { privateVaultService?.remove(ownerId); setVault(null); setHasVault(false); setPin(''); } }} className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 hover:text-rose-600"><Trash2 className="h-3 w-3" />Xóa toàn bộ kho mã hóa</button>
    </div>
  );
};
