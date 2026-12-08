import type { Campaign, CampaignBrief, CollaborationType, ResearchFilters } from './types';

export type BriefQuestionKind = 'ageRange' | 'money' | 'gmv' | 'days' | 'text' | 'collaboration';

export interface BriefQuestion {
  id: string;
  label: string;
  kind: BriefQuestionKind;
  required: boolean;
  placeholder?: string;
  /** true: câu do agent tự sinh theo loại campaign, lưu vào extraAnswers. */
  extra?: boolean;
}

/** Câu hỏi cố định theo spec. */
export const BASE_BRIEF_QUESTIONS: BriefQuestion[] = [
  { id: 'ageRange', label: 'Độ tuổi KOL/KOC', kind: 'ageRange', required: true, placeholder: 'vd: 18-30' },
  { id: 'gmvMin', label: 'GMV tối thiểu', kind: 'gmv', required: true, placeholder: 'vd: 100tr' },
  { id: 'gmvWindowDays', label: 'GMV tính trong bao nhiêu ngày gần nhất', kind: 'days', required: true, placeholder: 'vd: 30' },
  { id: 'category', label: 'Ngành hàng', kind: 'text', required: true, placeholder: 'vd: Balo du lịch' },
  { id: 'budgetPerKolMax', label: 'Ngân sách tối đa mỗi người', kind: 'money', required: true, placeholder: 'vd: 3tr' },
  { id: 'collaborationTypes', label: 'Hình thức hợp tác (có phí / hoa hồng / gửi sản phẩm)', kind: 'collaboration', required: true, placeholder: 'vd: hoa hồng, gửi sản phẩm' }
];

/** Sinh câu hỏi bổ sung; server có thể thay bằng bản dùng Gemini, cùng interface để mock được. */
export interface BriefQuestionGenerator {
  generate(campaign: Campaign): Promise<BriefQuestion[]>;
}

const extra = (id: string, label: string, placeholder?: string): BriefQuestion => ({ id, label, kind: 'text', required: false, extra: true, placeholder });

/** Bản dựa trên luật, dùng khi không có LLM và làm dự phòng khi LLM lỗi. */
export const ruleBasedQuestionGenerator: BriefQuestionGenerator = {
  async generate(c) {
    const text = `${c.name} ${c.goal}`.toLowerCase();
    const qs: BriefQuestion[] = [
      extra('products', 'Sản phẩm/mẫu cụ thể cần booking', 'vd: Balo Stargo 25L'),
      extra('airDeadline', 'Hạn chót video phải lên (air)', 'vd: trước 10/12'),
      extra('contentRequirements', 'Yêu cầu nội dung video (hook, thời lượng, CTA)')
    ];
    if (/sale|\d+\.\d+|giảm giá/.test(text)) qs.push(extra('voucher', 'Mã giảm giá/voucher KOL được dùng trong video'));
    if (/tết|noel|quà/.test(text)) qs.push(extra('giftAngle', 'Góc quà tặng muốn KOL nhấn mạnh'));
    if (/du lịch|travel|hè/.test(text)) qs.push(extra('travelContext', 'Bối cảnh quay mong muốn (đi biển, leo núi, sân bay...)'));
    return qs;
  }
};

export const generateBriefQuestions = async (campaign: Campaign, generator: BriefQuestionGenerator = ruleBasedQuestionGenerator) => {
  let extras: BriefQuestion[];
  try {
    extras = await generator.generate(campaign);
  } catch {
    extras = await ruleBasedQuestionGenerator.generate(campaign);
  }
  const baseIds = new Set(BASE_BRIEF_QUESTIONS.map((q) => q.id));
  return [...BASE_BRIEF_QUESTIONS, ...extras.filter((q) => !baseIds.has(q.id)).map((q) => ({ ...q, extra: true }))];
};

