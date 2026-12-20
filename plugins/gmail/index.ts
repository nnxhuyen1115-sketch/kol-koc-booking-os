import {
  PluginError,
  RecipientUnavailableError,
  SessionExpiredError,
  TransientPluginError,
  type ChannelAccount,
  type ChannelAdapter,
  type PluginContext,
  type SessionStatus
} from '../../src/framework/core/plugins/types';
import type { ConversationRef, OutboundMessage, Reply, SentMessage } from '../../src/framework/core/schema';

/**
 * Kênh Gmail qua OAuth, tách theo (tenant, tài khoản): refresh token của từng tài khoản Gmail được lưu
 * mã hóa bằng khóa của tenant (ctx.sessions), không dùng chung giữa các tenant.
 */
export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string | URLSearchParams }
) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

export interface GmailOptions {
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  fetch?: FetchLike;
}

interface GmailSession {
  refreshToken: string;
  email: string;
  connectedAt: string;
}

const SCOPES = 'openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly';

/** RFC 2047 để tiêu đề tiếng Việt không lỗi font. */
export const encodeHeader = (v: string) => (/^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, 'utf8').toString('base64')}?=`);

const decodeBody = (payload: any): string => {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) return Buffer.from(payload.body.data, 'base64url').toString('utf8');
  for (const p of payload.parts ?? []) {
    const t = decodeBody(p);
    if (t) return t;
  }
  return payload.body?.data ? Buffer.from(payload.body.data, 'base64url').toString('utf8') : '';
};

/** Bỏ phần trích dẫn thư cũ. */
export const stripQuoted = (text: string) =>
  text
    // Dòng mở đầu trích dẫn có thể bị Gmail ngắt xuống dòng ("…<email>\nđã viết:"), nên cho phép vắt qua vài dòng.
    .split(/\r?\n\s*(?:On [^\n]+(?:\r?\n[^\n]+){0,2}?\s*wrote:|Vào [^\n]+(?:\r?\n[^\n]+){0,2}?\s*đã viết:|-{2,} ?Original Message)/)[0]
    .split('\n')
    .filter((l) => !l.startsWith('>'))
    .join('\n')
    .trim();

export const createGmailChannel = (opts: GmailOptions = {}): ChannelAdapter => {
  const doFetch = opts.fetch ?? (fetch as unknown as FetchLike);
  // Cache access token theo tenant + tài khoản.
  const tokens = new Map<string, { token: string; exp: number }>();
  const key = (ctx: PluginContext, a: ChannelAccount) => `${ctx.tenantId}|${a.accountId}`;

  const accessToken = async (ctx: PluginContext, account: ChannelAccount): Promise<string> => {
    const k = key(ctx, account);
    const hit = tokens.get(k);
    if (hit && hit.exp > ctx.now().getTime() + 60_000) return hit.token;
    const s = ctx.sessions.load<GmailSession>(account.accountId);
    if (!s?.refreshToken) throw new SessionExpiredError('Gmail chưa được kết nối cho tài khoản này.', 'gmail');
    if (!opts.clientId || !opts.clientSecret) throw new SessionExpiredError('Server chưa cấu hình Google OAuth.', 'gmail');
    let res;
    try {
      res = await doFetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: opts.clientId, client_secret: opts.clientSecret, refresh_token: s.refreshToken, grant_type: 'refresh_token' })
      });
    } catch {
      throw new TransientPluginError('Không kết nối được Google.', 'gmail');
    }
    const body = await res.json().catch(() => ({}));
    if (res.status >= 500) throw new TransientPluginError('Google tạm thời lỗi.', 'gmail');
    if (!res.ok || !body.access_token) throw new SessionExpiredError(`Quyền Gmail hết hạn hoặc bị thu hồi (${body.error ?? res.status}); hãy kết nối lại.`, 'gmail');
    tokens.set(k, { token: body.access_token, exp: ctx.now().getTime() + (Number(body.expires_in) || 3000) * 1000 });
    return body.access_token;
  };

  const api = async (ctx: PluginContext, account: ChannelAccount, path: string, init: { method?: string; body?: string } = {}) => {
    const token = await accessToken(ctx, account);
    let res;
    try {
      res = await doFetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
        method: init.method ?? 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: init.body
      });
    } catch {
      throw new TransientPluginError('Không kết nối được Gmail API.', 'gmail');
    }
    if (res.status === 401) {
      tokens.delete(key(ctx, account));
      throw new SessionExpiredError('Gmail từ chối quyền truy cập; hãy kết nối lại.', 'gmail');
    }
    if (res.status === 429 || res.status >= 500) throw new TransientPluginError(`Gmail tạm thời lỗi (HTTP ${res.status}).`, 'gmail');
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 400 && /recipient|address|to header/i.test(JSON.stringify(body))) throw new RecipientUnavailableError('Địa chỉ email người nhận không hợp lệ.', 'gmail');
      throw new PluginError(`Gmail API lỗi HTTP ${res.status}.`, 'gmail');
    }
    return body;
  };

  return {
    id: 'gmail',
    kind: 'channel',
    displayName: 'Gmail',
    addressKind: 'email',

    async checkSession(ctx, account): Promise<SessionStatus> {
      try {
        await accessToken(ctx, account);
        return { state: 'ok' };
      } catch (e) {
        if (e instanceof TransientPluginError) return { state: 'ok', detail: 'Chưa kiểm tra được (lỗi mạng tạm thời).' };
        return { state: ctx.sessions.load(account.accountId) ? 'expired' : 'not_logged_in', detail: e instanceof Error ? e.message : undefined };
      }
    },

    async send(ctx, account, message: OutboundMessage): Promise<SentMessage> {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(message.recipient.address)) throw new RecipientUnavailableError('Email người nhận không hợp lệ.', 'gmail');
      const raw = [
        `To: ${message.recipient.address}`,
        `Subject: ${encodeHeader(message.subject ?? 'Lời mời hợp tác')}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        message.body
      ].join('\r\n');
      const sent = await api(ctx, account, 'messages/send', { method: 'POST', body: JSON.stringify({ raw: Buffer.from(raw, 'utf8').toString('base64url') }) });
      return { externalId: sent.id ?? null, threadKey: sent.threadId ?? `gmail:${message.recipient.address}`, sentAt: ctx.now().toISOString() };
    },

    async readReplies(ctx, account, conversations: ConversationRef[]): Promise<Reply[]> {
      const out: Reply[] = [];
      for (const conv of conversations) {
        if (conv.threadKey.startsWith('gmail:')) continue;
        const thread = await api(ctx, account, `threads/${encodeURIComponent(conv.threadKey)}?format=full`);
        const since = Date.parse(conv.lastOutboundAt);
        for (const m of thread.messages ?? []) {
          const labels: string[] = m.labelIds ?? [];
          const at = Number(m.internalDate ?? 0);
          if (labels.includes('SENT') || !labels.includes('INBOX') || at <= since) continue;
          out.push({ channel: 'gmail', accountId: account.accountId, threadKey: conv.threadKey, externalId: String(m.id), text: stripQuoted(decodeBody(m.payload)), receivedAt: new Date(at).toISOString() });
        }
      }
      return out;
    },

    login: {
      async start(_ctx, _account, o) {
        if (!opts.clientId || !opts.redirectUri) throw new PluginError('Server chưa cấu hình Google OAuth.', 'gmail');
        if (!o?.oauthState) throw new PluginError('Thiếu state OAuth.', 'gmail');
        const params = new URLSearchParams({ client_id: opts.clientId, redirect_uri: opts.redirectUri, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: SCOPES, state: o.oauthState, ...(o.loginHint ? { login_hint: o.loginHint } : {}) });
        return { instructions: o.loginHint ? `Mở đường dẫn, đăng nhập ${o.loginHint} (email bạn dùng vào hệ thống) và cấp quyền gửi thư.` : 'Mở đường dẫn, chọn tài khoản Gmail dùng để gửi lời mời và cấp quyền.', authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params}` };
      },
      async completeOAuth(ctx, account, params) {
        if (!opts.clientId || !opts.clientSecret || !opts.redirectUri) throw new PluginError('Server chưa cấu hình Google OAuth.', 'gmail');
        const res = await doFetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code: params.code ?? '', client_id: opts.clientId, client_secret: opts.clientSecret, redirect_uri: opts.redirectUri, grant_type: 'authorization_code' })
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || !body.refresh_token) return { state: 'not_logged_in', detail: 'Google không cấp refresh token, hãy thử kết nối lại.' };
        tokens.set(key(ctx, account), { token: body.access_token, exp: ctx.now().getTime() + (Number(body.expires_in) || 3000) * 1000 });
        const profile = await api(ctx, account, 'profile').catch(() => ({}));
        const got = String(profile.emailAddress ?? '').toLowerCase();
        const want = String(params.expectEmail ?? '').toLowerCase();
        if (want && got && got !== want) {
          tokens.delete(key(ctx, account));
          return { state: 'not_logged_in', detail: `Bạn đã chọn ${got}, nhưng hệ thống yêu cầu dùng email bạn đăng nhập: ${want}. Hãy kết nối lại và chọn đúng ${want}.` };
        }
        ctx.sessions.save(account.accountId, { refreshToken: body.refresh_token, email: String(profile.emailAddress ?? ''), connectedAt: ctx.now().toISOString() } satisfies GmailSession);
        ctx.log.info('Đã kết nối Gmail', { accountId: account.accountId });
        return { state: 'ok', detail: profile.emailAddress ? `Đã kết nối ${profile.emailAddress}` : undefined };
      },
      async finish(ctx, account) {
        return this.completeOAuth ? (ctx.sessions.load(account.accountId) ? { state: 'ok' } : { state: 'not_logged_in' }) : { state: 'not_logged_in' };
      },
      async cancel() {}
    }
  };
};
