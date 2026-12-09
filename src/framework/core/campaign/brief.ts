import type { BriefField, BriefQuestionConfig, TenantConfig } from '../config/tenantConfig';
import type { ResearchQuery } from '../plugins/types';
import type { BriefCriteria, Campaign, CollaborationType } from './model';
import type { CampaignTemplate } from './templates';

/** Sinh câu hỏi bổ sung theo campaign; bản LLM và bản luật cùng interface. */
export interface BriefQuestionGenerator {
  generate(campaign: Campaign, existing: BriefQuestionConfig[]): Promise<BriefQuestionConfig[]>;
}

const extra = (id: string, label: string, placeholder?: string): BriefQuestionConfig => ({ id, label, kind: 'text', required: false, placeholder });

/** Dựa trên luật: dùng khi tenant không bật LLM, và làm dự phòng khi LLM lỗi/trả sai. */
export const ruleBasedQuestionGenerator: BriefQuestionGenerator = {
  async generate(c) {
    const text = `${c.name} ${c.goal}`.toLowerCase();
    const qs: BriefQuestionConfig[] = [extra('products', 'Sản phẩm/mẫu cụ thể cần booking', 'vd: Balo Stargo 25L'), extra('airDeadline', 'Hạn chót video phải lên (air)')];
    if (/sale|\d+\.\d+|giảm giá/.test(text)) qs.push(extra('voucher', 'Mã giảm giá/voucher KOL được dùng trong video'));
    if (/tết|noel|quà/.test(text)) qs.push(extra('giftAngle', 'Góc quà tặng muốn KOL nhấn mạnh'));
    if (/du lịch|travel|hè/.test(text)) qs.push(extra('travelContext', 'Bối cảnh quay mong muốn (đi biển, leo núi, sân bay...)'));
    return qs;
  }
};

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

/**
 * Bản dùng LLM: hàm generate là lời gọi LlmProvider đã gắn ngữ cảnh tenant.
 * Kết quả được kiểm tra chặt (tối đa 4 câu, chỉ kind text, không ghi đè câu có sẵn); sai thì ném lỗi để dùng luật.
 */
export const llmQuestionGenerator = (generate: (prompt: string) => Promise<string>): BriefQuestionGenerator => ({
  async generate(c, existing) {
    const prompt = [
      'Bạn hỗ trợ team booking KOL/KOC trên TikTok Shop Việt Nam.',
      `Campaign: "${c.name}". Mục tiêu: "${c.goal}". Loại: ${c.campaignType}.`,
      `Đã có các câu hỏi: ${existing.map((x) => x.label).join('; ')}.`,
      'Đề xuất tối đa 4 câu hỏi bổ sung (tiếng Việt, ngắn) cần hỏi người phụ trách để soạn brief, không lặp câu đã có.',
      'Chỉ trả JSON dạng [{"label": "...", "placeholder": "..."}].'
    ].join('\n');
    const raw = await generate(prompt);
    const parsed = JSON.parse(raw.replace(/^```(?:json)?|```$/g, '').trim());
    if (!Array.isArray(parsed)) throw new Error('LLM không trả mảng.');
    const out = parsed
      .filter((x): x is { label: string; placeholder?: unknown } => x && typeof x.label === 'string' && x.label.trim().length >= 5 && x.label.length <= 160)
      .slice(0, 4)
      .map((x) => extra(`ai-${slug(x.label)}`, x.label.trim(), typeof x.placeholder === 'string' ? x.placeholder.slice(0, 80) : undefined));
    if (!out.length) throw new Error('LLM không trả câu hỏi hợp lệ.');
    return out;
  }
});

/**
 * Bộ câu hỏi brief của campaign = câu gốc của tenant + câu của template + câu sinh thêm (LLM hoặc luật).
 * Trùng id thì giữ câu xuất hiện trước. Lỗi khi sinh → dùng luật, không bao giờ chặn người dùng.
 */
export const buildBriefQuestions = async (
  campaign: Campaign,
  cfg: Pick<TenantConfig, 'briefQuestions'>,
  template: CampaignTemplate | null,
  generator: BriefQuestionGenerator = ruleBasedQuestionGenerator
): Promise<{ questions: BriefQuestionConfig[]; generatedBy: 'llm' | 'rules' }> => {
  const base = [...cfg.briefQuestions, ...(template?.briefQuestions ?? [])];
  let generated: BriefQuestionConfig[];
  let generatedBy: 'llm' | 'rules' = generator === ruleBasedQuestionGenerator ? 'rules' : 'llm';
  try {
    generated = await generator.generate(campaign, base);
  } catch {
    generated = await ruleBasedQuestionGenerator.generate(campaign, base);
    generatedBy = 'rules';
  }
  const seen = new Set<string>();
  const seenLabels = new Set<string>();
  // Câu sinh thêm luôn là câu tự do, không bắt buộc, không ánh xạ vào tiêu chí chuẩn.
  const free = generated.map(({ field: _f, ...g }) => ({ ...g, required: false }));
  const questions = [...base, ...free].filter((x) => {
    const label = slug(x.label);
    if (seen.has(x.id) || seenLabels.has(label)) return false;
    seen.add(x.id);
    seenLabels.add(label);
    return true;
  });
  // Bỏ khóa undefined để bộ câu hỏi giống hệt sau khi lưu/đọc lại.
  return { questions: JSON.parse(JSON.stringify(questions)) as BriefQuestionConfig[], generatedBy };
};

