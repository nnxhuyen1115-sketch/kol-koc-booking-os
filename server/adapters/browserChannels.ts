import crypto from 'crypto';
import type { Browser, BrowserContext, Page } from 'playwright-core';
import {
  ChannelRestrictedError,
  RecipientUnavailableError,
  SessionExpiredError,
  type ChannelAdapter,
  type Conversation,
  type InboundReply,
  type OutboundMessage,
  type Recipient,
  type SessionStatus
} from '../../src/services/campaignAgent/adapters/channel';
import type { SessionVault } from './sessionVault';

/**
 * Zalo / TikTok qua trình duyệt Chrome thật (Playwright) với phiên đăng nhập của user.
 * KHÔNG dùng API. Gặp đăng xuất / captcha / yêu cầu xác minh → ném SessionExpiredError, không cố vượt.
 *
 * CẢNH BÁO: selector dưới đây viết theo giao diện web công khai và CHƯA được kiểm chứng bằng gửi tin thật.
 * Lần đầu hãy chạy thử với trialSize nhỏ, cửa sổ hiện (không headless) và quan sát; sai selector thì
 * adapter ném lỗi thường (kênh dừng sau 3 lỗi liên tiếp), không gửi bừa.
 */
type BrowserChannel = 'zalo' | 'tiktok';

interface Driver {
  loginUrl: string;
  /** Đã đăng nhập? null = đăng nhập; còn lại là vấn đề. */
  detectProblem(page: Page): Promise<SessionStatus>;
  openChat(page: Page, address: string): Promise<void>;
  send(page: Page, text: string): Promise<void>;
  lastMessages(page: Page): Promise<string[]>;
}

const CAPTCHA_TEXT = /(captcha|kéo thanh trượt|drag the slider|xác minh bạn không phải|verify you are human|mã xác thực)/i;
const RESTRICTED_TEXT = /(gửi quá nhiều|tạm thời bị hạn chế|bị hạn chế gửi|tạm khóa|too many messages|temporarily restricted|unable to send)/i;

const bodyText = (page: Page) => page.locator('body').innerText({ timeout: 5000 }).catch(() => '');

const ZALO_SELECTORS = {
  searchInput: '#contact-search-input',
  firstResult: '[id^="friend-item"], .contact-search-result .item, [data-id="div_SearchResult_Item"]',
  composer: '#richInput, div[contenteditable="true"][id*="input"]',
  bubbles: '[data-component="message-text-content"], .text-message__container, .card--text'
};

const zaloDriver: Driver = {
  loginUrl: 'https://chat.zalo.me/',
  async detectProblem(page) {
    if (/id\.zalo\.me/.test(page.url())) return { ok: false, problem: 'logged_out', message: 'Zalo đã đăng xuất. Hãy đăng nhập lại (quét QR).' };
    const text = await bodyText(page);
    if (CAPTCHA_TEXT.test(text)) return { ok: false, problem: 'captcha', message: 'Zalo yêu cầu captcha/xác minh. Hãy xử lý thủ công rồi mở lại kênh.' };
    const ready = await page.locator(ZALO_SELECTORS.searchInput).first().isVisible({ timeout: 15000 }).catch(() => false);
    return ready ? { ok: true } : { ok: false, problem: 'verification', message: 'Không nhận ra giao diện Zalo Web đã đăng nhập.' };
  },
  async openChat(page, phone) {
    const input = page.locator(ZALO_SELECTORS.searchInput).first();
    await input.click();
    await input.fill('');
    await input.type(phone, { delay: 80 });
    const result = page.locator(ZALO_SELECTORS.firstResult).first();
    if (!(await result.isVisible({ timeout: 8000 }).catch(() => false))) {
      throw new RecipientUnavailableError('zalo', `Không tìm thấy tài khoản Zalo của số ${phone}.`);
    }
    await result.click();
    if (!(await page.locator(ZALO_SELECTORS.composer).first().isVisible({ timeout: 8000 }).catch(() => false))) {
      throw new RecipientUnavailableError('zalo', `Không mở được khung chat với ${phone} (có thể chặn tin người lạ).`);
    }
  },
  async send(page, text) {
    const box = page.locator(ZALO_SELECTORS.composer).first();
    await box.click();
    for (const [i, line] of text.split('\n').entries()) {
      if (i) await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(line, { delay: 25 });
    }
    await page.keyboard.press('Enter');
  },
  async lastMessages(page) {
    return page.locator(ZALO_SELECTORS.bubbles).allInnerTexts().catch(() => []);
  }
};

