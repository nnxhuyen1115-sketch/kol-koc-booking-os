import type { TenantConfig } from '../config/tenantConfig';
import type { Candidate } from '../schema';
import { buildCampaignPlan, suggestDropRate, type CampaignPlan } from './dropMath';
import type { Campaign, CollaborationType } from './model';
import { templateForType, type CampaignTemplate } from './templates';

/**
 * SuggestionService (phần tính toán): (tenant, tháng, sản phẩm, lịch sử) → danh sách hướng booking có cấu trúc.
 * Luật cố định, không gọi AI/mạng; muốn đổi sang AI thì thay hàm này, giữ nguyên kiểu trả về.
 * Chỉ nhận dữ liệu của MỘT tenant: lịch sử lẫn tenant khác thì từ chối.
 */

const DAY_MS = 86_400_000;
const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);
const round50k = (n: number) => Math.max(0, Math.round(n / 50_000) * 50_000);

export interface ProductInfo { id: string; name: string; category: string; price: number | null }

export type PriceTier = 'low' | 'mid' | 'high';
/** Dưới 200k: hàng nhỏ, bán theo cảm hứng. Từ 800k: cần review sâu. Không có giá → coi như tầm trung. */
export const priceTier = (price: number | null): PriceTier => (price == null || price <= 0 ? 'mid' : price < 200_000 ? 'low' : price < 800_000 ? 'mid' : 'high');

export interface DirectionSuggestion {
  id: string;
  title: string;
  /** Vì sao nên chọn hướng này (1–2 câu, tiếng Việt). */
  reason: string;
  /** Loại KOL/KOC nên nhắm tới. */
  kolType: string;
  campaignType: string;
  templateId: string | null;
  eventKey: string | null;
  goal: string;
  period: { start: string; end: string };
  targetConfirmed: number;
  plan: CampaignPlan;
  collaboration: CollaborationType[];
  budget: { perKolVnd: number; totalVnd: number; basis: 'quote-history' | 'config' | 'price-tier' };
  alreadyCreated: boolean;
}

export interface DirectionInput {
  tenantId: string;
  /** 'YYYY-MM' */
  month: string;
  product: ProductInfo;
  cfg: TenantConfig;
  templates: CampaignTemplate[];
  /** Ứng viên đã có kết quả cuối của tenant (để tính drop rate và giá báo thực tế). */
  history: Candidate[];
  /** Campaign đã có của tenant. */
  campaigns: Campaign[];
  now: Date;
}

