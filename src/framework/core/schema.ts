/**
 * Schema chuẩn hóa dùng chung giữa core và mọi plugin.
 * Plugin phải chuyển dữ liệu riêng của nền tảng (Kalodata, Zalo, Gmail…) về đúng các kiểu này;
 * core chỉ biết các kiểu này, không biết nguồn gốc.
 */

/** Kênh liên hệ là chuỗi tự do = id của ChannelAdapter đã đăng ký (vd "zalo", "gmail"). */
export type ChannelId = string;

export interface CreatorMetrics {
  followers: number | null;
  /** GMV (VND) trong gmvWindowDays ngày gần nhất. */
  gmv: number | null;
  gmvWindowDays: number | null;
  /** Tỷ lệ tương tác dạng 0–1. */
  engagementRate: number | null;
  /** Tỷ lệ chuyển đổi (người xem → mua) dạng 0–1; nguồn không có thì null. */
  conversionRate?: number | null;
  avgViews: number | null;
  videoCount: number | null;
  /** Độ tuổi khán giả/creator chính, vd "18-24". */
  ageRange: string | null;
}

export interface ContactPoint {
  channel: ChannelId;
  /** Địa chỉ trên kênh đó: số điện thoại Zalo, email, URL hồ sơ TikTok… */
  address: string;
  /** Nguồn của contact (vd "kalodata", "booking-history"), để biết độ tin cậy. */
  source: string;
}

export interface Creator {
  /** Id của ResearchProvider đã trả về creator này. */
  source: string;
  /** Id ổn định bên nguồn, dùng để khử trùng lặp giữa các vòng research. */
  externalId: string;
  displayName: string;
  handle: string | null;
  platform: string;
  profileUrl: string | null;
  categories: string[];
  metrics: CreatorMetrics;
  contacts: ContactPoint[];
  fetchedAt: string;
}

/** pending → contacted → replied → confirmed. Drop: no_response, over_budget; declined = từ chối thẳng. */
export type CandidateStatus = 'pending' | 'contacted' | 'replied' | 'confirmed' | 'no_response' | 'over_budget' | 'declined';

export type DropReason = 'no_response' | 'over_budget' | 'declined';

export interface Candidate {
  id: string;
  tenantId: string;
  campaignId: string;
  roundNo: number;
  creator: Creator;
  score: number;
  reasons: string[];
  approved: boolean;
  status: CandidateStatus;
  dropReason: DropReason | null;
  contactChannel: ChannelId | null;
  quotedPriceVnd: number | null;
  followUpCount: number;
  lastContactedAt: string | null;
  lastReply: string | null;
  lastReplyId: string | null;
  needsHuman: boolean;
  updatedAt: string;
}

export interface Recipient {
  address: string;
  displayName: string;
}

export type MessageKind = 'invitation' | 'followup';

export interface OutboundMessage {
  /** Khóa chống gửi trùng, do engine sinh (campaign:candidate:channel:seq). */
  idempotencyKey: string;
  kind: MessageKind;
  recipient: Recipient;
  subject?: string;
  body: string;
}

export interface SentMessage {
  externalId: string | null;
  /** Khóa hội thoại để đọc phản hồi về sau (thread Gmail, id chat Zalo, URL hội thoại…). */
  threadKey: string;
  sentAt: string;
}

export interface ConversationRef {
  threadKey: string;
  recipient: Recipient;
  lastOutboundAt: string;
  /** Nội dung tin cuối agent đã gửi — kênh không có id tin (Zalo/TikTok web) dùng để tách phần trả lời. */
  lastOutboundText?: string;
}

export interface Reply {
  channel: ChannelId;
  accountId: string;
  threadKey: string;
  /** Id tin phản hồi bên kênh (hoặc hash nội dung + thời gian) — dùng khử trùng lặp. */
  externalId: string;
  text: string;
  receivedAt: string;
}

export type ReplyIntent = 'agree' | 'decline' | 'quote' | 'question' | 'unknown';