const TIKTOK_SELECTORS = {
  loginButton: '[data-e2e="top-login-button"]',
  messageButton: '[data-e2e="message-button"]',
  composer: '[data-e2e="message-input-area"] div[contenteditable="true"], div[contenteditable="true"][data-e2e*="message"]',
  bubbles: '[data-e2e="chat-item"]'
};

const tiktokDriver: Driver = {
  loginUrl: 'https://www.tiktok.com/login',
  async detectProblem(page) {
    if (!/tiktok\.com/.test(page.url()) || /\/login/.test(page.url())) return { ok: false, problem: 'logged_out', message: 'TikTok chưa đăng nhập.' };
    const text = await bodyText(page);
    if (CAPTCHA_TEXT.test(text) || (await page.locator('#captcha-verify-container, [id*="captcha"]').count()) > 0) {
      return { ok: false, problem: 'captcha', message: 'TikTok yêu cầu captcha. Hãy xử lý thủ công rồi mở lại kênh.' };
    }
    if (await page.locator(TIKTOK_SELECTORS.loginButton).first().isVisible({ timeout: 3000 }).catch(() => false)) {
      return { ok: false, problem: 'logged_out', message: 'TikTok đã đăng xuất. Hãy đăng nhập lại.' };
    }
    return { ok: true };
  },
  async openChat(page, handle) {
    await page.goto(`https://www.tiktok.com/@${encodeURIComponent(handle)}`, { waitUntil: 'domcontentloaded' });
    const problem = await tiktokDriver.detectProblem(page);
    if (!problem.ok) throw new SessionExpiredError('tiktok', problem.problem, problem.message);
    const btn = page.locator(TIKTOK_SELECTORS.messageButton).first();
    if (!(await btn.isVisible({ timeout: 8000 }).catch(() => false))) {
      throw new RecipientUnavailableError('tiktok', `@${handle} không nhận tin nhắn (cần follow nhau hoặc đã tắt DM).`);
    }
    await btn.click();
    if (!(await page.locator(TIKTOK_SELECTORS.composer).first().isVisible({ timeout: 10000 }).catch(() => false))) {
      throw new RecipientUnavailableError('tiktok', `Không mở được khung chat với @${handle}.`);
    }
  },
  async send(page, text) {
    const box = page.locator(TIKTOK_SELECTORS.composer).first();
    await box.click();
    await page.keyboard.type(text.replace(/\n/g, ' '), { delay: 25 });
    await page.keyboard.press('Enter');
  },
  async lastMessages(page) {
    return page.locator(TIKTOK_SELECTORS.bubbles).allInnerTexts().catch(() => []);
  }
};

const DRIVERS: Record<BrowserChannel, Driver> = { zalo: zaloDriver, tiktok: tiktokDriver };
const HOME: Record<BrowserChannel, string> = { zalo: 'https://chat.zalo.me/', tiktok: 'https://www.tiktok.com/messages' };

export interface BrowserChannelOptions {
  vault: SessionVault;
  launch: () => Promise<Browser>;
}

