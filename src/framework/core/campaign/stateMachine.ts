import type { Campaign, CampaignStatus, StatusEvent } from './model';

/**
 * State machine campaign. LIST_REVIEW → RESEARCHING là vòng "chưa đạt, research lại".
 * Hàm thuần: không đọc/ghi DB, không kiểm tra quyền (checkpoint làm việc đó trước khi gọi).
 */
export const TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  SUGGESTED: ['APPROVED'],
  APPROVED: ['BRIEFING'],
  BRIEFING: ['RESEARCHING'],
  RESEARCHING: ['LIST_REVIEW'],
  LIST_REVIEW: ['BOOKING', 'RESEARCHING'],
  BOOKING: ['DONE'],
  DONE: []
};

export class InvalidTransitionError extends Error {
  constructor(public readonly from: CampaignStatus, public readonly to: CampaignStatus, reason?: string) {
    super(`Không thể chuyển ${from} → ${to}${reason ? `: ${reason}` : ''}`);
    this.name = 'InvalidTransitionError';
  }
}

export interface TransitionContext {
  /** Số vòng research đã chạy (bắt buộc khi research lại). */
  researchRounds?: number;
  maxResearchRounds?: number;
  /** Lý do "chưa đạt" (bắt buộc khi research lại). */
  feedback?: string;
  /** Số ứng viên đã duyệt (bắt buộc > 0 để sang BOOKING). */
  approvedCandidates?: number;
  actorUserId?: string | null;
  now?: string;
  note?: string;
}

export const canTransition = (from: CampaignStatus, to: CampaignStatus) => TRANSITIONS[from].includes(to);

/** Trả về campaign mới + sự kiện để ghi log; không sửa object cũ. */
export const transition = (campaign: Campaign, to: CampaignStatus, ctx: TransitionContext = {}): { campaign: Campaign; event: StatusEvent } => {
  const from = campaign.status;
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);

  if (from === 'LIST_REVIEW' && to === 'RESEARCHING') {
    if (!ctx.feedback?.trim()) throw new InvalidTransitionError(from, to, 'cần nhập lý do/tiêu chí cần đổi');
    const max = ctx.maxResearchRounds ?? Infinity;
    if ((ctx.researchRounds ?? 0) >= max) throw new InvalidTransitionError(from, to, `đã đạt tối đa ${max} vòng research`);
  }
  if (from === 'LIST_REVIEW' && to === 'BOOKING' && !(ctx.approvedCandidates && ctx.approvedCandidates > 0)) {
    throw new InvalidTransitionError(from, to, 'chưa duyệt người nào trong danh sách');
  }

  const at = ctx.now ?? new Date().toISOString();
  const note = ctx.feedback ?? ctx.note;
  const event: StatusEvent = { from, to, at, actorUserId: ctx.actorUserId ?? null, ...(note ? { note } : {}) };
  return { campaign: { ...campaign, status: to, updatedAt: at }, event };
};
