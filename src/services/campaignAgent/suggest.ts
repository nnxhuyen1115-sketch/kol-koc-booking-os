import type { CampaignAgentConfig } from './config';
import { buildCampaignPlan } from './dropMath';
import { transition } from './stateMachine';
import type { Campaign } from './types';

/** Mốc mua sắm trong năm; là dữ liệu cấu hình, sửa/thêm không cần đổi logic. */
export interface SeasonalEvent {
  key: string;
  name: string;
  /** Tháng (1–12) và ngày cao điểm. */
  month: number;
  day: number;
  goal: string;
  targetConfirmed: number;
  /** Bắt đầu booking trước cao điểm bao nhiêu ngày (KOC cần thời gian nhận hàng, quay, air). */
  leadDays: number;
}

export const DEFAULT_SEASONAL_EVENTS: SeasonalEvent[] = [
  { key: 'tet', name: 'Tết Nguyên Đán', month: 1, day: 20, goal: 'Phủ video quà Tết, du lịch Tết', targetConfirmed: 30, leadDays: 40 },
  { key: '3-3', name: 'Sale 3.3', month: 3, day: 3, goal: 'Đẩy GMV ngày đôi 3.3', targetConfirmed: 15, leadDays: 25 },
  { key: '4-4', name: 'Sale 4.4', month: 4, day: 4, goal: 'Đẩy GMV ngày đôi 4.4', targetConfirmed: 15, leadDays: 25 },
  { key: 'summer', name: 'Mùa du lịch hè', month: 6, day: 1, goal: 'Review balo, phụ kiện du lịch hè', targetConfirmed: 30, leadDays: 35 },
  { key: '6-6', name: 'Sale giữa năm 6.6', month: 6, day: 6, goal: 'Đẩy GMV sale giữa năm', targetConfirmed: 20, leadDays: 25 },
  { key: '7-7', name: 'Sale 7.7', month: 7, day: 7, goal: 'Đẩy GMV ngày đôi 7.7', targetConfirmed: 15, leadDays: 25 },
  { key: '8-8', name: 'Sale 8.8', month: 8, day: 8, goal: 'Đẩy GMV ngày đôi 8.8', targetConfirmed: 15, leadDays: 25 },
  { key: '9-9', name: 'Sale 9.9', month: 9, day: 9, goal: 'Đẩy GMV ngày đôi 9.9', targetConfirmed: 20, leadDays: 25 },
  { key: '10-10', name: 'Sale 10.10', month: 10, day: 10, goal: 'Đẩy GMV ngày đôi 10.10', targetConfirmed: 20, leadDays: 25 },
  { key: '11-11', name: 'Siêu sale 11.11', month: 11, day: 11, goal: 'Đợt sale lớn nhất năm', targetConfirmed: 35, leadDays: 30 },
  { key: '12-12', name: 'Sale 12.12 & Noel', month: 12, day: 12, goal: 'Sale cuối năm, quà Noel', targetConfirmed: 25, leadDays: 30 }
];

const DAY_MS = 86_400_000;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export interface CampaignSuggestion {
  eventKey: string;
  name: string;
  goal: string;
  period: { start: string; end: string };
  peakDate: string;
  targetConfirmed: number;
  dropRateMin: number;
  dropRateMax: number;
  plannedContactCount: number;
  expectedConfirmed: { min: number; max: number };
  expectedDropped: { min: number; max: number };
}

/**
 * Gợi ý các campaign có thời điểm bắt đầu booking nằm trong `lookaheadDays` tới.
 * Mốc đã qua cao điểm thì xét sang năm sau.
 */
export const suggestCampaigns = (
  now: Date,
  cfg: Pick<CampaignAgentConfig, 'dropRateMin' | 'dropRateMax'>,
  events: SeasonalEvent[] = DEFAULT_SEASONAL_EVENTS,
  lookaheadDays = 45
): CampaignSuggestion[] => {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return events
    .map((e) => {
      let peak = Date.UTC(now.getUTCFullYear(), e.month - 1, e.day);
      if (peak < today) peak = Date.UTC(now.getUTCFullYear() + 1, e.month - 1, e.day);
      const start = Math.max(today, peak - e.leadDays * DAY_MS);
      return { e, peak, start };
    })
    .filter(({ start }) => start - today <= lookaheadDays * DAY_MS)
    .sort((a, b) => a.peak - b.peak)
    .map(({ e, peak, start }) => {
      const plan = buildCampaignPlan(e.targetConfirmed, cfg.dropRateMin, cfg.dropRateMax);
      const year = new Date(peak).getUTCFullYear();
      return {
        eventKey: e.key,
        name: `${e.name} ${year}`,
        goal: e.goal,
        period: { start: isoDate(new Date(start)), end: isoDate(new Date(peak + 7 * DAY_MS)) },
        peakDate: isoDate(new Date(peak)),
        targetConfirmed: e.targetConfirmed,
        dropRateMin: plan.dropRateMin,
        dropRateMax: plan.dropRateMax,
        plannedContactCount: plan.plannedContactCount,
        expectedConfirmed: plan.expectedConfirmed,
        expectedDropped: plan.expectedDropped
      };
    });
};

export const createSuggestedCampaign = (s: CampaignSuggestion, id: string, now = new Date().toISOString()): Campaign => ({
  id,
  name: s.name,
  period: s.period,
  goal: s.goal,
  targetConfirmed: s.targetConfirmed,
  dropRateMin: s.dropRateMin,
  dropRateMax: s.dropRateMax,
  plannedContactCount: s.plannedContactCount,
  status: 'SUGGESTED',
  history: [{ from: null, to: 'SUGGESTED', at: now, note: `Agent gợi ý từ mốc ${s.eventKey}` }],
  createdAt: now,
  updatedAt: now
});

export type SuggestionEdit = Partial<Pick<Campaign, 'name' | 'goal' | 'period' | 'targetConfirmed' | 'dropRateMin' | 'dropRateMax'>>;

/** Checkpoint 1 – "Chỉnh sửa": chỉ khi còn SUGGESTED; tự tính lại số cần liên hệ. */
export const editSuggestion = (c: Campaign, edit: SuggestionEdit, now = new Date().toISOString()): Campaign => {
  if (c.status !== 'SUGGESTED') throw new Error('Chỉ chỉnh sửa được campaign đang ở bước đề xuất.');
  const next = { ...c, ...edit };
  const plan = buildCampaignPlan(next.targetConfirmed, next.dropRateMin, next.dropRateMax);
  return { ...next, plannedContactCount: plan.plannedContactCount, updatedAt: now };
};

/** Checkpoint 1 – "Duyệt": SUGGESTED → APPROVED → BRIEFING (agent bắt đầu hỏi brief). */
export const approveSuggestion = (c: Campaign, now = new Date().toISOString()): Campaign =>
  transition(transition(c, 'APPROVED', { now, note: 'User duyệt đề xuất' }), 'BRIEFING', { now });