/** Đọc số tiền kiểu Việt: "3tr", "3 triệu", "1,5 tỷ", "500k", "3.000.000", "3000000đ". */
export const parseVndAmount = (input: string): number | null => {
  const s = input.trim().toLowerCase().replace(/\s+/g, '').replace(/(vnđ|vnd|đ|d)$/, '');
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)*)(k|nghìn|ngàn|tr|triệu|m|tỷ|ty|b)?$/);
  if (!m) return null;
  const [, num, unit] = m;
  const mult = !unit ? 1 : /^(k|nghìn|ngàn)$/.test(unit) ? 1e3 : /^(tr|triệu|m)$/.test(unit) ? 1e6 : 1e9;
  // Có đơn vị: dấu . hoặc , là thập phân ("1,5tr"). Không đơn vị: là phân cách nghìn ("3.000.000").
  const value = unit ? Number(num.replace(',', '.')) : Number(num.replace(/[.,]/g, ''));
  return Number.isFinite(value) ? Math.round(value * mult) : null;
};

const parseAgeRange = (input: string) => {
  const m = input.match(/(\d{1,2})\s*(?:-|–|đến|to|~)\s*(\d{1,2})/);
  if (!m) return null;
  const [min, max] = [Number(m[1]), Number(m[2])];
  return min >= 13 && max <= 80 && min <= max ? { min, max } : null;
};

const parseCollaboration = (input: string): CollaborationType[] => {
  const s = input.toLowerCase();
  const out: CollaborationType[] = [];
  if (/phí|paid|booking fee|trả tiền/.test(s)) out.push('paid');
  if (/hoa hồng|commission|%/.test(s)) out.push('commission');
  if (/gửi|sản phẩm|mẫu|gifting|tặng/.test(s)) out.push('gifting');
  return out;
};

export interface BriefParseResult {
  brief: CampaignBrief | null;
  errors: Record<string, string>;
}

/** Chuyển câu trả lời (theo id câu hỏi) thành campaign_brief có cấu trúc; lỗi trả theo từng câu. */
export const parseBriefAnswers = (
  campaignId: string,
  questions: BriefQuestion[],
  answers: Record<string, string>,
  now = new Date().toISOString()
): BriefParseResult => {
  const errors: Record<string, string> = {};
  const get = (id: string) => (answers[id] ?? '').trim();
  for (const q of questions) if (q.required && !get(q.id)) errors[q.id] = 'Bắt buộc trả lời.';

  const ageRange = get('ageRange') ? parseAgeRange(get('ageRange')) : null;
  if (get('ageRange') && !ageRange) errors.ageRange = 'Nhập dạng "18-30" (13–80 tuổi).';

  const gmvMin = get('gmvMin') ? parseVndAmount(get('gmvMin')) : null;
  if (get('gmvMin') && gmvMin == null) errors.gmvMin = 'Không đọc được số tiền (vd: 100tr, 50000000).';

  const days = get('gmvWindowDays') ? Number(get('gmvWindowDays').replace(/\D/g, '')) : null;
  if (get('gmvWindowDays') && !(days && days >= 1 && days <= 365)) errors.gmvWindowDays = 'Số ngày từ 1 đến 365.';

  const budget = get('budgetPerKolMax') ? parseVndAmount(get('budgetPerKolMax')) : null;
  if (get('budgetPerKolMax') && budget == null) errors.budgetPerKolMax = 'Không đọc được số tiền (vd: 3tr).';

  const collaborationTypes = get('collaborationTypes') ? parseCollaboration(get('collaborationTypes')) : [];
  if (get('collaborationTypes') && !collaborationTypes.length) {
    errors.collaborationTypes = 'Chọn ít nhất một: có phí, hoa hồng, gửi sản phẩm.';
  }

  if (Object.keys(errors).length) return { brief: null, errors };

  const extraAnswers: Record<string, string> = {};
  for (const q of questions) if (q.extra && get(q.id)) extraAnswers[q.label] = get(q.id);

  return {
    errors,
    brief: {
      campaignId,
      ageRange,
      gmvMin,
      gmvWindowDays: days,
      category: get('category') || null,
      budgetPerKolMax: budget,
      collaborationTypes,
      extraAnswers,
      updatedAt: now
    }
  };
};

/** Brief → bộ lọc research (dùng ở bước Kalodata). */
export const briefToFilters = (brief: CampaignBrief, limit: number): ResearchFilters => ({
  category: brief.category,
  gmvMin: brief.gmvMin,
  gmvWindowDays: brief.gmvWindowDays,
  ageRange: brief.ageRange,
  limit
});