/** Đọc số tiền kiểu Việt: "3tr", "3 triệu", "1,5 tỷ", "500k", "3.000.000", "3000000đ". */
export const parseVndAmount = (input: string): number | null => {
  const s = input.trim().toLowerCase().replace(/\s+/g, '').replace(/(vnđ|vnd|đ|d)$/, '');
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)*)(k|nghìn|ngàn|tr|triệu|m|tỷ|ty|b)?$/);
  if (!m) return null;
  const [, num, unit] = m;
  const mult = !unit ? 1 : /^(k|nghìn|ngàn)$/.test(unit) ? 1e3 : /^(tr|triệu|m)$/.test(unit) ? 1e6 : 1e9;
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

export type BriefParseResult = { ok: true; criteria: BriefCriteria; answers: Record<string, string> } | { ok: false; errors: Record<string, string> };

/**
 * Câu trả lời → tiêu chí chuẩn hóa. Kiểm tra theo kind của từng câu; lỗi trả theo id câu hỏi (tiếng Việt).
 * Câu ngân sách để trống mà tenant có defaultBudgetPerKolVnd thì dùng mặc định.
 */
export const parseBriefAnswers = (
  questions: BriefQuestionConfig[],
  rawAnswers: Record<string, unknown>,
  cfg: Pick<TenantConfig, 'defaultBudgetPerKolVnd'>
): BriefParseResult => {
  const errors: Record<string, string> = {};
  const answers: Record<string, string> = {};
  for (const qn of questions) {
    const v = rawAnswers[qn.id];
    if (typeof v === 'string' && v.trim()) answers[qn.id] = v.trim().slice(0, 1000);
  }
  const criteria: BriefCriteria = { ageRange: null, gmvMin: null, gmvWindowDays: null, category: null, budgetPerKolMax: null, collaborationTypes: [], extra: {} };
  const set = <K extends BriefField>(field: K | undefined, value: BriefCriteria[K]) => {
    if (field) (criteria as unknown as Record<string, unknown>)[field] = value;
  };

  for (const qn of questions) {
    const a = answers[qn.id];
    const usesDefaultBudget = qn.field === 'budgetPerKolMax' && !a && cfg.defaultBudgetPerKolVnd != null;
    if (!a) {
      if (usesDefaultBudget) set('budgetPerKolMax', cfg.defaultBudgetPerKolVnd);
      else if (qn.required) errors[qn.id] = 'Bắt buộc trả lời.';
      continue;
    }
    switch (qn.kind) {
      case 'ageRange': {
        const r = parseAgeRange(a);
        if (!r) errors[qn.id] = 'Nhập dạng "18-30" (13–80 tuổi).';
        else set(qn.field, r as never);
        break;
      }
      case 'money':
      case 'gmv': {
        const n = parseVndAmount(a);
        if (n == null) errors[qn.id] = 'Không đọc được số tiền (vd: 100tr, 3tr, 50000000).';
        else set(qn.field, n as never);
        break;
      }
      case 'days': {
        const n = Number(a.replace(/\D/g, ''));
        if (!(n >= 1 && n <= 365)) errors[qn.id] = 'Số ngày từ 1 đến 365.';
        else set(qn.field, n as never);
        break;
      }
      case 'collaboration': {
        const types = parseCollaboration(a);
        if (!types.length) errors[qn.id] = 'Chọn ít nhất một: có phí, hoa hồng, gửi sản phẩm.';
        else set(qn.field, types as never);
        break;
      }
      default:
        set(qn.field, a as never);
    }
    if (!qn.field) criteria.extra[qn.id] = a;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, criteria, answers };
};

/** Tiêu chí brief (+ từ khóa template) → truy vấn chuẩn cho ResearchProvider. */
export const criteriaToQuery = (criteria: BriefCriteria, template: CampaignTemplate | null, excludeExternalIds: string[], limit: number): ResearchQuery => ({
  category: criteria.category,
  keywords: [...new Set([...(template?.researchKeywords ?? []), ...(criteria.category ? [criteria.category] : [])])],
  followersMin: null,
  gmvMin: criteria.gmvMin,
  gmvWindowDays: criteria.gmvWindowDays,
  engagementMin: null,
  ageRange: criteria.ageRange ? `${criteria.ageRange.min}-${criteria.ageRange.max}` : null,
  excludeExternalIds,
  limit
});

/** 1500000 → "1,5tr", 800000 → "800k" (parseBriefAnswers đọc lại được). */
export const formatVnd = (n: number): string => {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(2)}tr`.replace('.', ',');
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
};

const COLLAB_VI: Record<CollaborationType, string> = { paid: 'có phí', commission: 'hoa hồng', gifting: 'gửi sản phẩm' };

/** Điền sẵn brief từ sản phẩm + hướng đã chọn ở bước gợi ý (campaign cũ không có thì trả {}). */
export const briefPrefillFromDirection = (c: Pick<Campaign, 'product' | 'direction'>): Record<string, string> => {
  const out: Record<string, string> = {};
  if (c.product?.category) out.category = c.product.category;
  if (c.product?.name) out.products = c.product.name;
  if (c.direction) {
    out.budgetPerKolMax = formatVnd(c.direction.budgetPerKolVnd);
    if (c.direction.collaboration.length) out.collaborationTypes = c.direction.collaboration.map((x) => COLLAB_VI[x]).join(', ');
  }
  return out;
};
