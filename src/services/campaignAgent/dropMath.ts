import type { CampaignAgentConfig } from './config';
import type { Candidate, DropReason } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Số cần liên hệ = số confirmed mong muốn / (1 − drop_rate), làm tròn lên. */
export const contactsNeeded = (targetConfirmed: number, dropRate: number): number => {
  if (!Number.isFinite(targetConfirmed) || targetConfirmed <= 0) throw new Error('Số confirmed mong muốn phải > 0.');
  if (!(dropRate >= 0 && dropRate < 1)) throw new Error('drop rate phải nằm trong [0, 1).');
  // Trừ epsilon để tránh lỗi dấu phẩy động (vd 25 / 0.2 = 125.00000000000001).
  return Math.ceil(targetConfirmed / (1 - dropRate) - 1e-9);
};

export interface CampaignPlan {
  targetConfirmed: number;
  dropRateMin: number;
  dropRateMax: number;
  /** Dùng drop rate cao nhất để đủ người trong trường hợp xấu. */
  plannedContactCount: number;
  expectedDropped: { min: number; max: number };
  expectedConfirmed: { min: number; max: number };
}

export const buildCampaignPlan = (targetConfirmed: number, dropRateMin: number, dropRateMax: number): CampaignPlan => {
  if (dropRateMin > dropRateMax) throw new Error('dropRateMin không được lớn hơn dropRateMax.');
  const planned = contactsNeeded(targetConfirmed, dropRateMax);
  // Làm tròn xuống (thận trọng) nhưng bỏ qua sai số dấu phẩy động (125 × 0.2 = 24.999…).
  const floorSafe = (n: number) => Math.floor(n + 1e-9);
  const confirmedMin = floorSafe(planned * (1 - dropRateMax));
  const confirmedMax = floorSafe(planned * (1 - dropRateMin));
  return {
    targetConfirmed,
    dropRateMin,
    dropRateMax,
    plannedContactCount: planned,
    expectedDropped: { min: planned - confirmedMax, max: planned - confirmedMin },
    expectedConfirmed: { min: confirmedMin, max: confirmedMax }
  };
};

/** Đã liên hệ, hết số lần follow-up và đã chờ đủ N ngày từ lần cuối → drop no_response. */
export const isNoResponse = (c: Candidate, now: Date, cfg: Pick<CampaignAgentConfig, 'maxFollowUps' | 'followUpIntervalDays'>) => {
  if (c.status !== 'contacted' || !c.lastContactedAt) return false;
  const waited = now.getTime() - new Date(c.lastContactedAt).getTime() >= cfg.followUpIntervalDays * DAY_MS;
  return c.followUpCount >= cfg.maxFollowUps && waited;
};

/** Chưa trả lời, còn lượt follow-up và đã chờ đủ N ngày → đến hạn nhắc lại. */
export const isFollowUpDue = (c: Candidate, now: Date, cfg: Pick<CampaignAgentConfig, 'maxFollowUps' | 'followUpIntervalDays'>) => {
  if (c.status !== 'contacted' || !c.lastContactedAt) return false;
  const waited = now.getTime() - new Date(c.lastContactedAt).getTime() >= cfg.followUpIntervalDays * DAY_MS;
  return c.followUpCount < cfg.maxFollowUps && waited;
};

export const markNoResponse = (c: Candidate): Candidate => ({ ...c, status: 'no_response', dropReason: 'no_response' });

/**
 * KOL báo giá: vượt ngân sách tối đa mỗi người → drop over_budget (không tự đàm phán).
 * Trong ngân sách → giữ ở replied, chờ xác nhận.
 */
export const applyQuote = (c: Candidate, quotedPrice: number, budgetPerKolMax: number | null): Candidate => {
  const base = { ...c, quotedPrice };
  if (budgetPerKolMax != null && quotedPrice > budgetPerKolMax) {
    return { ...base, status: 'over_budget', dropReason: 'over_budget' };
  }
  return { ...base, status: 'replied', dropReason: null };
};

export interface DropStats {
  finished: number;
  confirmed: number;
  byReason: Record<DropReason | 'declined', number>;
  /** (đã kết thúc − confirmed) / đã kết thúc; null khi chưa có ai kết thúc. */
  dropRate: number | null;
}

/** Thống kê drop thực tế từ các candidate đã có kết quả cuối. */
export const computeDropStats = (candidates: Candidate[]): DropStats => {
  const byReason = { no_response: 0, over_budget: 0, declined: 0 };
  let confirmed = 0;
  for (const c of candidates) {
    if (c.status === 'confirmed') confirmed++;
    else if (c.status === 'no_response' || c.status === 'over_budget' || c.status === 'declined') byReason[c.status]++;
  }
  const finished = confirmed + byReason.no_response + byReason.over_budget + byReason.declined;
  return { finished, confirmed, byReason, dropRate: finished ? (finished - confirmed) / finished : null };
};

/**
 * Đề xuất drop rate cho campaign sau: đủ mẫu thì lấy quanh tỷ lệ thực tế (±5 điểm %),
 * chưa đủ thì giữ config.
 */
export const suggestDropRates = (
  history: Candidate[],
  cfg: Pick<CampaignAgentConfig, 'dropRateMin' | 'dropRateMax' | 'minSampleForLearnedDropRate'>
): { dropRateMin: number; dropRateMax: number; source: 'config' | 'history'; sample: number } => {
  const stats = computeDropStats(history);
  if (stats.dropRate == null || stats.finished < cfg.minSampleForLearnedDropRate) {
    return { dropRateMin: cfg.dropRateMin, dropRateMax: cfg.dropRateMax, source: 'config', sample: stats.finished };
  }
  const clamp = (n: number) => Math.min(0.95, Math.max(0, Math.round(n * 100) / 100));
  return {
    dropRateMin: clamp(stats.dropRate - 0.05),
    dropRateMax: clamp(stats.dropRate + 0.05),
    source: 'history',
    sample: stats.finished
  };
};
