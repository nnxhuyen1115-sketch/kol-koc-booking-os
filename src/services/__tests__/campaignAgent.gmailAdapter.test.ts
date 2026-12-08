import assert from 'node:assert/strict';
import test from 'node:test';
import { createGmailAdapter } from '../../../server/adapters/gmailAdapter';

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

const fakeFetch = (routes: Record<string, (init: any) => { status?: number; body: any }>) => {
  const calls: Array<{ url: string; init: any }> = [];
  const fn = async (url: string, init: any = {}) => {
    calls.push({ url, init });
    const key = Object.keys(routes).find((k) => url.includes(k));
    const r = key ? routes[key](init) : { status: 404, body: {} };
    return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, json: async () => r.body };
  };
  return Object.assign(fn, { calls });
};

const token = () => ({ refresh_token: 'rt', email: 'me@x.com' });

test('Gmail: gửi email UTF-8, tiêu đề mã hóa RFC 2047, trả về threadId', async () => {
  const f = fakeFetch({
    'oauth2.googleapis.com/token': () => ({ body: { access_token: 'at', expires_in: 3600 } }),
    'messages/send': () => ({ body: { id: 'm1', threadId: 't1' } })
  });
  const g = createGmailAdapter({ readToken: token, clientId: 'id', clientSecret: 's', fetch: f });
  assert.deepEqual(await g.checkSession(), { ok: true });
  const res = await g.sendMessage({ candidateId: 'c', displayName: 'An', address: 'an@x.com' }, { subject: '[Hợp tác] Sale 12.12', body: 'Chào An' });
  assert.deepEqual(res, { externalId: 'm1', threadId: 't1' });
  const raw = Buffer.from(JSON.parse(f.calls.at(-1)!.init.body).raw, 'base64url').toString('utf8');
  assert.match(raw, /^To: an@x\.com/);
  assert.match(raw, /Subject: =\?UTF-8\?B\?/);
  assert.match(raw, /Chào An$/);
});

test('Gmail: thiếu token hoặc bị thu hồi quyền → phiên hết hạn, không gửi', async () => {
  const none = createGmailAdapter({ readToken: () => null, clientId: 'id', clientSecret: 's', fetch: fakeFetch({}) });
  const s = await none.checkSession();
  assert.equal(s.ok, false);
  const revoked = createGmailAdapter({ readToken: token, clientId: 'id', clientSecret: 's', fetch: fakeFetch({ 'oauth2.googleapis.com/token': () => ({ status: 400, body: { error: 'invalid_grant' } }) }) });
  await assert.rejects(revoked.sendMessage({ candidateId: 'c', displayName: 'An', address: 'an@x.com' }, { body: 'x' }), (e: any) => e.name === 'SessionExpiredError' && /invalid_grant/.test(e.message));
});

test('Gmail: đọc phản hồi trong thread, bỏ thư đã gửi và phần trích dẫn', async () => {
  const f = fakeFetch({
    'oauth2.googleapis.com/token': () => ({ body: { access_token: 'at', expires_in: 3600 } }),
    'threads/t1': () => ({
      body: {
        messages: [
          { id: 'm1', labelIds: ['SENT'], internalDate: '1765184400000', payload: { mimeType: 'text/plain', body: { data: b64('lời mời') } } },
          { id: 'm2', labelIds: ['INBOX'], internalDate: '1765188000000', payload: { mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/plain', body: { data: b64('Giá em 3tr ạ\n\nOn Mon wrote:\n> lời mời') } }] } }
        ]
      }
    })
  });
  const g = createGmailAdapter({ readToken: token, clientId: 'id', clientSecret: 's', fetch: f });
  const replies = await g.readReplies('2025-12-08T00:00:00.000Z', [{ address: 'an@x.com', threadId: 't1' }]);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].text, 'Giá em 3tr ạ');
  assert.equal(replies[0].address, 'an@x.com');
});
