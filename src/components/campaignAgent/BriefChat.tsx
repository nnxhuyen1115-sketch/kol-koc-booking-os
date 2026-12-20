import React, { useState } from 'react';
import { ArrowLeft, Loader2, Pencil, Search } from 'lucide-react';
import type { BriefQuestionConfig } from '../../framework/core/config/tenantConfig';
import { chipsFor, pendingQuestionIds, type ChipContext } from '../../services/briefChips';
import { tt } from '../../i18n';

/**
 * Brief dạng hội thoại: mỗi lần một câu, trả lời bằng chip hoặc gõ tay.
 * Câu đã điền sẵn từ gợi ý không hỏi lại, chỉ hiện ở bước tóm tắt để sửa.
 */

const chip = 'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors';
const fieldCls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-rose-300 focus:ring-2 focus:ring-rose-100';

export const BriefChat: React.FC<{
  questions: BriefQuestionConfig[];
  prefill: Record<string, string>;
  ctx: ChipContext;
  canWrite: boolean;
  hasBrief: boolean;
  busy: string | null;
  sourcesText: string;
  /** Lưu brief; trả lỗi theo id câu hỏi (hoặc null nếu ổn). */
  onSave: (answers: Record<string, string>) => Promise<Record<string, string> | null>;
  /** Lưu xong thì cho agent tìm KOC. */
  onSaveAndSearch: (answers: Record<string, string>) => Promise<Record<string, string> | null>;
  onSearch: () => void;
}> = ({ questions, prefill, ctx, canWrite, hasBrief, busy, sourcesText, onSave, onSaveAndSearch, onSearch }) => {
  const [answers, setAnswers] = useState<Record<string, string>>(prefill);
  const [queue] = useState(() => (hasBrief ? [] : pendingQuestionIds(questions, prefill)));
  const [step, setStep] = useState(0);
  const [editId, setEditId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const currentId = editId ?? (step < queue.length ? queue[step] : null);
  const q = questions.find((x) => x.id === currentId) ?? null;
  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));
  const val = q ? (answers[q.id] ?? '') : '';
  const answered = !!val.trim();

  const next = () => { if (editId) setEditId(null); else setStep(step + 1); };
  const pick = (v: string) => { if (q) { set(q.id, v); setTimeout(next, 120); } };

  const failed = (errs: Record<string, string> | null) => {
    setErrors(errs ?? {});
    const first = errs && questions.find((x) => errs[x.id]);
    if (first) setEditId(first.id);
    return errs;
  };

  if (q) {
    const total = editId ? 1 : queue.length;
    const chips = chipsFor(q, ctx);
    return (
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          {(editId || step > 0) && <button aria-label={tt('Quay lại', 'Back')} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" onClick={() => (editId ? setEditId(null) : setStep(step - 1))}><ArrowLeft className="h-4 w-4" /></button>}
          <span>{editId ? tt('Sửa câu trả lời', 'Edit answer') : tt(`Câu ${step + 1}/${total}`, `Question ${step + 1}/${total}`)}</span>
          {!editId && <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${((step + 1) / total) * 100}%` }} /></div>}
        </div>
        <h2 className="text-lg font-bold text-slate-900">{q.label}{q.required && <span className="text-rose-500"> *</span>}</h2>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => <button key={c} disabled={!canWrite} onClick={() => pick(c)} className={`${chip} ${val === c ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200'}`}>{c}</button>)}
          </div>
        )}
        <input className={`${fieldCls} ${errors[q.id] ? 'border-rose-300' : ''}`} placeholder={chips.length ? tt('Hoặc tự nhập…', 'Or type your own…') : q.placeholder} value={val} disabled={!canWrite} autoFocus
          onChange={(e) => set(q.id, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (answered || !q.required)) next(); }} />
        {errors[q.id] && <p role="alert" className="text-xs text-red-600">{errors[q.id]}</p>}
        <div className="flex gap-2">
          <button className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50" disabled={!answered && q.required} onClick={next}>{editId ? tt('Xong', 'Done') : tt('Tiếp', 'Next')}</button>
          {!q.required && !answered && !editId && <button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50" onClick={next}>{tt('Bỏ qua', 'Skip')}</button>}
        </div>
      </section>
    );
  }

  const missing = questions.filter((x) => x.required && !(answers[x.id] ?? '').trim());
  const save = () => onSave(answers).then(failed);
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{tt('Kiểm tra lại brief', 'Review the brief')}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{tt('Tìm bằng', 'Searching with')}: {sourcesText}. {tt('Bấm “Sửa” nếu cần đổi.', 'Click “Edit” to change an answer.')}</p>
      </div>
      <ul className="divide-y divide-slate-100">
        {questions.map((x) => {
          const v = (answers[x.id] ?? '').trim();
          return (
            <li key={x.id} className="flex items-center gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="text-xs text-slate-400">{x.label}</div>
                <div className={v ? 'font-medium text-slate-800' : 'text-slate-400'}>{v || (x.required ? tt('Chưa điền', 'Not filled in') : '—')}</div>
              </div>
              {canWrite && <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100" onClick={() => setEditId(x.id)}><Pencil className="h-3 w-3" /> {tt('Sửa', 'Edit')}</button>}
            </li>
          );
        })}
      </ul>
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          {!hasBrief ? (
            <button className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50" disabled={!!busy || missing.length > 0} onClick={() => onSaveAndSearch(answers).then(failed)}>
              {busy === 'research' || busy === 'brief' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {tt('Lưu & tìm KOC', 'Save & find creators')}
            </button>
          ) : (
            <>
              <button className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50" disabled={!!busy} onClick={save}>{tt('Cập nhật brief', 'Update brief')}</button>
              <button className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50" disabled={!!busy} onClick={onSearch}>
                {busy === 'research' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} {tt('Tìm lại KOC', 'Find creators again')}
              </button>
            </>
          )}
          {missing.length > 0 && <span className="self-center text-xs text-amber-700">{tt(`Còn ${missing.length} câu bắt buộc chưa điền.`, `${missing.length} required question(s) still empty.`)}</span>}
        </div>
      )}
    </section>
  );
};
