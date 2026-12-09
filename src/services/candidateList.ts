import type { Candidate } from '../framework/core/schema';

/** Logic thuần cho danh sách KOL/KOC gọn (test được). */

/** "50tr", "1,5 tỷ", "200k", "80000000" → số VND; trống/không đọc được → null. */
export const parseMoneyInput = (v: string): number | null => {
  const t = v.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  const m = t.match(/^([\d.,]+)(k|tr|trieu|m|ty|b)?$/);
  if (!m) return null;
  // Có đơn vị ("1,5tr", "1.5tr"): dấu . hoặc , là phần thập phân. Không đơn vị: là dấu phân cách hàng nghìn.
  const n = Number(m[2] ? m[1].replace(',', '.') : m[1].replace(/[.,]/g, ''));
  if (!Number.isFinite(n)) return null;
  const mul = { k: 1e3, tr: 1e6, trieu: 1e6, m: 1e6, ty: 1e9, b: 1e9 }[m[2] ?? ''] ?? 1;
  return n * mul;
};

export const filterCandidates = (rows: Candidate[], f: { onlyPicked: boolean; minGmv: string }): Candidate[] => {
  const floor = parseMoneyInput(f.minGmv);
  return rows.filter((r) => (!f.onlyPicked || r.approved) && (floor == null || (r.creator.metrics.gmv ?? -1) >= floor));
};

/** Một câu ngắn "vì sao hợp" cho cột Phù hợp; rỗng nếu không có lý do. */
export const shortReason = (c: Pick<Candidate, 'reasons'>): string => c.reasons[0] ?? '';

/** Người đã chọn nhưng chưa có cách liên hệ nào: agent không gửi được, cần báo trước khi duyệt. */
export const withoutContact = (rows: Candidate[]): Candidate[] => rows.filter((r) => r.approved && r.creator.contacts.length === 0);
