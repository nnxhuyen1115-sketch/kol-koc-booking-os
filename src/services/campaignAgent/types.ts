// Data model cho AI Agent điều phối campaign booking KOL/KOC.
// Dùng chung cho client (UI duyệt) và server (chạy agent, adapter kênh).

export type CampaignStatus =
  | 'SUGGESTED'
  | 'APPROVED'
  | 'BRIEFING'
  | 'RESEARCHING'
  | 'LIST_REVIEW'
  | 'BOOKING'
  | 'DONE';

export type Channel = 'zalo' | 'gmail' | 'tiktok';

/** Một lần chuyển trạng thái, dùng làm log và để resume. */
export interface StatusEvent {
  from: CampaignStatus | null;
  to: CampaignStatus;
  at: string;
  note?: string;
}

export interface Campaign {
  id: string;
  name: string;
  /** Khoảng thời gian chạy, ISO date (YYYY-MM-DD). */
  period: { start: string; end: string };
  goal: string;
  targetConfirmed: number;
  dropRateMin: number;
  dropRateMax: number;
  plannedContactCount: number;
  status: CampaignStatus;
  history: StatusEvent[];
  booking?: BookingState;
  createdAt: string;
  updatedAt: string;
}

export type ChannelBlockKind = 'session' | 'restricted' | 'error';

export interface BookingAlert {
  at: string;
  level: 'info' | 'warning' | 'error';
  channel?: Channel;
  message: string;
}

/** Trạng thái chạy booking; lưu cùng campaign để resume. */
export interface BookingState {
  /** trial: chỉ gửi cho N người đầu; full: user đã cho chạy cả danh sách. */
  mode: 'trial' | 'full';
  fullRunApprovedAt: string | null;
  /** Server tự chạy lượt gửi định kỳ (mặc định tắt). */
  autoRun?: boolean;
  /** Kênh bị dừng; kênh 'session' chỉ mở lại khi user đăng nhập lại. */
  channelBlocks: Partial<Record<Channel, { kind: ChannelBlockKind; reason: string; at: string }>>;
  consecutiveErrors: Partial<Record<Channel, number>>;
  lastRepliesCheckedAt: Partial<Record<Channel, string>>;
  alerts: BookingAlert[];
}

export type CollaborationType = 'paid' | 'commission' | 'gifting';

export interface CampaignBrief {
  campaignId: string;
  ageRange: { min: number; max: number } | null;
  gmvMin: number | null;
  gmvWindowDays: number | null;
  category: string | null;
  budgetPerKolMax: number | null;
  collaborationTypes: CollaborationType[];
  /** Câu hỏi do agent tự sinh theo loại campaign: { câu hỏi: câu trả lời }. */
  extraAnswers: Record<string, string>;
  updatedAt: string;
}

/** Bộ lọc gửi sang Kalodata; sinh từ brief + phản hồi "chưa đạt". */
export interface ResearchFilters {
  category: string | null;
  gmvMin: number | null;
  gmvWindowDays: number | null;
  ageRange: { min: number; max: number } | null;
  followersMin?: number | null;
  engagementMin?: number | null;
  limit: number;
  excludeKolIds?: string[];
}

export interface ResearchRound {
  id: string;
  campaignId: string;
  roundNo: number;
  filters: ResearchFilters;
  /** Lý do/tiêu chí user nhập khi bấm "chưa đạt" ở vòng trước. */
  feedback: string | null;
  createdAt: string;
}

export interface KolMetrics {
  gmv: number | null;
  followers: number | null;
  conversionRate: number | null;
  engagementRate: number | null;
  age: number | null;
  category: string | null;
}

export interface KolContact {
  tiktokUrl: string | null;
  zalo: string | null;
  email: string | null;
}

/** pending → contacted → replied → confirmed; drop: no_response, over_budget. declined: KOL từ chối thẳng. */
export type CandidateStatus =
  | 'pending'
  | 'contacted'
  | 'replied'
  | 'confirmed'
  | 'no_response'
  | 'over_budget'
  | 'declined';

export type DropReason = 'no_response' | 'over_budget';

export interface Candidate {
  id: string;
  campaignId: string;
  roundId: string;
  kolId: string;
  displayName: string;
  metrics: KolMetrics;
  contact: KolContact;
  score: number;
  approved: boolean;
  status: CandidateStatus;
  dropReason: DropReason | null;
  quotedPrice: number | null;
  followUpCount: number;
  lastContactedAt: string | null;
  /** Kênh đã gửi lời mời thành công (follow-up đi cùng kênh). */
  contactChannel?: Channel | null;
  lastReply?: string | null;
  /** Phản hồi cần người xử lý (hỏi thêm, không xác định được). */
  needsHuman?: boolean;
}

export type AttemptStatus = 'queued' | 'sent' | 'failed' | 'replied';

export interface BookingAttempt {
  id: string;
  candidateId: string;
  campaignId: string;
  channel: Channel;
  /** 0 = lời mời đầu, 1..M = follow-up. */
  sequence: number;
  status: AttemptStatus;
  /** Khóa chống gửi trùng: campaign + kol + kênh + sequence. */
  idempotencyKey: string;
  /** Số điện thoại Zalo / email / TikTok handle. */
  recipient: string;
  message: string;
  externalId: string | null;
  threadId: string | null;
  sentAt: string | null;
  repliedAt: string | null;
  error: string | null;
}
