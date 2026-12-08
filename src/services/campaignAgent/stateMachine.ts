import type { Campaign, CampaignStatus } from './types';

/** Các bước chuyển hợp lệ. LIST_REVIEW → RESEARCHING là vòng "chưa đạt, research lại". */
const TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  SUGGESTED: ['APPROVED'],
  APPROVED: ['BRIEFING'],
  BRIEFING: ['RESEARCHING'],
  RESEARCHING: ['LIST_REVIEW'],
  LIST_REVIEW: ['BOOKING', 'RESEARCHING'],
  BOOKING: ['DONE'],
  DONE: []
};

export class InvalidTransitionError extends Error {
  constructor(public from: CampaignStatus, public to: CampaignStatus, reason?: string) {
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
  /** Số candidate đã được duyệt (bắt buộc > 0 để sang BOOKING). */
  approvedCandidates?: number;
  now?: string;
  note?: string;
}

export const canTransition = (from: CampaignStatus, to: CampaignStatus) => TRANSITIONS[from].includes(to);

/** Trả về campaign mới (không sửa object cũ), có thêm một dòng log trong history. */
export const transition = (campaign: Campaign, to: CampaignStatus, ctx: TransitionContext = {}): Campaign => {
  const from = campaign.status;
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);

  if (from === 'LIST_REVIEW' && to === 'RESEARCHING') {
    if (!ctx.feedback?.trim()) throw new InvalidTransitionError(from, to, 'cần nhập lý do/tiêu chí cần đổi');
    const max = ctx.maxResearchRounds ?? Infinity;
    if ((ctx.researchRounds ?? 0) >= max) {
      throw new InvalidTransitionError(from, to, `đã đạt tối đa ${max} vòng research`);
    }
  }
  if (from === 'LIST_REVIEW' && to === 'BOOKING' && !(ctx.approvedCandidates && ctx.approvedCandidates > 0)) {
    throw new InvalidTransitionError(from, to, 'chưa duyệt người nào trong danh sách');
  }

  const at = ctx.now ?? new Date().toISOString();
  const note = ctx.feedback ?? ctx.note;
  return {
    ...campaign,
    status: to,
    updatedAt: at,
    history: [...campaign.history, { from, to, at, ...(note ? { note } : {}) }]
  };
};
