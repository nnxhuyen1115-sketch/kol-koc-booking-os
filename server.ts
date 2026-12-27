import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { registerCampaignAgentRoutes } from './server/campaignAgentRoutes';
import { createOnboardingStore } from './src/framework/storage/onboardingStore';
import { legacyDenial } from './server/framework/legacyGuard';
import { createFrameworkAuth } from './server/framework/auth';
import { registerFrameworkRoutes, requireUser, type FrameworkRequest } from './server/framework/routes';
import { createPlatformStore } from './src/framework/storage/tenantStore';
import { createFrameworkRuntime } from './server/framework/bootstrap';
import { createWorker, scheduleAutoTicks } from './src/framework/app/worker';
import { runDigests } from './server/framework/digest';
import { openFrameworkDb } from './src/framework/storage/db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Prefer private local credentials over the fallback .env file.
dotenv.config({ path: '.env.local', override: true });
dotenv.config({ path: '.env' });

const gmailTokenFile = path.join(__dirname, '.data', 'gmail-oauth.json');
const gmailOutreachFile = path.join(__dirname, '.data', 'gmail-outreach.json');
const bookingRoomFile = path.join(__dirname, '.data', 'booking-room.json');
const gmailOAuthStates = new Set<string>();
const readGmailToken = () => {
  try { return JSON.parse(fs.readFileSync(gmailTokenFile, 'utf8')); } catch { return null; }
};
const writeGmailToken = (value: unknown) => {
  fs.mkdirSync(path.dirname(gmailTokenFile), { recursive: true });
  fs.writeFileSync(gmailTokenFile, JSON.stringify(value), { mode: 0o600 });
};
type GmailOutreach = { id: string; creatorId?: string; bookingId?: string; to: string; subject: string; body?: string; gmailMessageId?: string; gmailThreadId?: string; direction: 'outbound' | 'inbound'; sentAt: string; receivedAt?: string };
const readGmailOutreach = (): GmailOutreach[] => { try { return JSON.parse(fs.readFileSync(gmailOutreachFile, 'utf8')); } catch { return []; } };
const writeGmailOutreach = (value: GmailOutreach[]) => { fs.mkdirSync(path.dirname(gmailOutreachFile), { recursive: true }); fs.writeFileSync(gmailOutreachFile, JSON.stringify(value, null, 2), { mode: 0o600 }); };
type RoomStore = { messages: Array<{ id: string; roomId: string; senderUserId: string; senderName: string; message: string; createdAt: string }>; tasks: Array<Record<string, unknown>> };
const readRoomStore = (): RoomStore => { try { return JSON.parse(fs.readFileSync(bookingRoomFile, 'utf8')); } catch { return { messages: [], tasks: [] }; } };
const writeRoomStore = (value: RoomStore) => { fs.mkdirSync(path.dirname(bookingRoomFile), { recursive: true }); fs.writeFileSync(bookingRoomFile, JSON.stringify(value), { mode: 0o600 }); };

