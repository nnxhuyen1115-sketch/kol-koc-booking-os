import React, { useCallback, useEffect, useState } from 'react';
import { Upload } from 'lucide-react';

import type { Candidate } from '../../framework/core/schema';
import { fmtMoney, fmtNum, call, post, primary, secondary, card, label, Toast, input } from './shared';
import { tt } from '../../i18n';

/** Cột bảng tính → trường; chấp nhận tiếng Việt/Anh, có dấu hay không. */
const COLUMN_ALIASES: Record<string, string[]> = {
  name: ['ten', 'ho ten', 'name', 'koc', 'kol', 'ten koc', 'ten kol'],
  handle: ['handle', 'tiktok', 'username', 'id tiktok', 'tai khoan', 'kenh'],
  platform: ['nen tang', 'platform'],
  profileUrl: ['link', 'url', 'profile', 'link kenh', 'link tiktok'],
  category: ['nganh', 'nganh hang', 'category', 'linh vuc', 'danh muc'],
  followers: ['follower', 'followers', 'luot theo doi', 'fl'],
  gmv: ['gmv', 'doanh thu', 'doanh so'],
  engagementRate: ['tuong tac', 'ty le tuong tac', 'engagement', 'er'],
  conversionRate: ['chuyen doi', 'ty le chuyen doi', 'conversion', 'cvr', 'cr'],
  avgViews: ['view', 'views', 'luot xem', 'view tb', 'avg views'],
  ageRange: ['tuoi', 'do tuoi', 'age'],
  phone: ['sdt', 'so dien thoai', 'phone', 'zalo', 'dien thoai'],
  email: ['email', 'mail', 'gmail']
};
const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

/** CSV / dán từ Excel-Google Sheets (tab) → mảng object theo tên trường chuẩn. */
export const parseCreatorTable = (text: string): { rows: Array<Record<string, string>>; unknownColumns: string[] } => {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], unknownColumns: [] };
  const delim = lines[0].includes('\t') ? '\t' : lines[0].split(';').length > lines[0].split(',').length ? ';' : ',';
  const split = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
      } else if (ch === delim && !q) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  const header = split(lines[0]);
  const unknownColumns: string[] = [];
  const keys = header.map((h) => {
    const f = fold(h);
    const k = Object.entries(COLUMN_ALIASES).find(([, al]) => al.includes(f))?.[0] ?? null;
    if (!k && h) unknownColumns.push(h);
    return k;
  });
  const rows = lines.slice(1).map((l) => {
    const cells = split(l);
    const r: Record<string, string> = {};
    keys.forEach((k, i) => { if (k && cells[i]) r[k] = cells[i]; });
    return r;
  }).filter((r) => Object.keys(r).length);
  return { rows, unknownColumns };
};

