import type { TenantConfig } from '../config/tenantConfig';
import type { Candidate, DropReason } from '../schema';
import type { DropRatePlan } from './model';

const DAY_MS = 86_400_000;

/** Số cần liên hệ = confirmed mong muốn / (1 − drop_rate), làm tròn lên. */
export const contactsNeeded = (targetConfirmed: number, dropRate: number): number => {
  if (!Number.isFinite(targetConfirmed) || targetConfirmed <= 0) throw new Error('Số confirmed mong muốn phải > 0.');
  if (!(dropRate >= 0 && dropRate < 1)) throw new Error('drop rate phải nằm trong [0, 1).');
  // Trừ epsilon để tránh lỗi dấu phẩy động (25 / 0.2 = 125.00000000000001).
  return Math.ceil(targetConfirmed / (1 - dropRate) - 1e-9);
};

export interface CampaignPlan {
  targetConfirmed: number;
  dropRate: DropRatePlan;
  /** Dùng drop rate cao nhất để đủ người trong trường hợp xấu. */
  plannedContactCount: number;
  expectedDropped: { min: number; max: number };
  expectedConfirmed: { min: number; max: number };
}

const floorSafe = (n: number) => Math.floor(n + 1e-9);

export const buildCampaignPlan = (targetConfirmed: number, dropRate: DropRatePlan): CampaignPlan => {
  if (dropRate.min > dropRate.max) throw new Error('drop rate min không được lớn hơn max.');
  const planned = contactsNeeded(targetConfirmed, dropRate.max);
  const confirmedMin = floorSafe(planned * (1 - dropRate.max));
  const confirmedMax = floorSafe(planned * (1 - dropRate.min));
  return {
    targetConfirmed,
    dropRate,
    plannedContactCount: planned,
    expectedDropped: { min: planned - confirmedMax, max: planned - confirmedMin },
    expectedConfirmed: { min: confirmedMin, max: confirmedMax }
  };
};

type FollowUpCfg = Pick<TenantConfig, 'followUp'>;

const waitedEnough = (c: Candidate, now: Date, cfg: FollowUpCfg) =>
  !!c.lastContactedAt && now.getTime() - new Date(c.lastContactedAt).getTime() >= cfg.followUp.intervalDays * DAY_MS;

/** Đã liên hệ, hết lượt follow-up và chờ đủ N ngày → drop no_response. */
export const isNoResponse = (c: Candidate, now: Date, cfg: FollowUpCfg) =>
  c.status === 'contacted' && c.followUpCount >= cfg.followUp.maxCount && waitedEnough(c, now, cfg);

/** Chưa trả lời, còn lượt follow-up và chờ đủ N ngày → đến hạn nhắc. */
export const isFollowUpDue = (c: Candidate, now: Date, cfg: FollowUpCfg) =>
  c.status === 'contacted' && c.followUpCount < cfg.followUp.maxCount && waitedEnough(c, now, cfg);

export const markNoResponse = (c: Candidate): Candidate => ({ ...c, status: 'no_response', dropReason: 'no_response' });

/** Báo giá vượt ngân sách mỗi người → over_budget (không tự đàm phán); trong ngân sách → chờ xác nhận. */
export const applyQuote = (c: Candidate, quotedPriceVnd: number, budgetPerKolMax: number | null): Candidate => {
  const base = { ...c, quotedPriceVnd };
  if (budgetPerKolMax != null && quotedPriceVnd > budgetPerKolMax) return { ...base, status: 'over_budget', dropReason: 'over_budget' };
  return { ...base, status: 'replied', dropReason: null };
};

export interface DropStats {
  finished: number;
  confirmed: number;
  byReason: Record<DropReason, number>;
  /** (đã kết thúc − confirmed) / đã kết thúc; null khi chưa ai kết thúc. */
  dropRate: number | null;
}

/** Thống kê drop từ ứng viên đã có kết quả cuối. Chỉ nhận ứng viên của MỘT tenant. */
export const computeDropStats = (candidates: Candidate[]): DropStats => {
  const tenants = new Set(candidates.map((c) => c.tenantId));
  if (tenants.size > 1) throw new Error('Không được gộp dữ liệu nhiều tenant khi tính drop rate.');
  const byReason: Record<DropReason, number> = { no_response: 0, over_budget: 0, declined: 0 };
  let confirmed = 0;
  for (const c of candidates) {
    if (c.status === 'confirmed') confirmed++;
    else if (c.status === 'no_response' || c.status === 'over_budget' || c.status === 'declined') byReason[c.status]++;
  }
  const finished = confirmed + byReason.no_response + byReason.over_budget + byReason.declined;
  return { finished, confirmed, byReason, dropRate: finished ? (finished - confirmed) / finished : null };
};

/**
 * Drop rate cho campaign mới của tenant: đủ mẫu (minSampleForLearnedDropRate) thì lấy quanh tỷ lệ thực tế
 * của chính tenant ±5 điểm %, chưa đủ thì dùng config tenant.
 */
export const suggestDropRate = (tenantHistory: Candidate[], cfg: Pick<TenantConfig, 'dropRate' | 'minSampleForLearnedDropRate'>): DropRatePlan => {
  const stats = computeDropStats(tenantHistory);
  if (stats.dropRate == null || stats.finished < cfg.minSampleForLearnedDropRate) {
    return { min: cfg.dropRate.min, max: cfg.dropRate.max, source: 'config', sample: stats.finished };
  }
  const clamp = (n: number) => Math.min(0.95, Math.max(0, Math.round(n * 100) / 100));
  return { min: clamp(stats.dropRate - 0.05), max: clamp(stats.dropRate + 0.05), source: 'tenant-history', sample: stats.finished };
};
