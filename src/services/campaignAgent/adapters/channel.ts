import type { Candidate, Channel } from '../types';

/**
 * Interface chung cho mọi kênh liên hệ. Zalo/TikTok hiện chạy bằng browser automation,
 * Gmail bằng OAuth; sau này thay bằng API chính thức chỉ cần viết adapter mới.
 */
export interface ChannelAdapter {
  readonly channel: Channel;
  checkSession(): Promise<SessionStatus>;
  sendMessage(to: Recipient, message: OutboundMessage): Promise<SendResult>;
  /** Đọc phản hồi mới kể từ `since` trong các cuộc trò chuyện agent đã mở. */
  readReplies(since: string | null, conversations: Conversation[]): Promise<InboundReply[]>;
}

export type SessionProblem = 'logged_out' | 'captcha' | 'verification' | 'restricted' | 'not_configured';
export type SessionStatus = { ok: true } | { ok: false; problem: SessionProblem; message: string };

export interface Recipient {
  candidateId: string;
  displayName: string;
  /** Số Zalo / email / TikTok handle. */
  address: string;
}

export interface OutboundMessage {
  subject?: string;
  body: string;
}

export interface SendResult {
  externalId: string | null;
  threadId: string | null;
}

export interface Conversation {
  address: string;
  threadId: string | null;
  /** Tin gần nhất agent đã gửi; adapter trình duyệt dùng để nhận ra tin mới của KOL. */
  lastOutbound?: string;
}

export interface InboundReply {
  channel: Channel;
  address: string;
  threadId: string | null;
  text: string;
  receivedAt: string;
  externalId: string;
}

/** Phiên đăng nhập hết hạn / gặp captcha / yêu cầu xác minh: dừng kênh, chờ user đăng nhập lại. */
export class SessionExpiredError extends Error {
  constructor(public channel: Channel, public problem: SessionProblem, message: string) {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

/** Nền tảng hạn chế tài khoản (chặn gửi, spam warning): dừng kênh, fallback kênh khác. */
export class ChannelRestrictedError extends Error {
  constructor(public channel: Channel, message: string) {
    super(message);
    this.name = 'ChannelRestrictedError';
  }
}

/** Người nhận không có trên kênh này (vd số chưa đăng ký Zalo): thử kênh khác, không tính là kênh lỗi. */
export class RecipientUnavailableError extends Error {
  constructor(public channel: Channel, message: string) {
    super(message);
    this.name = 'RecipientUnavailableError';
  }
}

const normalizePhone = (raw: string): string | null => {
  let d = raw.replace(/[^\d+]/g, '');
  if (d.startsWith('+84')) d = `0${d.slice(3)}`;
  else if (d.startsWith('84') && d.length >= 11) d = `0${d.slice(2)}`;
  return /^0\d{9}$/.test(d) ? d : null;
};

/** Địa chỉ liên hệ của candidate trên một kênh; null nếu không có. */
export const addressFor = (c: Candidate, channel: Channel): string | null => {
  if (channel === 'zalo') return c.contact.zalo ? normalizePhone(c.contact.zalo) : null;
  if (channel === 'gmail') return c.contact.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.contact.email) ? c.contact.email.trim() : null;
  const handle = c.contact.tiktokUrl?.match(/tiktok\.com\/@([^/?#]+)/)?.[1];
  return handle ? handle.toLowerCase() : null;
};

export interface MockChannelOptions {
  session?: SessionStatus;
  /** Lần gửi thứ n (1-based) sẽ ném lỗi tương ứng. */
  failAt?: Record<number, 'session' | 'restricted' | 'error' | 'unavailable'>;
  replies?: InboundReply[];
}

/** Adapter giả cho test: ghi lại mọi tin "đã gửi", không chạm mạng. */
export const createMockChannelAdapter = (channel: Channel, opts: MockChannelOptions = {}) => {
  const sent: Array<{ to: Recipient; message: OutboundMessage }> = [];
  let session: SessionStatus = opts.session ?? { ok: true };
  let replies = [...(opts.replies ?? [])];
  let n = 0;
  return {
    channel,
    sent,
    setSession: (s: SessionStatus) => { session = s; },
    pushReply: (r: InboundReply) => { replies.push(r); },
    async checkSession() { return session; },
    async sendMessage(to: Recipient, message: OutboundMessage) {
      n++;
      const fail = opts.failAt?.[n];
      if (fail === 'session') { session = { ok: false, problem: 'logged_out', message: 'Phiên đăng nhập hết hạn (mock).' }; throw new SessionExpiredError(channel, 'logged_out', 'Phiên đăng nhập hết hạn (mock).'); }
      if (fail === 'restricted') throw new ChannelRestrictedError(channel, 'Tài khoản bị hạn chế gửi tin (mock).');
      if (fail === 'error') throw new Error('Lỗi mạng (mock).');
      if (fail === 'unavailable') throw new RecipientUnavailableError(channel, 'Không tìm thấy người nhận (mock).');
      if (!session.ok) throw new SessionExpiredError(channel, session.problem, session.message);
      sent.push({ to, message });
      return { externalId: `${channel}-msg-${n}`, threadId: `${channel}-thread-${to.address}` };
    },
    async readReplies(since: string | null) {
      const out = replies.filter((r) => !since || r.receivedAt > since);
      replies = replies.filter((r) => !out.includes(r));
      return out;
    }
  } satisfies ChannelAdapter & Record<string, unknown>;
};