/** Adapter dùng chung cho Zalo/TikTok; một context trình duyệt cho mỗi lượt chạy, lưu lại phiên khi đóng. */
export const createBrowserChannelAdapter = (channel: BrowserChannel, opts: BrowserChannelOptions) => {
  const driver = DRIVERS[channel];
  let browser: Browser | null = null;
  let context: BrowserContext | null = null;
  let page: Page | null = null;

  const ensurePage = async (): Promise<Page> => {
    if (page && !page.isClosed()) return page;
    if (!opts.vault.configured) throw new SessionExpiredError(channel, 'not_configured', 'Chưa cấu hình CAMPAIGN_AGENT_SESSION_KEY.');
    const state = opts.vault.load<any>(channel);
    if (!state) throw new SessionExpiredError(channel, 'logged_out', `Chưa có phiên ${channel}. Hãy bấm "Đăng nhập ${channel}".`);
    browser = await opts.launch();
    context = await browser.newContext({ storageState: state, locale: 'vi-VN' });
    page = await context.newPage();
    await page.goto(HOME[channel], { waitUntil: 'domcontentloaded' });
    return page;
  };

  const guard = async (p: Page) => {
    const s = await driver.detectProblem(p);
    if (!s.ok) throw new SessionExpiredError(channel, s.problem, s.message);
    if (RESTRICTED_TEXT.test(await bodyText(p))) throw new ChannelRestrictedError(channel, `${channel} báo tài khoản đang bị hạn chế gửi tin.`);
  };

  const adapter: ChannelAdapter & { close(): Promise<void> } = {
    channel,
    async checkSession() {
      try {
        const p = await ensurePage();
        return await driver.detectProblem(p);
      } catch (e: any) {
        return { ok: false, problem: e?.problem ?? 'logged_out', message: e?.message ?? String(e) };
      }
    },
    async sendMessage(to: Recipient, message: OutboundMessage) {
      const p = await ensurePage();
      await guard(p);
      await driver.openChat(p, to.address);
      await driver.send(p, message.body);
      await p.waitForTimeout(1500);
      if (RESTRICTED_TEXT.test(await bodyText(p))) throw new ChannelRestrictedError(channel, `${channel} chặn tin vừa gửi (bị hạn chế).`);
      return { externalId: null, threadId: null };
    },
    async readReplies(_since: string | null, conversations: Conversation[]): Promise<InboundReply[]> {
      const p = await ensurePage();
      await guard(p);
      const out: InboundReply[] = [];
      for (const conv of conversations) {
        try {
          await driver.openChat(p, conv.address);
        } catch (e) {
          if (e instanceof RecipientUnavailableError) continue;
          throw e;
        }
        const texts = (await driver.lastMessages(p)).map((t) => t.trim()).filter(Boolean);
        const last = texts.at(-1);
        // Tin cuối khác tin agent đã gửi → coi là KOL vừa trả lời.
        if (!last || (conv.lastOutbound && last === conv.lastOutbound.trim())) continue;
        const idx = conv.lastOutbound ? texts.lastIndexOf(conv.lastOutbound.trim()) : -1;
        const text = (idx >= 0 ? texts.slice(idx + 1) : [last]).join('\n');
        out.push({
          channel, address: conv.address, threadId: null, text, receivedAt: new Date().toISOString(),
          externalId: crypto.createHash('sha256').update(`${conv.address}:${text}`).digest('hex').slice(0, 16)
        });
      }
      return out;
    },
    async close() {
      try {
        if (context) opts.vault.save(channel, await context.storageState({ indexedDB: true }));
      } finally {
        await browser?.close().catch(() => undefined);
        browser = null; context = null; page = null;
      }
    }
  };
  return adapter;
};

/**
 * Đăng nhập: mở cửa sổ Chrome thật để user tự đăng nhập (quét QR Zalo / đăng nhập TikTok).
 * Agent không nhập mật khẩu hay mã xác minh. Khi user bấm "Đã đăng nhập xong", lưu phiên đã mã hóa.
 */
export const createLoginManager = (opts: BrowserChannelOptions) => {
  const open = new Map<BrowserChannel, { browser: Browser; context: BrowserContext; page: Page }>();
  return {
    async start(channel: BrowserChannel) {
      if (!opts.vault.configured) throw new Error('Chưa cấu hình CAMPAIGN_AGENT_SESSION_KEY, không thể lưu phiên.');
      await open.get(channel)?.browser.close().catch(() => undefined);
      const browser = await opts.launch();
      const context = await browser.newContext({ locale: 'vi-VN' });
      const page = await context.newPage();
      await page.goto(DRIVERS[channel].loginUrl, { waitUntil: 'domcontentloaded' });
      open.set(channel, { browser, context, page });
    },
    async finish(channel: BrowserChannel): Promise<SessionStatus> {
      const s = open.get(channel);
      if (!s) throw new Error('Chưa mở cửa sổ đăng nhập.');
      if (channel === 'tiktok') await s.page.goto(HOME.tiktok, { waitUntil: 'domcontentloaded' });
      const status = await DRIVERS[channel].detectProblem(s.page);
      if (!status.ok) return status;
      opts.vault.save(channel, await s.context.storageState({ indexedDB: true }));
      await s.browser.close().catch(() => undefined);
      open.delete(channel);
      return status;
    },
    async cancel(channel: BrowserChannel) {
      await open.get(channel)?.browser.close().catch(() => undefined);
      open.delete(channel);
    }
  };
};
