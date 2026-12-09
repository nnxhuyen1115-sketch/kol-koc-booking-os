import type { ResearchQuery } from '../plugins/types';
import type { Candidate, Creator } from '../schema';
import { parseVndAmount } from './brief';
import type { BriefCriteria } from './model';

const parseAge = (s: string | null) => {
  const m = s?.match(/(\d{1,2})\s*-\s*(\d{1,2})/);
  return m ? { min: Number(m[1]), max: Number(m[2]) } : null;
};

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

/**
 * Điểm phù hợp 0–100 kèm lý do. Chỉ số nào thiếu thì bỏ khỏi cả tử và mẫu (không phạt, không đoán).
 * Trọng số: ngành 25, GMV 30, follower 15, tương tác 15, view TB 10, độ tuổi 5.
 */
export const scoreCreator = (c: Creator, criteria: BriefCriteria): { score: number; reasons: string[] } => {
  const reasons: string[] = [];
  const parts: Array<[number, number | null]> = [];
  const cat = criteria.category ? norm(criteria.category) : null;
  const cats = c.categories.map(norm);
  const catMatch = cat && cats.length ? cats.some((x) => x.includes(cat) || cat.includes(x)) : null;
  parts.push([25, catMatch == null ? null : catMatch ? 1 : 0.2]);
  if (catMatch) reasons.push('Đúng ngành hàng');
  const gmv = c.metrics.gmv;
  parts.push([30, gmv == null ? null : Math.min(1, gmv / ((criteria.gmvMin ?? 250_000_000) * 2))]);
  if (gmv != null && criteria.gmvMin && gmv >= criteria.gmvMin * 2) reasons.push('GMV gấp đôi yêu cầu');
  parts.push([15, c.metrics.followers == null ? null : Math.min(1, c.metrics.followers / 200_000)]);
  parts.push([15, c.metrics.engagementRate == null ? null : Math.min(1, c.metrics.engagementRate / 0.08)]);
  if ((c.metrics.engagementRate ?? 0) >= 0.06) reasons.push('Tương tác cao');
  parts.push([10, c.metrics.avgViews == null ? null : Math.min(1, c.metrics.avgViews / 50_000)]);
  const age = parseAge(c.metrics.ageRange);
  parts.push([5, !age || !criteria.ageRange ? null : age.max >= criteria.ageRange.min && age.min <= criteria.ageRange.max ? 1 : 0]);
  const missing = parts.filter(([, v]) => v == null).length;
  if (missing >= 3) reasons.push(`Thiếu ${missing}/6 chỉ số, điểm kém tin cậy`);
  // Tỷ lệ chuyển đổi: nhiều nguồn không có, nên chỉ cộng điểm khi có số liệu (không tính là thiếu).
  const cvr = c.metrics.conversionRate;
  if (cvr != null) {
    parts.push([10, Math.min(1, cvr / 0.05)]);
    if (cvr >= 0.03) reasons.push('Chuyển đổi tốt');
  }
  const avail = parts.filter(([, v]) => v != null);
  const weight = avail.reduce((s, [w]) => s + w, 0);
  if (!weight) return { score: 0, reasons };
  return { score: Math.round((avail.reduce((s, [w, v]) => s + w * (v as number), 0) / weight) * 100), reasons };
};

/**
 * Tiêu chí cứng, core tự kiểm tra lại (plugin có thể không hỗ trợ đủ filter).
 * GMV yêu cầu mà creator không có số liệu GMV → loại (không đoán là đạt). Tuổi chỉ lọc khi biết.
 */
export const passesCriteria = (c: Creator, q: ResearchQuery): boolean => {
  if (q.excludeExternalIds.includes(c.externalId)) return false;
  // gmvMin = 0 nghĩa là không yêu cầu GMV (danh sách nội bộ thường không có số liệu GMV).
  if (q.gmvMin != null && q.gmvMin > 0 && (c.metrics.gmv == null || c.metrics.gmv < q.gmvMin)) return false;
  if (q.followersMin != null && (c.metrics.followers ?? 0) < q.followersMin) return false;
  if (q.engagementMin != null && (c.metrics.engagementRate ?? 0) < q.engagementMin) return false;
  const want = parseAge(q.ageRange);
  const has = parseAge(c.metrics.ageRange);
  if (want && has && (has.max < want.min || has.min > want.max)) return false;
  return true;
};

