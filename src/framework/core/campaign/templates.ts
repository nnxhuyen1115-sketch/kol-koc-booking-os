import { validateBriefQuestions, type BriefQuestionConfig } from '../config/tenantConfig';

/**
 * CampaignTemplate: khung campaign dựng sẵn (mục tiêu mặc định, câu hỏi brief bổ sung, gợi ý research).
 * Framework cung cấp bộ mặc định; tenant thêm template riêng, ghi đè (cùng id) hoặc ẩn template mặc định.
 */
export interface CampaignTemplate {
  id: string;
  name: string;
  description: string;
  /** Khớp với campaignType của mốc mùa vụ và của mẫu tin nhắn. */
  campaignType: string;
  language: string;
  defaults: { targetConfirmed: number; durationDays: number; goal: string };
  /** Câu hỏi thêm vào sau câu hỏi brief gốc của tenant. */
  briefQuestions: BriefQuestionConfig[];
  /** Câu trả lời điền sẵn theo id câu hỏi (người dùng vẫn sửa được). */
  briefPrefill: Record<string, string>;
  /** Từ khóa gửi kèm cho ResearchProvider. */
  researchKeywords: string[];
  source: 'framework' | 'tenant';
  /** Tenant ẩn một template mặc định bằng cách lưu bản cùng id với disabled = true. */
  disabled?: boolean;
}

const q = (id: string, label: string, placeholder?: string, required = false): BriefQuestionConfig => ({ id, label, kind: 'text', required, placeholder });

export const FRAMEWORK_TEMPLATES: CampaignTemplate[] = [
  {
    id: 'double-day-sale',
    name: 'Sale ngày đôi',
    description: 'Đẩy GMV trong các đợt sale ngày đôi (9.9, 11.11, 12.12…).',
    campaignType: 'double-day',
    language: 'vi',
    defaults: { targetConfirmed: 20, durationDays: 30, goal: 'Đẩy GMV trong ngày sale' },
    briefQuestions: [
      q('products', 'Sản phẩm/mẫu cụ thể cần booking', 'vd: Balo Stargo 25L', true),
      q('voucher', 'Mã giảm giá/voucher KOL được dùng trong video'),
      q('airDeadline', 'Hạn chót video phải lên (air)', 'vd: trước 10/12', true)
    ],
    briefPrefill: { gmvWindowDays: '30', collaborationTypes: 'hoa hồng, gửi sản phẩm' },
    researchKeywords: ['sale'],
    source: 'framework'
  },
  {
    id: 'seasonal-gifting',
    name: 'Mùa lễ / quà tặng',
    description: 'Phủ nội dung quà tặng theo mùa (Tết, Noel, du lịch hè).',
    campaignType: 'seasonal',
    language: 'vi',
    defaults: { targetConfirmed: 30, durationDays: 40, goal: 'Phủ video quà tặng theo mùa' },
    briefQuestions: [
      q('products', 'Sản phẩm/mẫu cụ thể cần booking', 'vd: Set quà Tết', true),
      q('giftAngle', 'Góc quà tặng muốn KOL nhấn mạnh'),
      q('airDeadline', 'Hạn chót video phải lên (air)', undefined, true)
    ],
    briefPrefill: { gmvWindowDays: '60' },
    researchKeywords: ['quà tặng'],
    source: 'framework'
  },
  {
    id: 'product-launch',
    name: 'Ra mắt sản phẩm',
    description: 'Tạo độ phủ cho sản phẩm mới, ưu tiên KOC review thật.',
    campaignType: 'launch',
    language: 'vi',
    defaults: { targetConfirmed: 15, durationDays: 21, goal: 'Tạo nhận biết cho sản phẩm mới' },
    briefQuestions: [
      q('products', 'Tên và điểm nổi bật của sản phẩm mới', undefined, true),
      q('contentRequirements', 'Yêu cầu nội dung video (hook, thời lượng, CTA)'),
      q('launchDate', 'Ngày mở bán', 'vd: 15/01', true)
    ],
    briefPrefill: { collaborationTypes: 'gửi sản phẩm, có phí' },
    researchKeywords: ['review'],
    source: 'framework'
  },
  {
    id: 'always-on-affiliate',
    name: 'Affiliate thường xuyên',
    description: 'Duy trì mạng lưới KOC bán hàng ăn hoa hồng quanh năm.',
    campaignType: 'affiliate',
    language: 'vi',
    defaults: { targetConfirmed: 40, durationDays: 90, goal: 'Duy trì doanh số affiliate' },
    briefQuestions: [q('commissionRate', 'Tỷ lệ hoa hồng đề xuất', 'vd: 15%', true)],
    briefPrefill: { collaborationTypes: 'hoa hồng', gmvWindowDays: '30' },
    researchKeywords: [],
    source: 'framework'
  }
];

const SLUG = /^[a-z0-9][a-z0-9-]{1,63}$/;

export const validateTemplate = (t: unknown): string[] => {
  const errors: string[] = [];
  const x = t as CampaignTemplate;
  if (!x || typeof x !== 'object') return ['template: phải là object'];
  if (typeof x.id !== 'string' || !SLUG.test(x.id)) errors.push('id: chỉ gồm chữ thường, số, gạch ngang');
  if (x.disabled) return errors; // bản ẩn chỉ cần id
  if (!x.name?.trim()) errors.push('name: không được trống');
  if (typeof x.campaignType !== 'string' || !SLUG.test(x.campaignType)) errors.push('campaignType: chỉ gồm chữ thường, số, gạch ngang');
  if (!x.language?.trim()) errors.push('language: không được trống');
  const d = x.defaults;
  if (!d || !Number.isInteger(d.targetConfirmed) || d.targetConfirmed < 1 || !Number.isInteger(d.durationDays) || d.durationDays < 1 || typeof d.goal !== 'string') {
    errors.push('defaults: cần targetConfirmed ≥ 1, durationDays ≥ 1, goal');
  }
  errors.push(...validateBriefQuestions(x.briefQuestions, 'briefQuestions', true));
  if (!x.briefPrefill || typeof x.briefPrefill !== 'object' || Object.values(x.briefPrefill).some((v) => typeof v !== 'string')) errors.push('briefPrefill: phải là { id câu hỏi: chuỗi }');
  if (!Array.isArray(x.researchKeywords) || x.researchKeywords.some((k) => typeof k !== 'string')) errors.push('researchKeywords: phải là mảng chuỗi');
  return errors;
};

/** Danh sách template hiệu lực của tenant: mặc định framework ⊕ template tenant (ghi đè theo id, ẩn bằng disabled). */
export const effectiveTemplates = (tenantTemplates: CampaignTemplate[], base: CampaignTemplate[] = FRAMEWORK_TEMPLATES): CampaignTemplate[] => {
  const map = new Map(base.map((t) => [t.id, t]));
  for (const t of tenantTemplates) {
    if (t.disabled) map.delete(t.id);
    else map.set(t.id, { ...t, source: 'tenant' });
  }
  return [...map.values()];
};

/** Template cho một loại campaign: ưu tiên template của tenant, rồi mặc định framework. */
export const templateForType = (templates: CampaignTemplate[], campaignType: string): CampaignTemplate | null =>
  templates.find((t) => t.campaignType === campaignType && t.source === 'tenant') ?? templates.find((t) => t.campaignType === campaignType) ?? null;
