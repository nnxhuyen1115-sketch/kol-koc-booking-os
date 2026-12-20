import type { TenantConfig } from '../config/tenantConfig';
import type { ChannelId, ConversationRef, Creator, OutboundMessage, Reply, SentMessage } from '../schema';

/**
 * Interface plugin. Core chỉ phụ thuộc vào file này; code riêng của Kalodata/Zalo/Gmail/TikTok nằm trong plugins/
 * và chỉ composition root (server/) mới import chúng để đăng ký vào registry.
 */

export type PluginKind = 'research' | 'channel' | 'llm';

/** Secret của tenant, chỉ đọc được trong namespace của plugin (plugin "kalodata" chỉ thấy "kalodata.*"). */
export interface ScopedSecrets {
  get(key: string): string | null;
}

/** Phiên đăng nhập (cookie/storage) của một tài khoản kênh, đã mã hóa bằng khóa của tenant. */
export interface ScopedSessionStore {
  load<T>(accountId: string): T | null;
  save(accountId: string, state: unknown): void;
  remove(accountId: string): void;
}

export interface PluginLogger {
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

/** Mọi lời gọi plugin đều kèm ngữ cảnh tenant; plugin không giữ trạng thái dùng chung giữa các tenant. */
export interface PluginContext {
  tenantId: string;
  config: TenantConfig;
  secrets: ScopedSecrets;
  sessions: ScopedSessionStore;
  log: PluginLogger;
  now(): Date;
  signal?: AbortSignal;
}

export interface SecretRequirement {
  key: string;
  label: string;
  required: boolean;
}

interface PluginBase {
  /** Id duy nhất trong cùng loại: chữ thường, số, gạch ngang. */
  id: string;
  kind: PluginKind;
  displayName: string;
  /** Secret mà tenant phải nhập (owner nhập qua API, lưu mã hóa). */
  secrets?: SecretRequirement[];
}

// ---------- Research ----------

export interface ResearchQuery {
  category: string | null;
  keywords: string[];
  followersMin: number | null;
  gmvMin: number | null;
  gmvWindowDays: number | null;
  engagementMin: number | null;
  ageRange: string | null;
  /** externalId đã có ở các vòng trước — provider nên bỏ qua để tiết kiệm quota. */
  excludeExternalIds: string[];
  limit: number;
}

export interface ResearchResult {
  creators: Creator[];
  /** Provider tự báo những filter không hỗ trợ (core sẽ tự lọc lại sau). */
  unsupportedFilters?: string[];
}

export interface ResearchProvider extends PluginBase {
  kind: 'research';
  search(ctx: PluginContext, query: ResearchQuery): Promise<ResearchResult>;
}

// ---------- Channel ----------

export interface ChannelAccount {
  channel: ChannelId;
  accountId: string;
  label?: string;
}

export type SessionState = 'ok' | 'not_logged_in' | 'expired' | 'challenge' | 'restricted';

export interface SessionStatus {
  state: SessionState;
  /** Mô tả ngắn cho người dùng (không chứa secret). */
  detail?: string;
}

export interface InteractiveLogin {
  /**
   * Bắt đầu đăng nhập do NGƯỜI DÙNG tự làm (agent không nhập mật khẩu/OTP):
   * - kênh trình duyệt: mở cửa sổ Chrome thật;
   * - kênh OAuth: trả authUrl để người dùng mở; state do server sinh và gắn với (tenant, kênh, tài khoản).
   */
  start(ctx: PluginContext, account: ChannelAccount, opts?: { oauthState?: string; loginHint?: string }): Promise<{ instructions: string; authUrl?: string }>;
  /** Kênh OAuth: nhận tham số callback (code…), đổi token và lưu qua ctx.sessions. */
  completeOAuth?(ctx: PluginContext, account: ChannelAccount, params: Record<string, string>): Promise<SessionStatus>;
  /** Kiểm tra đã đăng nhập xong chưa; xong thì lưu phiên mã hóa qua ctx.sessions. */
  finish(ctx: PluginContext, account: ChannelAccount): Promise<SessionStatus>;
  cancel(ctx: PluginContext, account: ChannelAccount): Promise<void>;
}

export interface ChannelAdapter extends PluginBase {
  kind: 'channel';
  /** Id kênh = id plugin, trùng với khóa trong config.rateLimits / channels.priority. */
  id: ChannelId;
  /** Kênh này cần loại địa chỉ gì, để core chọn contact phù hợp. */
  addressKind: 'phone' | 'email' | 'profile_url' | 'other';
  checkSession(ctx: PluginContext, account: ChannelAccount): Promise<SessionStatus>;
  /**
   * Gửi một tin. Lỗi phải ném đúng loại: SessionExpiredError (dừng tenant), ChannelRestrictedError (dừng kênh),
   * RecipientUnavailableError (bỏ người này, thử kênh khác), TransientPluginError (thử lại).
   */
  send(ctx: PluginContext, account: ChannelAccount, message: OutboundMessage): Promise<SentMessage>;
  readReplies(ctx: PluginContext, account: ChannelAccount, conversations: ConversationRef[]): Promise<Reply[]>;
  login?: InteractiveLogin;
  /** Giải phóng tài nguyên (trình duyệt…) của một tenant/tài khoản. */
  release?(ctx: PluginContext, account: ChannelAccount): Promise<void>;
}

// ---------- LLM ----------

export interface LlmRequest {
  system?: string;
  prompt: string;
  /** Yêu cầu trả JSON; provider trả về chuỗi JSON, core tự parse + validate. */
  json?: boolean;
  maxOutputTokens?: number;
}

export interface LlmProvider extends PluginBase {
  kind: 'llm';
  generate(ctx: PluginContext, request: LlmRequest): Promise<string>;
}

export type AnyPlugin = ResearchProvider | ChannelAdapter | LlmProvider;
export type PluginByKind = { research: ResearchProvider; channel: ChannelAdapter; llm: LlmProvider };

// ---------- Lỗi chuẩn ----------

export class PluginError extends Error {
  readonly retryable: boolean = false;
  constructor(message: string, public readonly pluginId?: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Phiên hết hạn / bị đăng xuất / captcha / yêu cầu xác minh: dừng mọi tác vụ của tenant trên kênh, báo người dùng. Không thử vượt. */
export class SessionExpiredError extends PluginError {}
/** Kênh hạn chế tài khoản (bị chặn gửi, spam warning…): dừng kênh này của tenant. */
export class ChannelRestrictedError extends PluginError {}
/** Không gửi được cho người này (số không có Zalo, email sai…): bỏ qua người này/thử kênh khác. */
export class RecipientUnavailableError extends PluginError {}
/** Lỗi tạm thời (mạng, 5xx, timeout): được thử lại có giới hạn. */
export class TransientPluginError extends PluginError {
  override readonly retryable = true;
}
/** Thiếu secret/config để plugin chạy. */
export class PluginConfigError extends PluginError {}
