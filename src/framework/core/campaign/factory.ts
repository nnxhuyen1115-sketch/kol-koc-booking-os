import type { TenantConfig } from '../config/tenantConfig';
import type { Candidate } from '../schema';
import { buildCampaignPlan, suggestDropRate } from './dropMath';
import type { Campaign } from './model';

export interface NewCampaignInput {
  id: string;
  name: string;
  campaignType: string;
  templateId?: string | null;
  eventKey?: string | null;
  period: { start: string; end: string };
  goal: string;
  targetConfirmed: number;
  product?: Campaign['product'];
  direction?: Campaign['direction'];
  createdBy: string | null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Tạo campaign ở trạng thái SUGGESTED cho một tenant.
 * Drop rate lấy từ lịch sử của CHÍNH tenant (đủ mẫu) hoặc config tenant; không bao giờ dùng dữ liệu tenant khác.
 */
export const newCampaign = (tenantId: string, input: NewCampaignInput, cfg: TenantConfig, tenantHistory: Candidate[], now: Date): Campaign => {
  if (!input.name.trim()) throw new Error('Tên campaign không được trống.');
  if (!ISO_DATE.test(input.period.start) || !ISO_DATE.test(input.period.end) || input.period.start > input.period.end) {
    throw new Error('Thời gian campaign không hợp lệ (YYYY-MM-DD, bắt đầu ≤ kết thúc).');
  }
  if (!Number.isInteger(input.targetConfirmed) || input.targetConfirmed < 1) throw new Error('Số KOL/KOC cần chốt phải là số nguyên ≥ 1.');
  if (tenantHistory.some((c) => c.tenantId !== tenantId)) throw new Error('Lịch sử drop rate lẫn dữ liệu tenant khác.');
  const plan = buildCampaignPlan(input.targetConfirmed, suggestDropRate(tenantHistory, cfg));
  const at = now.toISOString();
  return {
    tenantId,
    id: input.id,
    name: input.name.trim(),
    campaignType: input.campaignType || 'general',
    templateId: input.templateId ?? null,
    eventKey: input.eventKey ?? null,
    period: input.period,
    goal: input.goal,
    targetConfirmed: input.targetConfirmed,
    dropRate: plan.dropRate,
    plannedContactCount: plan.plannedContactCount,
    status: 'SUGGESTED',
    booking: null,
    briefQuestions: null,
    ...(input.product ? { product: input.product } : {}),
    ...(input.direction ? { direction: input.direction } : {}),
    createdBy: input.createdBy,
    createdAt: at,
    updatedAt: at,
    version: 0
  };
};

/** Sửa mục tiêu → tính lại số cần liên hệ với drop rate đã chốt của campaign. */
export const retarget = (c: Campaign, targetConfirmed: number): Campaign => {
  if (!Number.isInteger(targetConfirmed) || targetConfirmed < 1) throw new Error('Số KOL/KOC cần chốt phải là số nguyên ≥ 1.');
  return { ...c, targetConfirmed, plannedContactCount: buildCampaignPlan(targetConfirmed, c.dropRate).plannedContactCount };
};
