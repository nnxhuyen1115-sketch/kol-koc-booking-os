import type { ChannelAdapter, Conversation, InboundReply, OutboundMessage, Recipient, SessionStatus } from '../../src/services/campaignAgent/adapters/channel';
import { SessionExpiredError } from '../../src/services/campaignAgent/adapters/channel';

/**
 * Gmail qua OAuth (đã có sẵn trong app: /api/auth/google). Chọn OAuth thay vì SMTP vì không phải lưu
 * mật khẩu ứng dụng, Google tự thu hồi được, và đọc được phản hồi theo thread bằng cùng một quyền.
 */
type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string | URLSearchParams }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

export interface GmailAdapterOptions {
  readToken: () => { refresh_token?: string; email?: string } | null;
  clientId?: string;
  clientSecret?: string;
  fetch: FetchLike;
}

/** RFC 2047 để tiêu đề tiếng Việt không bị lỗi font. */
const encodeHeader = (v: string) => (/^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, 'utf8').toString('base64')}?=`);

const decodeBody = (payload: any): string => {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) return Buffer.from(payload.body.data, 'base64url').toString('utf8');
  for (const p of payload.parts ?? []) {
    const t = decodeBody(p);
    if (t) return t;
  }
  return payload.body?.data ? Buffer.from(payload.body.data, 'base64url').toString('utf8') : '';
};

/** Bỏ phần trích dẫn thư cũ ("On ... wrote:", dòng bắt đầu bằng ">"). */
const stripQuoted = (text: string) =>
  text.split(/\r?\n(?:On .+wrote:|Vào .+đã viết:|-{2,} ?Original Message)/)[0].split('\n').filter((l) => !l.startsWith('>')).join('\n').trim();

export const createGmailAdapter = (opts: GmailAdapterOptions): ChannelAdapter => {
  let cached: { token: string; exp: number } | null = null;

  const accessToken = async (): Promise<string> => {
    if (cached && cached.exp > Date.now() + 60_000) return cached.token;
    const t = opts.readToken();
    if (!t?.refresh_token || !opts.clientId || !opts.clientSecret) {
      throw new SessionExpiredError('gmail', 'not_configured', 'Gmail chưa kết nối (vào Settings → Kết nối Gmail).');
    }
    const res = await opts.fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: opts.clientId, client_secret: opts.clientSecret, refresh_token: t.refresh_token, grant_type: 'refresh_token' })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) {
      // invalid_grant = user thu hồi quyền / token hết hạn → cần kết nối lại, không thử lại.
      throw new SessionExpiredError('gmail', 'logged_out', `Quyền Gmail hết hạn (${body.error ?? res.status}); hãy kết nối lại Gmail.`);
    }
    cached = { token: body.access_token, exp: Date.now() + (Number(body.expires_in) || 3000) * 1000 };
    return cached.token;
  };

  const api = async (path: string, init: { method?: string; body?: string } = {}) => {
    const token = await accessToken();
    const res = await opts.fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
      method: init.method ?? 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: init.body
    });
    if (res.status === 401) {
      cached = null;
      throw new SessionExpiredError('gmail', 'logged_out', 'Gmail từ chối quyền truy cập; hãy kết nối lại.');
    }
    if (!res.ok) throw new Error(`Gmail API lỗi HTTP ${res.status}.`);
    return res.json();
  };

  return {
    channel: 'gmail',

    async checkSession(): Promise<SessionStatus> {
      try {
        await accessToken();
        return { ok: true };
      } catch (e: any) {
        return { ok: false, problem: e?.problem ?? 'logged_out', message: e?.message ?? 'Gmail chưa sẵn sàng.' };
      }
    },

    async sendMessage(to: Recipient, message: OutboundMessage) {
      const raw = [
        `To: ${to.address}`,
        `Subject: ${encodeHeader(message.subject ?? 'Lời mời hợp tác')}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        message.body
      ].join('\r\n');
      const sent = await api('messages/send', { method: 'POST', body: JSON.stringify({ raw: Buffer.from(raw, 'utf8').toString('base64url') }) });
      return { externalId: sent.id ?? null, threadId: sent.threadId ?? null };
    },

    async readReplies(since: string | null, conversations: Conversation[]): Promise<InboundReply[]> {
      const sinceMs = since ? new Date(since).getTime() : 0;
      const out: InboundReply[] = [];
      for (const conv of conversations) {
        if (!conv.threadId) continue;
        const thread = await api(`threads/${encodeURIComponent(conv.threadId)}?format=full`);
        for (const m of thread.messages ?? []) {
          const labels: string[] = m.labelIds ?? [];
          const at = Number(m.internalDate ?? 0);
          if (labels.includes('SENT') || !labels.includes('INBOX') || at <= sinceMs) continue;
          out.push({
            channel: 'gmail', address: conv.address, threadId: conv.threadId,
            text: stripQuoted(decodeBody(m.payload)), receivedAt: new Date(at).toISOString(), externalId: m.id
          });
        }
      }
      return out;
    }
  };
};