const TIER_FACTOR: Record<PriceTier, number> = { low: 1.2, mid: 1, high: 0.5 };
const TIER_BUDGET: Record<PriceTier, number> = { low: 300_000, mid: 1_500_000, high: 4_000_000 };
const TIER_LABEL: Record<PriceTier, string> = { low: 'giá mềm', mid: 'giá tầm trung', high: 'giá cao' };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const scaled = (base: number, tier: PriceTier) => Math.max(5, Math.round(base * TIER_FACTOR[tier]));
const fmtVnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export const suggestDirections = (i: DirectionInput): DirectionSuggestion[] => {
  if (!MONTH_RE.test(i.month)) throw new Error('Tháng không hợp lệ (YYYY-MM).');
  if (i.history.some((c) => c.tenantId !== i.tenantId) || i.campaigns.some((c) => c.tenantId !== i.tenantId)) {
    throw new Error('Lịch sử gợi ý lẫn dữ liệu tenant khác.');
  }
  const year = Number(i.month.slice(0, 4));
  const mon = Number(i.month.slice(5));
  const today = Date.UTC(i.now.getUTCFullYear(), i.now.getUTCMonth(), i.now.getUTCDate());
  const monthStart = Date.UTC(year, mon - 1, 1);
  const monthEnd = Date.UTC(year, mon, 0);
  const tier = priceTier(i.product.price);
  const dropRate = suggestDropRate(i.history, i.cfg);
  const dropPct = (dropRate.min + dropRate.max) / 2;
  const dropNote =
    dropRate.source === 'tenant-history'
      ? `Tỷ lệ drop thực tế của công ty khoảng ${Math.round(dropPct * 100)}% (từ ${dropRate.sample} người đã có kết quả).`
      : `Công ty chưa đủ dữ liệu, tạm dùng tỷ lệ drop ${Math.round(dropRate.min * 100)}–${Math.round(dropRate.max * 100)}%.`;

  // Giá báo thực tế của chính tenant (đủ 5 mẫu mới tin).
  const quotes = i.history.map((c) => c.quotedPriceVnd).filter((q): q is number => q != null && q > 0);
  const basePerKol =
    quotes.length >= 5
      ? { v: round50k(median(quotes)), basis: 'quote-history' as const }
      : i.cfg.defaultBudgetPerKolVnd != null
        ? { v: i.cfg.defaultBudgetPerKolVnd, basis: 'config' as const }
        : { v: TIER_BUDGET[tier], basis: 'price-tier' as const };

  const make = (d: {
    id: string; title: string; reason: string; kolType: string; campaignType: string; eventKey: string | null; goal: string;
    start: number; end: number; target: number; collaboration: CollaborationType[]; budgetFactor: number;
  }): DirectionSuggestion => {
    const plan = buildCampaignPlan(d.target, dropRate);
    const perKolVnd = round50k(basePerKol.v * d.budgetFactor);
    const period = { start: isoDate(d.start), end: isoDate(d.end) };
    return {
      id: d.id,
      title: d.title,
      reason: `${d.reason} ${dropNote}`,
      kolType: d.kolType,
      campaignType: d.campaignType,
      templateId: templateForType(i.templates, d.campaignType)?.id ?? null,
      eventKey: d.eventKey,
      goal: d.goal,
      period,
      targetConfirmed: d.target,
      plan,
      collaboration: d.collaboration,
      budget: { perKolVnd, totalVnd: perKolVnd * d.target, basis: basePerKol.basis },
      alreadyCreated: i.campaigns.some((c) => c.product?.id === i.product.id && c.direction?.id === d.id && c.period.start.slice(0, 7) === period.start.slice(0, 7))
    };
  };

  // Tết theo Âm lịch nên mốc cao điểm cố định chỉ là ước lượng; ghi rõ ngày mùng 1 để người duyệt không hiểu nhầm.
  const TET_DAY_BY_YEAR: Record<number, string> = { 2026: '17/02/2026', 2027: '06/02/2027', 2028: '26/01/2028' };
  const eventLead = (key: string, name: string, y: number) =>
    key === 'tet'
      ? `Tháng này cần chuẩn bị cho ${name}${TET_DAY_BY_YEAR[y] ? ` (mùng 1 Tết ngày ${TET_DAY_BY_YEAR[y]})` : ''}`
      : `Tháng này có ${name}`;

  const out: DirectionSuggestion[] = [];
  const tierText = `${i.product.name} thuộc nhóm ${TIER_LABEL[tier]}`;

  // 1) Hướng theo mốc sale/lễ của công ty rơi trong tháng (tối đa 2, gần nhất trước).
  const events = i.cfg.seasonalCalendar.filter((e) => e.month === mon).sort((a, b) => a.day - b.day).slice(0, 2);
  for (const e of events) {
    const peak = Date.UTC(year, e.month - 1, e.day);
    const start = Math.max(today, peak - e.leadDays * DAY_MS);
    const past = i.campaigns.filter((c) => c.eventKey === e.key);
    const history = past.length ? ` Công ty đã từng chạy ${past.length} campaign cho mốc này.` : '';
    out.push(make({
      id: `event:${e.key}`,
      title: `Bám mốc ${e.name}`,
      reason: `${eventLead(e.key, e.name, year)}, cần bắt đầu liên hệ từ ${isoDate(start).split('-').reverse().slice(0, 2).join('/')} để kịp lên video trước ngày sale. ${tierText} nên ưu tiên ${tier === 'high' ? 'ít người nhưng review kỹ' : 'KOC có đơn hàng thật'}.${history}`,
      kolType: tier === 'high' ? 'KOL review chuyên sâu, 50–300k follow' : tier === 'low' ? 'KOC nhỏ có lượt bán, 5–50k follow' : 'Mix KOC bán hàng và micro-KOL, 10–100k follow',
      campaignType: e.campaignType ?? 'general',
      eventKey: e.key,
      goal: `${e.goal} — ${i.product.name}`,
      start,
      end: peak + 7 * DAY_MS,
      target: scaled(e.targetConfirmed, tier),
      collaboration: tier === 'low' ? ['commission', 'gifting'] : ['commission', 'paid'],
      budgetFactor: 1
    }));
  }

  // 2) Hướng quanh năm, xếp theo tầm giá sản phẩm.
  const start = Math.max(today, monthStart);
  const end = Math.max(start, monthEnd);
  const evergreen: Record<'seeding' | 'gmv' | 'content', Parameters<typeof make>[0]> = {
    seeding: {
      id: 'evergreen:seeding', title: 'Seeding review thật bằng KOC nhỏ',
      reason: `Gửi sản phẩm cho nhiều KOC nhỏ để có video review đa dạng, ít tốn tiền mặt. ${tierText}, phù hợp tạo độ phủ trước khi đẩy mạnh.`,
      kolType: 'KOC nhỏ 5–30k follow, hợp tác nhận hàng hoặc hoa hồng', campaignType: 'general', eventKey: null,
      goal: `Phủ video review thật cho ${i.product.name}`, start, end, target: scaled(20, tier), collaboration: ['gifting', 'commission'], budgetFactor: 0.3
    },
    gmv: {
      id: 'evergreen:gmv', title: 'Đẩy doanh số bằng KOL/KOC có bán hàng',
      reason: `Chọn người đã có GMV trong ngành ${i.product.category || 'tương tự'} để kéo đơn hàng ngay trong tháng. ${tierText}.`,
      kolType: 'KOL/KOC có GMV 30 ngày ổn định, tỷ lệ chuyển đổi tốt', campaignType: 'general', eventKey: null,
      goal: `Tăng GMV cho ${i.product.name}`, start, end, target: scaled(12, tier), collaboration: ['commission', 'paid'], budgetFactor: 1
    },
    content: {
      id: 'evergreen:content', title: 'Video nội dung sáng tạo / lifestyle',
      reason: `Làm vài video chất lượng cao kể câu chuyện về sản phẩm, dùng được cho quảng cáo lâu dài. ${tierText}.`,
      kolType: 'KOL nội dung lifestyle/du lịch, 50–200k follow', campaignType: 'general', eventKey: null,
      goal: `Bộ video nội dung cho ${i.product.name}`, start, end, target: scaled(6, tier), collaboration: ['paid'], budgetFactor: 2
    }
  };
  const order: Array<keyof typeof evergreen> = tier === 'low' ? ['seeding', 'gmv', 'content'] : tier === 'high' ? ['content', 'gmv', 'seeding'] : ['gmv', 'seeding', 'content'];
  for (const k of order) out.push(make(evergreen[k]));
  return out;
};