function isSafeExternalUrl(value: unknown): URL | null {
  try {
    const url = new URL(String(value || '').trim());
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host === '::1' || host === '127.0.0.1' || host.startsWith('10.') || host.startsWith('192.168.') || host.startsWith('172.')) return null;
    return url;
  } catch { return null; }
}

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField);
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField);
      currentField = '';
      if (currentRow.length > 0 && currentRow.some((f) => f.trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += char;
    }
  }
  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.trim() !== '')) {
      rows.push(currentRow);
    }
  }
  return rows;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  // Đồng bộ dữ liệu cả công ty (vd 10.000 booking) cần body lớn hơn mặc định 100KB.
  app.use(express.json({ limit: '25mb' }));

  // Framework đa tenant: SQLite trong .data/ (gitignore), đăng nhập Google, phân quyền kiểm tra ở server.
  const frameworkDbPath = process.env.FRAMEWORK_DB_PATH || path.join(__dirname, '.data', 'agent.db');
  fs.mkdirSync(path.dirname(frameworkDbPath), { recursive: true, mode: 0o700 });
  const frameworkDb = openFrameworkDb(frameworkDbPath);
  const frameworkAuth = createFrameworkAuth(frameworkDb, {
    clientId: process.env.GOOGLE_CLIENT_ID?.trim(),
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim(),
    redirectUri: process.env.GOOGLE_REDIRECT_URI?.trim()
  });
  const frameworkRuntime = createFrameworkRuntime(frameworkDb);
  // Các API cũ (/api/* ngoài /api/fw) dùng chung khóa Gmail/Kalodata/Gemini của server, không tách theo công ty.
  // Khi public lên mạng phải đăng nhập mới gọi được, quyền cụ thể xem legacyGuard.ts; callback đăng nhập Google phải mở.
  const legacyPlatform = createPlatformStore(frameworkDb);
  const legacyAdmins = createOnboardingStore(frameworkDb);
  const requireLegacyAccess = requireUser(frameworkAuth);
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/fw/') || req.path === '/auth/google/callback') return next();
    requireLegacyAccess(req, res, () => {
      const uid = (req as FrameworkRequest).fwUser!.userId;
      const denied = legacyDenial(req.path, { isAdmin: legacyAdmins.isAdmin(uid), tenantIds: legacyPlatform.tenantsOfUser(uid).map((t) => t.tenantId) });
      if (denied) return res.status(403).json({ message: denied });
      next();
    });
  });
  registerCampaignAgentRoutes(app, process.env.CAMPAIGN_AGENT_DATA_DIR || path.join(__dirname, '.data'));
  const { handleLoginCallback, handleChannelOAuthCallback, isChannelOAuthState } = registerFrameworkRoutes(app, frameworkRuntime, frameworkAuth, { secureCookies: process.env.NODE_ENV === 'production' });
  // Worker chạy job của mọi tenant (mỗi job chỉ làm việc trong tenant của nó). Tắt bằng FRAMEWORK_WORKER=0.
  if (process.env.FRAMEWORK_WORKER !== '0') {
    const worker = createWorker(frameworkRuntime.app, { log: (line) => console.log(`[framework-worker] ${line}`) });
    let busy = false;
    setInterval(() => {
      if (busy) return;
      busy = true;
      worker.drain(20).catch((e) => console.error('[framework-worker]', e instanceof Error ? e.message : e)).finally(() => (busy = false));
    }, 3000).unref();
    const autoMin = Number(process.env.FRAMEWORK_AUTO_TICK_MIN) || 15;
    setInterval(() => {
      try {
        scheduleAutoTicks(frameworkDb);
      } catch (e) {
        console.error('[framework-worker] auto tick', e instanceof Error ? e.message : e);
      }
    }, autoMin * 60_000).unref();
    // Nhắc việc qua email cho người đã bật (kiểm tra mỗi 10 phút, mỗi người tối đa 1 thư/ngày và 1 thư/tuần).
    setInterval(() => {
      runDigests(frameworkRuntime.app, new Date(), (l) => console.warn('[framework-digest]', l)).catch((e) => console.error('[framework-digest]', e instanceof Error ? e.message : e));
    }, 10 * 60_000).unref();
  }

  // Gmail OAuth: credentials remain server-side. The callback only reports
  // connection status; access tokens are never sent to the browser.
  app.get('/api/auth/google', (_req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
    if (!clientId || !redirectUri) return res.status(503).send('Chưa cấu hình Google OAuth trên server.');
    const state = crypto.randomUUID();
    gmailOAuthStates.add(state);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      state,
      scope: 'openid email profile https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly'
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  app.get('/api/integrations/gmail/debug', (_req, res) => {
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || '';
    res.json({
      googleClientIdConfigured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim()),
      googleClientSecretConfigured: Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim()),
      redirectUri,
      backendPort: PORT,
      oauthRouteMounted: true
    });
  });

  app.get('/api/auth/google/start', (_req, res) => res.redirect('/api/auth/google'));

  app.get('/api/auth/google/callback', async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    // Cùng redirect URI với đăng nhập framework: state đăng nhập thì chuyển sang luồng đăng nhập.
    if (frameworkAuth.isLoginState(state)) return handleLoginCallback(req, res);
    if (isChannelOAuthState(state)) return handleChannelOAuthCallback(req, res);
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
    if (!code || !state || !gmailOAuthStates.has(state)) {
      // State không còn (server vừa khởi động lại, hoặc link đăng nhập đã dùng/hết hạn): quay về để đăng nhập lại.
      console.warn('[google-callback] state không hợp lệ hoặc đã hết hạn — chuyển người dùng về đăng nhập lại.');
      return res.redirect('/?view=campaign-agent&login=expired');
    }
    if (!clientId || !clientSecret || !redirectUri) {
      return res.status(400).send('Google OAuth chưa cấu hình: thiếu GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET hoặc GOOGLE_REDIRECT_URI trên server.');
    }
    gmailOAuthStates.delete(state);
    try {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' })
      });
      const tokenPayload = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };
      if (!tokenResponse.ok) {
        const safeError = tokenPayload.error || `http_${tokenResponse.status}`;
        const safeDescription = tokenPayload.error_description || 'Google từ chối yêu cầu token.';
        console.warn('[Google OAuth] token exchange failed', { status: tokenResponse.status, error: safeError });
        return res.status(502).send(`Google không cấp được token OAuth: ${safeError}. ${safeDescription}`);
      }
      const tokens = tokenPayload;
      if (!tokens.refresh_token) return res.status(502).send('Google không trả về refresh token. Hãy cấp lại quyền với prompt consent.');
      const profileResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', { headers: { Authorization: `Bearer ${tokens.access_token}` } });
      if (!profileResponse.ok) return res.status(502).send('Không thể đọc tài khoản Gmail vừa kết nối.');
      const profile = await profileResponse.json() as { emailAddress?: string };
      writeGmailToken({ refresh_token: tokens.refresh_token, email: profile.emailAddress || '', connectedAt: new Date().toISOString() });
      res.redirect('/settings?gmail=connected');
    } catch {
      res.status(502).send('Không thể kết nối Google OAuth.');
    }
  });

  app.get('/api/integrations/gmail/status', (_req, res) => {
    const token = readGmailToken();
    res.json({ connected: Boolean(token?.refresh_token), email: token?.email || null, connectedAt: token?.connectedAt || null, reason: token?.refresh_token ? null : (fs.existsSync(gmailTokenFile) ? 'token_unreadable_or_missing_refresh_token' : 'credential_file_missing') });
  });

  app.post(['/api/integrations/gmail/send', '/api/integrations/gmail/send-test'], async (req, res) => {
    const token = readGmailToken();
    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body : '';
    if (!token?.refresh_token) return res.status(401).json({ message: 'Gmail chưa kết nối hoặc không đọc được refresh token.' });
    if (!to || !subject || !body) return res.status(400).json({ message: 'Vui lòng nhập người nhận, tiêu đề và nội dung.' });
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return res.status(503).json({ message: 'Google OAuth chưa cấu hình đầy đủ trên server.' });
    try {
      const refreshResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: token.refresh_token, grant_type: 'refresh_token' }) });
      const refreshed = await refreshResponse.json() as { access_token?: string };
      if (!refreshResponse.ok || !refreshed.access_token) return res.status(502).json({ message: 'Không thể làm mới quyền Gmail.' });
      const raw = [`To: ${to}`, `Subject: ${subject}`, 'Content-Type: text/plain; charset="UTF-8"', '', body].join('\r\n');
      const encoded = Buffer.from(raw).toString('base64url');
      const sendResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { Authorization: `Bearer ${refreshed.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: encoded }) });
      if (!sendResponse.ok) return res.status(502).json({ message: 'Gmail không gửi được email.' });
      const sent = await sendResponse.json() as { id?: string; threadId?: string };
      const outreach = readGmailOutreach();
      outreach.push({ id: crypto.randomUUID(), creatorId: typeof req.body?.creatorId === 'string' ? req.body.creatorId : undefined, bookingId: typeof req.body?.bookingId === 'string' ? req.body.bookingId : undefined, to, subject, body, gmailMessageId: sent.id, gmailThreadId: sent.threadId, direction: 'outbound', sentAt: new Date().toISOString() });
      writeGmailOutreach(outreach);
      res.json({ sent: true, messageId: sent.id, threadId: sent.threadId });
    } catch { res.status(502).json({ message: 'Không thể kết nối Gmail API.' }); }
  });

  app.get('/api/integrations/gmail/outreach', (_req, res) => {
    res.json(readGmailOutreach().map(({ body, ...item }) => item));
  });

  app.post('/api/integrations/gmail/sync-replies', async (_req, res) => {
    const token = readGmailToken();
    if (!token?.refresh_token) return res.status(401).json({ message: 'Gmail chưa kết nối.' });
    const tracked = readGmailOutreach();
    if (!tracked.length) return res.json({ synced: 0, replies: [], syncedAt: new Date().toISOString() });
    try {
      const clientId = process.env.GOOGLE_CLIENT_ID?.trim(); const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
      const refreshResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId || '', client_secret: clientSecret || '', refresh_token: token.refresh_token, grant_type: 'refresh_token' }) });
      const refreshed = await refreshResponse.json() as { access_token?: string };
      if (!refreshResponse.ok || !refreshed.access_token) return res.status(502).json({ message: 'Không thể làm mới quyền Gmail.' });
      const inbound: GmailOutreach[] = [];
      for (const item of tracked.filter((x) => x.gmailThreadId)) {
        const threadResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(item.gmailThreadId!)}`, { headers: { Authorization: `Bearer ${refreshed.access_token}` } });
        if (!threadResponse.ok) continue;
        const thread = await threadResponse.json() as { messages?: Array<{ id?: string; threadId?: string; internalDate?: string; labelIds?: string[]; payload?: { headers?: Array<{ name?: string; value?: string }>; body?: { data?: string }; parts?: Array<{ body?: { data?: string } }> } }> };
        for (const message of thread.messages || []) {
          if (!message.id || message.id === item.gmailMessageId || !(message.labelIds || []).includes('INBOX') || readGmailOutreach().some((x) => x.gmailMessageId === message.id)) continue;
          const headers = Object.fromEntries((message.payload?.headers || []).map((h) => [String(h.name || '').toLowerCase(), h.value || '']));
          const data = message.payload?.body?.data || message.payload?.parts?.find((p) => p.body?.data)?.body?.data || '';
          inbound.push({ id: crypto.randomUUID(), creatorId: item.creatorId, bookingId: item.bookingId, to: headers.to || '', subject: headers.subject || item.subject, gmailMessageId: message.id, gmailThreadId: message.threadId || item.gmailThreadId, direction: 'inbound', receivedAt: new Date(Number(message.internalDate || Date.now())).toISOString(), sentAt: new Date(Number(message.internalDate || Date.now())).toISOString(), body: data ? Buffer.from(data, 'base64url').toString('utf8') : '' });
        }
      }
      writeGmailOutreach([...tracked, ...inbound]);
      res.json({ synced: inbound.length, replies: inbound.map(({ body, ...reply }) => reply), syncedAt: new Date().toISOString() });
    } catch { res.status(502).json({ message: 'Không thể đồng bộ phản hồi Gmail.' }); }
  });

  app.post('/api/integrations/gmail/disconnect', (_req, res) => {
    try { fs.rmSync(gmailTokenFile, { force: true }); } catch { /* already disconnected */ }
    res.json({ connected: false });
  });

  app.get('/api/booking-rooms/:roomId', (req, res) => {
    const store = readRoomStore();
    res.json({ roomId: req.params.roomId, messages: store.messages.filter((item) => item.roomId === req.params.roomId), tasks: store.tasks.filter((item) => item.roomId === req.params.roomId) });
  });
  app.post('/api/booking-rooms/:roomId/messages', (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) return res.status(400).json({ message: 'Tin nhắn không được để trống.' });
    const store = readRoomStore();
    const item = { id: crypto.randomUUID(), roomId: req.params.roomId, senderUserId: (req as unknown as FrameworkRequest).fwUser!.userId, senderName: (req as unknown as FrameworkRequest).fwUser!.name || (req as unknown as FrameworkRequest).fwUser!.email, message, attachment: req.body?.attachment || null, createdAt: new Date().toISOString() };
    store.messages.push(item); writeRoomStore(store); res.status(201).json(item);
  });
  app.post('/api/booking-rooms/:roomId/tasks', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) return res.status(400).json({ message: 'Tên công việc không được để trống.' });
    const store = readRoomStore();
    const task = { id: crypto.randomUUID(), roomId: req.params.roomId, title, assigneeId: req.body?.assigneeId || null, deadline: req.body?.deadline || null, status: 'Chưa làm', createdAt: new Date().toISOString() };
    store.tasks.push(task); writeRoomStore(store); res.status(201).json(task);
  });

  app.post('/api/products/analyze-source', async (req, res) => {
    const productUrl = req.body?.productUrl ? isSafeExternalUrl(req.body.productUrl) : null;
    const briefUrl = req.body?.briefUrl ? isSafeExternalUrl(req.body.briefUrl) : null;
    if (req.body?.productUrl && !productUrl || req.body?.briefUrl && !briefUrl) {
      return res.status(400).json({ status: 'error', message: 'URL không hợp lệ hoặc không được phép truy cập.' });
    }
    if (!productUrl && !briefUrl) return res.status(400).json({ status: 'error', message: 'Vui lòng nhập ít nhất một URL.' });
    const source = briefUrl
      ? (briefUrl.hostname.includes('drive.google') ? 'Google Drive' : briefUrl.hostname.includes('docs.google') ? 'Google Docs' : 'Brief')
      : productUrl!.hostname.includes('shopee') ? 'Shopee' : productUrl!.hostname.includes('tiktok') ? 'TikTok Shop' : 'Website';
    return res.json({ status: 'partial', source, productUrl: productUrl?.toString(), briefUrl: briefUrl?.toString(), message: 'Đã nhận diện nguồn. Chưa thể đọc tự động nội dung từ URL này; bạn vẫn có thể nhập thông tin thủ công.' });
  });

  // Keep the Gemini key on the server. The browser receives only the response.
  app.post('/api/booking-copilot', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const context = typeof req.body?.context === 'string' ? req.body.context.trim() : '';
    if (!query) return res.status(400).json({ message: 'Câu hỏi không được để trống.' });
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ message: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
    }

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Bạn là Booking Copilot cho đội vận hành KOC/KOL. Trả lời bằng tiếng Việt, ngắn gọn, chính xác. Dịch mọi trạng thái sang tiếng Việt dễ hiểu (ví dụ contacted = đã liên hệ, replied = đã phản hồi, ready_to_contact = sẵn sàng liên hệ, shipping_updated = đã cập nhật vận đơn, posted = đã đăng bài, completed = hoàn thành), không viết trạng thái tiếng Anh dạng mã. Trình bày theo đúng khuôn: dòng đầu là 1 câu tóm tắt kết quả (có số liệu); sau đó mỗi ý một dòng bắt đầu bằng \"- \", dạng \"Tên creator — việc cần làm hoặc tình trạng\" (tối đa 8 dòng); dòng cuối (nếu cần) bắt đầu bằng \"Gợi ý:\" nêu 1 bước nên làm tiếp. Không viết đoạn văn dài. Không dùng Markdown, không dùng dấu **, không bịa dữ liệu.\n\nNgữ cảnh hiện tại:\n${context || 'Không có ngữ cảnh bổ sung.'}\n\nCâu hỏi: ${query}`
      });
      const text = response.text?.trim();
      if (!text) return res.status(502).json({ message: 'Gemini chưa trả về nội dung.' });
      return res.json({ text });
    } catch (error) {
      console.error('Booking Copilot Gemini error:', error);
      return res.status(502).json({ message: 'Không thể nhận phản hồi từ Gemini lúc này.' });
    }
  });

  // Kalodata is proxied server-side so the API key never reaches the browser.
  // The provider's base URL/path are configurable because API access is
  // provisioned per account and is not safe to guess from the public website.
  app.get('/api/kalodata/creator-detail', async (req, res) => {
    const creatorId = typeof req.query.creator_id === 'string' ? req.query.creator_id.trim() : '';
    const apiKey = process.env.KALODATA_API_KEY?.trim();
    if (!creatorId) return res.status(400).json({ message: 'Thiếu Kalodata creator_id.' });
    if (!apiKey) {
      return res.status(503).json({ message: 'Chưa cấu hình KALODATA_API_KEY trên server.' });
    }
    try {
      const response = await fetch('https://www.kalodata.com/openapi/v1/tiktok/creator/detail', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'secret-key': apiKey
        },
        body: JSON.stringify({
          region: 'VN',
          language: 'vi-VN',
          currency: 'VND',
          date_range: 'last30Day',
          creator_id: creatorId,
          need_extra: false
        })
      });
      const body = await response.text();
      res.status(response.status).type('application/json').send(body);
    } catch (error) {
      console.error('Kalodata API proxy error:', error);
      res.status(502).json({ message: 'Không thể kết nối Kalodata Open API.' });
    }
  });

  const normalizeKalodataHandle = (value: string) => {
    const raw = value.trim().toLowerCase();
    const fromUrl = raw.match(/tiktok\.com\/@([^/?#]+)/)?.[1];
    return (fromUrl || raw.replace(/^@/, '').split(/[/?#]/)[0]).trim();
  };

  // Resolve a TikTok handle through the documented Kalodata rank/search API,
  // then fetch detail only after an exact normalized-handle match.
  app.post('/api/kalodata/resolve-creator', async (req, res) => {
    const inputHandle = typeof req.body?.handle === 'string' ? req.body.handle.trim() : '';
    const normalizedHandle = normalizeKalodataHandle(inputHandle);
    const apiKey = process.env.KALODATA_API_KEY?.trim();
    if (!normalizedHandle) return res.status(400).json({ message: 'Thiếu TikTok handle.' });
    if (!apiKey) return res.status(503).json({ message: 'Chưa cấu hình KALODATA_API_KEY trên server.' });

    try {
      const rankResponse = await fetch('https://www.kalodata.com/openapi/v1/tiktok/creator/rank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'secret-key': apiKey },
        body: JSON.stringify({
          region: 'VN', language: 'vi-VN', currency: 'VND', date_range: 'last30Day',
          keyword: normalizedHandle, sort_field: { field: 'creator_followers', order: 'desc' },
          page_size: 20, page_number: 1
        })
      });
      const rankPayload = await rankResponse.json();
      const candidates = Array.isArray(rankPayload?.data?.list)
        ? rankPayload.data.list
        : Array.isArray(rankPayload?.data?.items)
          ? rankPayload.data.items
          : Array.isArray(rankPayload?.data?.rank_list)
            ? rankPayload.data.rank_list
            : Array.isArray(rankPayload?.data) ? rankPayload.data : [];
      const matches = candidates.filter((candidate: any) => normalizeKalodataHandle(String(candidate.creator_handle || candidate.creator?.creator_handle || '')) === normalizedHandle);
      const safeDebug = { inputHandle, normalizedHandle, candidateCount: candidates.length, candidateHandles: candidates.map((c: any) => c.creator_handle || c.creator?.creator_handle).filter(Boolean) };
      if (!rankResponse.ok || rankPayload?.code && Number(rankPayload.code) !== 0) return res.status(rankResponse.status || 502).json({ ...safeDebug, syncStatus: 'error', message: rankPayload?.message || 'Kalodata rank API lỗi.' });
      if (matches.length !== 1) return res.json({ ...safeDebug, syncStatus: matches.length > 1 ? 'ambiguous' : 'unresolved' });

      const matched = matches[0];
      const creatorId = String(matched.creator_id || matched.creator?.creator_id || '');
      if (!creatorId) return res.json({ ...safeDebug, syncStatus: 'unresolved' });
      const detailResponse = await fetch('https://www.kalodata.com/openapi/v1/tiktok/creator/detail', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'secret-key': apiKey },
        body: JSON.stringify({ region: 'VN', language: 'vi-VN', currency: 'VND', date_range: 'last30Day', creator_id: creatorId, need_extra: false })
      });
      const detailPayload = await detailResponse.json();
      const detail = detailPayload?.data?.creator || detailPayload?.data?.creator_detail || detailPayload?.data || {};
      const detailHandle = normalizeKalodataHandle(String(detail.creator_handle || ''));
      const status = detailHandle === normalizedHandle ? 'synced' : 'mismatch';
      if (process.env.NODE_ENV !== 'production') {
        console.info('[Kalodata resolver]', { ...safeDebug, matchedCreatorId: creatorId, detailCreatorHandle: detail.creator_handle, syncStatus: status });
      }
      return res.status(detailResponse.ok ? 200 : 502).json({ ...safeDebug, matchedCreatorId: creatorId, detailCreatorHandle: detail.creator_handle, syncStatus: status, detail: status === 'synced' ? detailPayload : undefined, message: detailPayload?.message });
    } catch (error) {
      console.error('Kalodata resolver error:', error);
      return res.status(502).json({ inputHandle, normalizedHandle, syncStatus: 'error', message: 'Không thể kết nối Kalodata.' });
    }
  });

  // Comprehensive Google Sheet resolver & parser API
  app.post('/api/parse-google-sheet-info', async (req, res) => {
    try {
      const { url, overrideGid } = req.body;
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: 'invalid_url', message: 'URL không được để trống' });
      }

      // Security domain check: strictly docs.google.com
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return res.status(400).json({ error: 'invalid_url', message: 'URL không đúng định dạng' });
      }

      if (parsed.hostname !== 'docs.google.com' && !parsed.hostname.endsWith('.docs.google.com')) {
        return res.status(400).json({ error: 'invalid_domain', message: 'CHỈ cho phép liên kết docs.google.com' });
      }

      // 1. Extract spreadsheetId (Requirement 1 & 2)
      const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (!match || !match[1]) {
        return res.status(400).json({ error: 'invalid_id', message: 'Không tìm thấy Spreadsheet ID trong đường dẫn' });
      }
      const spreadsheetId = match[1];

      // 2. Extract gid from URL (hash #gid= or param ?gid=) (Requirement 2 & 3)
      let urlGid: string | null = null;
      const hashGidMatch = parsed.hash.match(/gid=(\d+)/);
      if (hashGidMatch && hashGidMatch[1]) {
        urlGid = hashGidMatch[1];
      } else if (parsed.searchParams.has('gid')) {
        urlGid = parsed.searchParams.get('gid');
      }

      const requestedGid = overrideGid || urlGid;

      // 3. Fetch spreadsheet html metadata (/htmlview) to retrieve real document title and tabs
      let spreadsheetTitle = 'FILE QUẢN LÝ BOOKING';
      const tabs: { name: string; gid: string }[] = [];

      try {
        const htmlviewUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/htmlview`;
        const htmlRes = await fetch(htmlviewUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (htmlRes.ok) {
          const htmlText = await htmlRes.text();

          // Title extraction
          const titleMatch = htmlText.match(/<title>(.*?)<\/title>/i);
          if (titleMatch && titleMatch[1]) {
            spreadsheetTitle = titleMatch[1].replace(/ - Google (Drive|Sheets)$/i, '').trim();
          }

          // Tabs extraction via items.push({name: "...", pageUrl: "...", gid: "..."})
          const tabRegex = /items\.push\(\{\s*name:\s*"([^"]+)"[^}]*gid:\s*"([^"]+)"/g;
          let m: RegExpExecArray | null;
          while ((m = tabRegex.exec(htmlText)) !== null) {
            tabs.push({ name: m[1], gid: m[2] });
          }

          // Fallback tab regex for button id="sheet-button-..."
          if (tabs.length === 0) {
            const buttonRegex = /id="sheet-button-(\d+)"[^>]*><a[^>]*>(.*?)<\/a>/g;
            while ((m = buttonRegex.exec(htmlText)) !== null) {
              tabs.push({ name: m[2].trim(), gid: m[1] });
            }
          }
        }
      } catch (metaErr) {
        console.warn('Could not fetch htmlview metadata:', metaErr);
      }

      // 4. Resolve target tab according to Requirements 3, 4, 5, 6 & 14
      let resolvedTab: { name: string; gid: string } | null = null;

      if (requestedGid) {
        // Requirement 3: gid in URL is highest priority!
        if (tabs.length > 0) {
          const found = tabs.find((t) => t.gid === requestedGid);
          if (!found) {
            // Requirement 14: If gid in URL does not exist, do NOT fallback silently!
            return res.status(404).json({
              error: 'tab_not_found',
              message: 'Không tìm thấy tab được chỉ định trong liên kết Google Sheet.',
              spreadsheetId,
              requestedGid,
              availableTabs: tabs
            });
          }
          resolvedTab = found;
        } else {
          // If htmlview returned no tabs list (e.g. single sheet or private), use requestedGid
          resolvedTab = { name: `Sheet (gid: ${requestedGid})`, gid: requestedGid };
        }
      } else {
        // URL has NO gid
        if (tabs.length === 1) {
          // Requirement 4 & 12: Only 1 tab -> auto select
          resolvedTab = tabs[0];
        } else if (tabs.length > 1) {
          // Requirement 6: Multiple tabs without gid -> user must select
          resolvedTab = null;
        } else {
          resolvedTab = { name: 'Trang tính 1', gid: '0' };
        }
      }

      // If no tab resolved yet, return tabs list for user selection (Step 2)
      if (!resolvedTab) {
        return res.json({
          success: true,
          spreadsheetId,
          spreadsheetTitle,
          urlGid: null,
          tabs,
          resolvedTab: null,
          isSingleTab: false,
          needsTabSelection: true
        });
      }

      // 5. Fetch actual CSV of the resolved sheet/tab (Requirement 7)
      const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&gid=${resolvedTab.gid}`;
      const exportUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&id=${spreadsheetId}&gid=${resolvedTab.gid}`;

      let csvResponse = await fetch(gvizUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!csvResponse.ok) {
        csvResponse = await fetch(exportUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      }

      if (!csvResponse.ok) {
        return res.status(400).json({
          error: 'cannot_access',
          message: 'Không thể truy cập Google Sheet. Vui lòng kiểm tra quyền chia sẻ công khai (Viewer/Editor).'
        });
      }

      const csvText = await csvResponse.text();

      // Check for Google login / redirect
      if (
        csvText.includes('accounts.google.com') ||
        csvText.includes('ServiceLogin') ||
        csvText.trim().startsWith('<!DOCTYPE html>')
      ) {
        return res.status(403).json({
          error: 'private_sheet',
          message: 'Google Sheet này đang ở chế độ riêng tư. Vui lòng mở quyền "Bất kỳ ai có đường liên kết đều có thể xem".'
        });
      }

      // 6. Header Detection & Data Rows (Requirement 10)
      const rows = parseCSV(csvText);
      if (rows.length === 0) {
        return res.status(400).json({
          error: 'empty_sheet',
          message: 'Sheet/Tab được chọn hiện không có dữ liệu dòng nào.'
        });
      }

      const headers = rows[0].map((h) => h.trim());
      const dataRows = rows.slice(1);

      // 7. Validation (Requirement 11)
      const lowerHeaders = headers.map((h) => h.toLowerCase());
      const bookingKeywords = [
        'pic',
        'creator',
        'sáng tạo',
        'báo giá',
        'vận đơn',
        'ghtk',
        'sản phẩm',
        'air',
        'leader',
        'gmv',
        'casting',
        'koc'
      ];
      const matchCount = bookingKeywords.filter((k) =>
        lowerHeaders.some((h) => h.includes(k))
      ).length;

      const isBookingData = matchCount >= 2;
      const validationWarning = isBookingData
        ? null
        : 'Có vẻ bạn đang chọn sai tab. Tab này không chứa các cột theo dõi Booking thông thường.';

      return res.json({
        success: true,
        spreadsheetId,
        spreadsheetTitle,
        urlGid,
        tabs: tabs.length > 0 ? tabs : [resolvedTab],
        resolvedTab,
        isSingleTab: tabs.length <= 1,
        resolvedFromUrlGid: Boolean(requestedGid),
        headers,
        rowCount: dataRows.length,
        columnCount: headers.length,
        isBookingData,
        validationWarning,
        rawCsv: csvText,
        // The booking sync consumes this payload too. Returning only a preview here
        // silently dropped records after row 150 during a pull.
        rowsSample: dataRows
      });
    } catch (err: any) {
      console.error('Error in parse-google-sheet-info:', err);
      return res.status(500).json({
        error: 'internal_error',
        message: 'Lỗi khi đọc Google Sheet. Vui lòng kiểm tra lại liên kết hoặc sử dụng tính năng Upload Excel.'
      });
    }
  });

  // Google Sheet fetching API - backward compatible
  app.post('/api/fetch-google-sheet', async (req, res) => {
    try {
      const { url, gid } = req.body;
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: 'URL không được để trống' });
      }

      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return res.status(400).json({ error: 'URL không đúng định dạng' });
      }

      if (parsed.hostname !== 'docs.google.com' && !parsed.hostname.endsWith('.docs.google.com')) {
        return res.status(400).json({ error: 'CHỈ cho phép domain docs.google.com' });
      }

      const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (!match || !match[1]) {
        return res.status(400).json({ error: 'Không tìm thấy Sheet ID trong đường dẫn' });
      }

      const sheetId = match[1];
      const targetGid =
        gid ||
        parsed.searchParams.get('gid') ||
        (parsed.hash.match(/gid=(\d+)/)?.[1] ?? '0');

      const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${targetGid}`;
      const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&id=${sheetId}&gid=${targetGid}`;

      let response = await fetch(gvizUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!response.ok) {
        response = await fetch(exportUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      }

      if (!response.ok) {
        return res.status(400).json({
          error: 'cannot_access',
          message: 'Không thể truy cập Google Sheet. Vui lòng kiểm tra quyền chia sẻ hoặc sử dụng Import Excel.'
        });
      }

      const text = await response.text();

      if (
        text.includes('accounts.google.com') ||
        text.includes('ServiceLogin') ||
        text.trim().startsWith('<!DOCTYPE html>')
      ) {
        return res.status(403).json({
          error: 'private_sheet',
          message: 'Google Sheet riêng tư sẽ được hỗ trợ sau khi kết nối tài khoản Google.'
        });
      }

      return res.json({
        success: true,
        sheetId,
        gid: targetGid,
        csv: text
      });
    } catch (err: any) {
      return res.status(500).json({
        error: 'internal_error',
        message: 'Không thể truy cập Google Sheet. Vui lòng kiểm tra quyền chia sẻ hoặc sử dụng Import Excel.'
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const host = process.env.HOST?.trim() || '127.0.0.1';
  app.listen(PORT, host, () => {
    console.log(`Booking OS server listening on http://${host}:${PORT}`);
  });
}

startServer();
