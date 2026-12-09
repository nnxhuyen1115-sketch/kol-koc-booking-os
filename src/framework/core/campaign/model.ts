import type { BriefQuestionConfig } from '../config/tenantConfig';
import type { ResearchQuery } from '../plugins/types';
import type { ChannelId } from '../schema';

/** Data model campaign của framework. Mọi bản ghi đều mang tenantId. */

export type CampaignStatus = 'SUGGESTED' | 'APPROVED' | 'BRIEFING' | 'RESEARCHING' | 'LIST_REVIEW' | 'BOOKING' | 'DONE';

export interface StatusEvent {
  from: CampaignStatus | null;
  to: CampaignStatus;
  at: string;
  actorUserId: string | null;
  note?: string;
}

export interface DropRatePlan {
  min: number;
  max: number;
  /** config: lấy từ config tenant; tenant-history: học từ kết quả thực tế của CHÍNH tenant này. */
  source: 'config' | 'tenant-history';
  sample: number;
}

export type ChannelBlockKind = 'session' | 'restricted' | 'error';

export interface BookingAlert {
  at: string;
  level: 'info' | 'warning' | 'error';
  channel?: ChannelId;
  message: string;
}

export interface BookingState {
  mode: 'trial' | 'full';
  fullRunApprovedAt: string | null;
  fullRunApprovedBy: string | null;
  autoRun: boolean;
  channelBlocks: Record<ChannelId, { kind: ChannelBlockKind; reason: string; at: string }>;
  consecutiveErrors: Record<ChannelId, number>;
  lastRepliesCheckedAt: Record<ChannelId, string>;
  alerts: BookingAlert[];
}

/** Sản phẩm campaign nhắm tới (bản chụp lúc tạo, không phụ thuộc danh sách Products sau này). */
export interface CampaignProduct { id: string; name: string; category: string; price: number | null }

/** Hướng booking đã chọn từ gợi ý; brief dùng lại để điền sẵn. */
export interface CampaignDirection {
  id: string;
  title: string;
  reason: string;
  kolType: string;
  collaboration: CollaborationType[];
  budgetPerKolVnd: number;
}

export interface Campaign {
  tenantId: string;
  id: string;
  name: string;
  /** Loại campaign (vd "double-day", "launch") — chọn CampaignTemplate và mẫu tin. */
  campaignType: string;
  templateId: string | null;
  eventKey: string | null;
  period: { start: string; end: string };
  goal: string;
  targetConfirmed: number;
  dropRate: DropRatePlan;
  plannedContactCount: number;
  status: CampaignStatus;
  booking: BookingState | null;
  /** Bộ câu hỏi brief đã chốt cho campaign (sinh một lần, giữ nguyên để kiểm tra câu trả lời). */
  briefQuestions: BriefQuestionConfig[] | null;
  /** Tùy chọn: campaign tạo từ màn gợi ý có sản phẩm + hướng; campaign cũ không có. */
  product?: CampaignProduct | null;
  direction?: CampaignDirection | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  /** Tăng mỗi lần lưu, chống ghi đè lẫn nhau. */
  version: number;
}

export type CollaborationType = 'paid' | 'commission' | 'gifting';

/** Tiêu chí đã chuẩn hóa từ câu trả lời brief. */
export interface BriefCriteria {
  ageRange: { min: number; max: number } | null;
  gmvMin: number | null;
  gmvWindowDays: number | null;
  category: string | null;
  budgetPerKolMax: number | null;
  collaborationTypes: CollaborationType[];
  /** Câu trả lời cho câu hỏi tùy biến của tenant/template: { id câu hỏi: câu trả lời }. */
  extra: Record<string, string>;
}

export interface CampaignBrief {
  tenantId: string;
  campaignId: string;
  /** Câu trả lời thô theo id câu hỏi (để hiển thị lại). */
  answers: Record<string, string>;
  criteria: BriefCriteria;
  updatedAt: string;
  updatedBy: string | null;
}

export type ResearchRoundStatus = 'running' | 'done' | 'failed';

export interface ResearchRound {
  tenantId: string;
  id: string;
  campaignId: string;
  roundNo: number;
  providers: string[];
  query: ResearchQuery;
  feedback: string | null;
  status: ResearchRoundStatus;
  error: string | null;
  resultCount: number;
  createdAt: string;
  finishedAt: string | null;
}

export type AttemptStatus = 'queued' | 'sent' | 'failed' | 'replied';

export interface BookingAttempt {
  tenantId: string;
  id: string;
  campaignId: string;
  candidateId: string;
  channel: ChannelId;
  accountId: string;
  /** 0 = lời mời, 1..M = follow-up. */
  sequence: number;
  status: AttemptStatus;
  /** campaignId:candidateId:channel:sequence — duy nhất trong tenant, chống gửi trùng. */
  idempotencyKey: string;
  recipient: string;
  subject: string | null;
  body: string;
  externalId: string | null;
  threadKey: string | null;
  sentAt: string | null;
  repliedAt: string | null;
  error: string | null;
  createdAt: string;
}

export const attemptKey = (campaignId: string, candidateId: string, channel: ChannelId, sequence: number) =>
  `${campaignId}:${candidateId}:${channel}:${sequence}`;

export const initialBookingState = (): BookingState => ({
  mode: 'trial',
  fullRunApprovedAt: null,
  fullRunApprovedBy: null,
  autoRun: false,
  channelBlocks: {},
  consecutiveErrors: {},
  lastRepliesCheckedAt: {},
  alerts: []
});
