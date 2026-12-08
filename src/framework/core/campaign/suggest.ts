import type { SeasonalEventConfig, TenantConfig } from '../config/tenantConfig';
import { buildCampaignPlan, type CampaignPlan } from './dropMath';
import type { DropRatePlan } from './model';
import { templateForType, type CampaignTemplate } from './templates';

const DAY_MS = 86_400_000;
const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);

export interface CampaignSuggestion {
  eventKey: string;
  name: string;
  goal: string;
  campaignType: string;
  templateId: string | null;
  period: { start: string; end: string };
  peakDate: string;
  targetConfirmed: number;
  plan: CampaignPlan;
}

/**
 * Gợi ý campaign từ lịch mùa vụ CỦA TENANT: mốc có ngày bắt đầu booking trong lookaheadDays tới.
 * Mốc đã qua thì xét năm sau. Drop rate truyền vào là drop rate đã tính riêng cho tenant.
 */
export const suggestCampaigns = (
  now: Date,
  cfg: Pick<TenantConfig, 'seasonalCalendar'>,
  dropRate: DropRatePlan,
  templates: CampaignTemplate[],
  lookaheadDays = 45
): CampaignSuggestion[] => {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return cfg.seasonalCalendar
    .map((e: SeasonalEventConfig) => {
      let peak = Date.UTC(now.getUTCFullYear(), e.month - 1, e.day);
      if (peak < today) peak = Date.UTC(now.getUTCFullYear() + 1, e.month - 1, e.day);
      return { e, peak, start: Math.max(today, peak - e.leadDays * DAY_MS) };
    })
    .filter(({ start }) => start - today <= lookaheadDays * DAY_MS)
    .sort((a, b) => a.peak - b.peak)
    .map(({ e, peak, start }) => {
      const type = e.campaignType ?? 'general';
      return {
        eventKey: e.key,
        name: `${e.name} ${new Date(peak).getUTCFullYear()}`,
        goal: e.goal,
        campaignType: type,
        templateId: templateForType(templates, type)?.id ?? null,
        period: { start: isoDate(start), end: isoDate(peak + 7 * DAY_MS) },
        peakDate: isoDate(peak),
        targetConfirmed: e.targetConfirmed,
        plan: buildCampaignPlan(e.targetConfirmed, dropRate)
      };
    });
};