export const CreatorListPanel: React.FC<{ T: string; canWrite: boolean; isOwner: boolean; toast: Toast }> = ({ T, canWrite, isOwner, toast }) => {
  const [data, setData] = useState<{ count: number; creators: Candidate['creator'][] }>({ count: 0, creators: [] });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => setData(await call(`${T}/creator-list?limit=50`)), [T]);
  useEffect(() => { load().catch((e) => toast(tt('Không tải được', 'Could not load'), e.message, 'error')); }, [load, toast]);
  const parsed = text.trim() ? parseCreatorTable(text) : null;
  const doImport = async () => {
    if (!parsed?.rows.length) return;
    setBusy(true);
    try {
      const r = await post<{ added: number; updated: number; errors: Array<{ row: number; error: string }> }>(`${T}/creator-list/import`, { rows: parsed.rows });
      toast(tt('Đã nhập danh sách KOC', 'Creator list imported'), tt(`${r.added} mới, ${r.updated} cập nhật${r.errors.length ? `, ${r.errors.length} dòng lỗi (vd dòng ${r.errors[0].row}: ${r.errors[0].error})` : ''}`, `${r.added} new, ${r.updated} updated${r.errors.length ? `, ${r.errors.length} bad row(s) (e.g. row ${r.errors[0].row}: ${r.errors[0].error})` : ''}`), r.errors.length ? 'warning' : 'success');
      setText('');
    } catch (e) {
      toast(tt('Không nhập được', 'Could not import'), (e as Error).message, 'error');
    } finally {
      setBusy(false);
      await load().catch(() => undefined);
    }
  };
  const onFile = (f: File | undefined) => { if (f) f.text().then(setText); };
  return (
    <section className={`${card} space-y-3`}>
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Upload className="w-4 h-4 text-rose-500" /> {tt('Danh sách KOC của công ty (', 'Company creator list (')}{data.count})</h2>
      <p className="text-[11px] text-slate-500">{tt('Agent research từ danh sách này —', 'The agent researches from this list —')} <b>{tt('không cần API key', 'no API key needed')}</b>. {tt('Dán bảng từ Excel/Google Sheets (có dòng tiêu đề) hoặc chọn file CSV. Cột nhận được: Tên, TikTok/handle, Link, Ngành hàng, Followers, GMV, Tương tác, Lượt xem, Độ tuổi, SĐT/Zalo, Email.', 'Paste a table from Excel/Google Sheets (with a header row) or choose a CSV file. Accepted columns: Name, TikTok/handle, Link, Category, Followers, GMV, Engagement, Views, Age, Phone/Zalo, Email (Vietnamese headers work too).')}</p>
      {canWrite ? (
        <div className="space-y-2">
          <textarea className={`${input} w-full font-mono text-[11px]`} rows={5} placeholder={'Tên\tTikTok\tNgành hàng\tFollowers\tGMV\tSĐT\nLan Balo\t@lanbalo\tbalo du lịch\t25k\t80tr\t0901234567'} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className={`${secondary} cursor-pointer`}><Upload className="w-3.5 h-3.5" /> {tt('Chọn file CSV', 'Choose a CSV file')}<input type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} /></label>
            <button className={primary} disabled={busy || !parsed?.rows.length} onClick={doImport}>{tt('Nhập', 'Import')} {parsed?.rows.length ? tt(`${parsed.rows.length} dòng`, `${parsed.rows.length} rows`) : ''}</button>
            {parsed && parsed.unknownColumns.length > 0 && <span className="text-amber-600">{tt('Bỏ qua cột:', 'Ignored columns:')} {parsed.unknownColumns.join(', ')}</span>}
            {isOwner && data.count > 0 && <button className="ml-auto text-slate-400 hover:text-rose-600" disabled={busy} onClick={() => confirm(tt('Xóa toàn bộ danh sách KOC của công ty?', 'Delete the whole company creator list?')) && call(`${T}/creator-list`, { method: 'DELETE', body: '{}' }).then(load)}>{tt('Xóa danh sách', 'Delete list')}</button>}
          </div>
          <p className="text-[11px] text-slate-400">{tt('Có cột GMV thì agent lọc theo GMV; không có thì trả lời brief "GMV tối thiểu" là 0.', 'If there is a GMV column the agent filters by GMV; otherwise answer the brief\'s "minimum GMV" with 0.')}</p>
        </div>
      ) : <p className="text-[11px] text-slate-400">{tt('Chỉ owner/approver nhập được danh sách.', 'Only an owner/approver can import the list.')}</p>}
      {data.creators.length > 0 && (
        <div className="max-h-56 overflow-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-400 text-left sticky top-0 bg-white"><tr><th className="py-1">KOC</th><th>{tt('Ngành', 'Category')}</th><th>Followers</th><th>GMV</th><th>{tt('Liên hệ', 'Contact')}</th></tr></thead>
            <tbody>
              {data.creators.map((c) => (
                <tr key={c.externalId} className="border-t border-slate-100">
                  <td className="py-1 font-semibold text-slate-800">{c.displayName}{c.handle && <span className="text-slate-400 font-normal"> @{c.handle}</span>}</td>
                  <td className="text-slate-500">{c.categories.join(', ') || '—'}</td>
                  <td>{fmtNum(c.metrics.followers)}</td>
                  <td>{fmtMoney(c.metrics.gmv)}</td>
                  <td className="text-slate-500">{c.contacts.map((x) => x.channel).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