/** Phản hồi "chưa đạt" → thay đổi truy vấn: GMV, follower, tương tác (%), tuổi, ngành hàng. */
export const applyFeedback = (query: ResearchQuery, feedback: string): { query: ResearchQuery; changes: string[] } => {
  const q = { ...query };
  const changes: string[] = [];
  const s = feedback.toLowerCase();
  const amount = (re: RegExp) => {
    const m = s.match(re);
    return m ? parseVndAmount(m[1]) : null;
  };
  const gmv = amount(/gmv\s*(?:>=|≥|>|tối thiểu|từ|trên)?\s*([\d.,]+\s*(?:k|tr|triệu|m|tỷ)?)/);
  if (gmv != null) (q.gmvMin = gmv), changes.push(`GMV ≥ ${gmv.toLocaleString('vi-VN')}`);
  const fol = amount(/(?:follower|follow|người theo dõi)s?\s*(?:>=|≥|>|tối thiểu|từ|trên)?\s*([\d.,]+\s*(?:k|tr|triệu|m)?)/);
  if (fol != null) (q.followersMin = fol), changes.push(`follower ≥ ${fol.toLocaleString('vi-VN')}`);
  const eng = s.match(/(?:tương tác|engagement)\s*(?:>=|≥|>|từ|trên)?\s*([\d.,]+)\s*%?/);
  if (eng) {
    const v = Number(eng[1].replace(',', '.'));
    q.engagementMin = v > 1 ? v / 100 : v;
    changes.push(`tương tác ≥ ${(q.engagementMin * 100).toFixed(1)}%`);
  }
  const age = s.match(/tuổi\s*(\d{1,2})\s*(?:-|–|đến)\s*(\d{1,2})/);
  if (age) (q.ageRange = `${age[1]}-${age[2]}`), changes.push(`tuổi ${q.ageRange}`);
  const cat = feedback.match(/(?:ngành hàng|ngành|category)\s*[:=]?\s*([^,;.]+)/i);
  if (cat) (q.category = cat[1].trim()), (q.keywords = [...new Set([...q.keywords, cat[1].trim()])]), changes.push(`ngành "${q.category}"`);
  return { query: q, changes };
};

/** Khóa nhận diện creator xuyên nguồn: ưu tiên nền tảng + handle, không có thì nguồn + id. */
export const creatorIdentity = (c: Creator) => (c.handle ? `${c.platform}:${c.handle.toLowerCase()}` : `${c.source}:${c.externalId}`);

/**
 * Gộp kết quả nhiều nguồn: bỏ trùng (giữ bản xuất hiện trước = nguồn ưu tiên hơn, bổ sung contact từ bản sau),
 * lọc tiêu chí cứng, chấm điểm, sắp xếp, cắt theo số cần liên hệ.
 */
export const rankCreators = (found: Creator[], query: ResearchQuery, criteria: BriefCriteria, limit: number) => {
  const byId = new Map<string, Creator>();
  for (const c of found) {
    const key = creatorIdentity(c);
    const prev = byId.get(key);
    if (!prev) byId.set(key, c);
    else {
      const seen = new Set(prev.contacts.map((x) => `${x.channel}:${x.address}`));
      byId.set(key, { ...prev, contacts: [...prev.contacts, ...c.contacts.filter((x) => !seen.has(`${x.channel}:${x.address}`))] });
    }
  }
  const kept = [...byId.values()].filter((c) => passesCriteria(c, query));
  return {
    filteredOut: byId.size - kept.length,
    ranked: kept
      .map((creator) => ({ creator, ...scoreCreator(creator, criteria) }))
      .sort((a, b) => b.score - a.score || a.creator.displayName.localeCompare(b.creator.displayName))
      .slice(0, limit)
  };
};

export type CandidateSortKey = 'score' | 'gmv' | 'followers' | 'engagementRate' | 'conversionRate' | 'displayName';

export interface CandidateQuery {
  search?: string;
  minScore?: number;
  minGmv?: number;
  onlyApproved?: boolean;
  sortBy?: CandidateSortKey;
  dir?: 'asc' | 'desc';
}

/** Lọc/sắp xếp cho bảng duyệt danh sách. */
export const queryCandidates = (list: Candidate[], q: CandidateQuery = {}): Candidate[] => {
  const term = q.search ? norm(q.search) : '';
  const val = (c: Candidate): number | string =>
    q.sortBy === 'displayName'
      ? norm(c.creator.displayName)
      : q.sortBy === 'gmv'
        ? c.creator.metrics.gmv ?? -1
        : q.sortBy === 'followers'
          ? c.creator.metrics.followers ?? -1
          : q.sortBy === 'engagementRate'
            ? c.creator.metrics.engagementRate ?? -1
            : q.sortBy === 'conversionRate'
              ? c.creator.metrics.conversionRate ?? -1
              : c.score;
  const dir = q.dir === 'asc' ? 1 : -1;
  return list
    .filter((c) => !term || norm(c.creator.displayName).includes(term) || norm(c.creator.handle ?? '').includes(term))
    .filter((c) => q.minScore == null || c.score >= q.minScore)
    .filter((c) => q.minGmv == null || (c.creator.metrics.gmv ?? 0) >= q.minGmv)
    .filter((c) => !q.onlyApproved || c.approved)
    .sort((a, b) => (val(a) > val(b) ? dir : val(a) < val(b) ? -dir : 0));
};
