import crypto from 'node:crypto';
import type {
  ChannelAccount,
  ChannelAdapter,
  LlmProvider,
  LlmRequest,
  PluginContext,
  ResearchProvider,
  ResearchQuery,
  SessionStatus
} from '../../src/framework/core/plugins/types';
import { RecipientUnavailableError, SessionExpiredError, TransientPluginError } from '../../src/framework/core/plugins/types';
import type { ConversationRef, Creator, OutboundMessage, Reply, SentMessage } from '../../src/framework/core/schema';

/**
 * Plugin giả lập để test và demo không tốn quota/không gửi tin thật.
 * Ghi lại mọi lời gọi kèm tenantId để test chứng minh được cô lập giữa tenant.
 */

export const makeCreator = (i: number, over: Partial<Creator> = {}): Creator => ({
  source: 'mock-research',
  externalId: `mock-${i}`,
  displayName: `KOC ${i}`,
  handle: `koc${i}`,
  platform: 'tiktok',
  profileUrl: `https://www.tiktok.com/@koc${i}`,
  categories: ['balo du lịch'],
  metrics: {
    followers: 10_000 + i * 1_000,
    gmv: 50_000_000 + i * 5_000_000,
    gmvWindowDays: 30,
    engagementRate: 0.03 + (i % 5) / 100,
    avgViews: 5_000 + i * 200,
    videoCount: 40 + i,
    ageRange: '18-24'
  },
  contacts: [
    { channel: 'mock-chat', address: `090000${String(i).padStart(4, '0')}`, source: 'mock-research' },
    { channel: 'mock-mail', address: `koc${i}@example.test`, source: 'mock-research' }
  ],
  fetchedAt: new Date(0).toISOString(),
  ...over
});

export interface MockResearchOptions {
  id?: string;
  creators?: Creator[];
  /** Ném TransientPluginError n lần đầu (thử resume/retry). */
  failTimes?: number;
}

export const createMockResearchProvider = (opts: MockResearchOptions = {}) => {
  const id = opts.id ?? 'mock-research';
  const creators = (opts.creators ?? Array.from({ length: 60 }, (_, i) => makeCreator(i + 1))).map((c) => ({ ...c, source: id }));
  let failures = opts.failTimes ?? 0;
  const calls: Array<{ tenantId: string; query: ResearchQuery }> = [];
  const provider: ResearchProvider & { calls: typeof calls } = {
    id,
    kind: 'research',
    displayName: 'Nguồn giả lập',
    calls,
    async search(ctx: PluginContext, query: ResearchQuery) {
      calls.push({ tenantId: ctx.tenantId, query });
      if (failures > 0) {
        failures--;
        throw new TransientPluginError('Nguồn giả lập tạm lỗi.', id);
      }
      const exclude = new Set(query.excludeExternalIds);
      const cat = query.category?.toLowerCase();
      const result = creators
        .filter((c) => !exclude.has(c.externalId))
        .filter((c) => !cat || c.categories.some((x) => x.toLowerCase().includes(cat)))
        .filter((c) => query.followersMin == null || (c.metrics.followers ?? 0) >= query.followersMin)
        .filter((c) => query.gmvMin == null || (c.metrics.gmv ?? 0) >= query.gmvMin)
        .slice(0, query.limit);
      return { creators: result, unsupportedFilters: ['ageRange'] };
    }
  };
  return provider;
};

export interface MockChannelOptions {
  id?: string;
  addressKind?: ChannelAdapter['addressKind'];
  session?: SessionStatus['state'];
  /** Gửi tin thứ n (1-based) thì ném lỗi tương ứng. */
  failAt?: Record<number, 'session' | 'recipient' | 'transient'>;
  /** Phản hồi giả: threadKey → nội dung. */
  replies?: Record<string, string>;
  /** Địa chỉ không dùng kênh này (ném RecipientUnavailableError). */
  unavailable?: string[];
}

export const createMockChannelAdapter = (opts: MockChannelOptions = {}) => {
  const id = opts.id ?? 'mock-chat';
  const sent: Array<{ tenantId: string; accountId: string; message: OutboundMessage; result: SentMessage }> = [];
  // Phiên theo từng tenant (giống thực tế: mỗi tenant đăng nhập tài khoản riêng).
  const sessions = new Map<string, SessionStatus['state']>();
  const sessionOf = (tenantId: string) => sessions.get(tenantId) ?? opts.session ?? 'ok';
  const unavailable = new Set(opts.unavailable ?? []);
  const replies = { ...(opts.replies ?? {}) };
  let n = 0;
  const adapter: ChannelAdapter & {
    sent: typeof sent;
    setSession(state: SessionStatus['state'], tenantId?: string): void;
    addReply(threadKey: string, text: string): void;
  } = {
    id,
    kind: 'channel',
    displayName: `Kênh giả lập ${id}`,
    addressKind: opts.addressKind ?? 'phone',
    sent,
    setSession: (s, tenantId) => {
      if (tenantId) sessions.set(tenantId, s);
      else {
        sessions.clear();
        opts.session = s;
      }
    },
    addReply: (threadKey, text) => {
      replies[threadKey] = text;
    },
    async checkSession(ctx: PluginContext, _account: ChannelAccount) {
      return { state: sessionOf(ctx.tenantId) };
    },
    async send(ctx: PluginContext, account: ChannelAccount, message: OutboundMessage) {
      if (sessionOf(ctx.tenantId) !== 'ok') throw new SessionExpiredError('Phiên giả lập đã hết hạn.', id);
      if (unavailable.has(message.recipient.address)) throw new RecipientUnavailableError('Người nhận không dùng kênh này.', id);
      n++;
      const fail = opts.failAt?.[n];
      if (fail === 'session') {
        sessions.set(ctx.tenantId, 'expired');
        throw new SessionExpiredError('Phiên giả lập bị đăng xuất.', id);
      }
      if (fail === 'recipient') throw new RecipientUnavailableError('Người nhận không dùng kênh này.', id);
      if (fail === 'transient') throw new TransientPluginError('Mạng chập chờn.', id);
      const result: SentMessage = {
        externalId: `msg-${n}`,
        threadKey: `${id}:${ctx.tenantId}:${message.recipient.address}`,
        sentAt: ctx.now().toISOString()
      };
      sent.push({ tenantId: ctx.tenantId, accountId: account.accountId, message, result });
      return result;
    },
    async readReplies(ctx: PluginContext, account: ChannelAccount, conversations: ConversationRef[]) {
      const out: Reply[] = [];
      for (const c of conversations) {
        const text = replies[c.threadKey];
        if (!text) continue;
        out.push({
          channel: id,
          accountId: account.accountId,
          threadKey: c.threadKey,
          externalId: crypto.createHash('sha1').update(`${c.threadKey}:${text}`).digest('hex'),
          text,
          receivedAt: ctx.now().toISOString()
        });
      }
      return out;
    }
  };
  return adapter;
};

export const createMockLlmProvider = (respond: (req: LlmRequest) => string = (req) => (req.json ? '[]' : 'ok')) => {
  const calls: Array<{ tenantId: string; request: LlmRequest }> = [];
  const provider: LlmProvider & { calls: typeof calls } = {
    id: 'mock-llm',
    kind: 'llm',
    displayName: 'LLM giả lập',
    calls,
    async generate(ctx: PluginContext, request: LlmRequest) {
      calls.push({ tenantId: ctx.tenantId, request });
      return respond(request);
    }
  };
  return provider;
};
