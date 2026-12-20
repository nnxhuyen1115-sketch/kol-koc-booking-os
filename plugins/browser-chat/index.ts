import crypto from 'node:crypto';
import type { Browser, BrowserContext, BrowserContextOptions, Page } from 'playwright-core';
import {
  ChannelRestrictedError,
  PluginError,
  RecipientUnavailableError,
  SessionExpiredError,
  type ChannelAccount,
  type ChannelAdapter,
  type PluginContext,
  type SessionStatus
} from '../../src/framework/core/plugins/types';
import type { ConversationRef, OutboundMessage, Reply, SentMessage } from '../../src/framework/core/schema';

/**
 * Zalo / TikTok qua trình duyệt Chrome thật (Playwright) bằng phiên đăng nhập của chính người dùng. KHÔNG dùng API.
 *
 * Cô lập: mỗi (tenant, tài khoản) có một trình duyệt + context riêng, nạp từ phiên đã mã hóa bằng khóa của tenant
 * (ctx.sessions). Không có profile/cookie dùng chung giữa tenant hay giữa tài khoản.
 * Gặp đăng xuất / captcha / yêu cầu xác minh → SessionExpiredError (engine dừng tài khoản đó + báo tenant). Không cố vượt.
 *
 * CẢNH BÁO: selector viết theo giao diện web công khai và CHƯA kiểm chứng bằng gửi tin thật.
 * Chạy thử với trialSize nhỏ, cửa sổ hiện (headless tắt) và quan sát trước khi chạy thật.
 */
export type BrowserChannelId = 'zalo' | 'tiktok';

interface Driver {
  loginUrl: string;
  home: string;
  addressKind: ChannelAdapter['addressKind'];
  detect(page: Page): Promise<SessionStatus>;
  openChat(page: Page, address: string): Promise<void>;
  type(page: Page, text: string): Promise<void>;
  /** Tin trong khung chat đang mở, theo thứ tự; mine = do tài khoản mình gửi (null = giao diện không cho biết). */
  lastMessages(page: Page): Promise<ChatBubble[]>;
}

export interface ChatBubble {
  text: string;
  mine: boolean | null;
}

/**
 * Chọn phản hồi của người kia: chỉ tin KHÔNG phải của mình, nằm SAU tin cuối mình gửi.
 * Không xác định được ranh giới (không có cờ "mine" và không thấy tin mình gửi) → trả rỗng, không đoán:
 * đọc nhầm lời mời của chính mình thành phản hồi sẽ phân loại sai (vd thành "đồng ý").
 */
export const pickReplies = (bubbles: ChatBubble[], lastOutboundText?: string | null): string[] => {
  const items = bubbles.map((b) => ({ ...b, text: b.text.trim() })).filter((b) => b.text);
  if (items.some((b) => b.mine !== null)) {
    let lastMine = -1;
    items.forEach((b, i) => { if (b.mine) lastMine = i; });
    return items.slice(lastMine + 1).filter((b) => b.mine === false).map((b) => b.text);
  }
  const mine = lastOutboundText?.trim();
  if (!mine) return [];
  const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
  let idx = -1;
  items.forEach((b, i) => { if (norm(b.text) === norm(mine)) idx = i; });
  return idx < 0 ? [] : items.slice(idx + 1).map((b) => b.text);
};

const CAPTCHA_TEXT = /(captcha|kéo thanh trượt|drag the slider|xác minh bạn không phải|verify you are human|mã xác thực)/i;
const RESTRICTED_TEXT = /(gửi quá nhiều|tạm thời bị hạn chế|bị hạn chế gửi|tạm khóa|too many messages|temporarily restricted|unable to send)/i;
const bodyText = (page: Page) => page.locator('body').innerText({ timeout: 5000 }).catch(() => '');

// Zalo Web (kiểm tra 08/12/2026, không gửi tin): ô tìm kiếm, kết quả tìm theo số điện thoại (#friend-item-*)
// và khung soạn tin (#richInput) KHỚP; Enter gửi tin, bong bóng .text-message__container, tin của mình trong .me —
// đã kiểm bằng một tin gửi vào My Documents (chat với chính mình).
export const ZALO_SELECTORS = {
  searchInput: '#contact-search-input, [data-id="txt_Main_Search"]',
  firstResult: '[id^="friend-item"], .contact-search-result .item, [data-id="div_SearchResult_Item"]',
  composer: '#richInput, div[contenteditable="true"][id*="input"]',
  // Khung tin (kiểm 08/12/2026 bằng tin gửi vào My Documents): .text-message__container, tin của mình nằm trong .me.
  bubbles: '.text-message__container, [data-component="message-text-content"], .card--text',
  mineAncestor: '.me'
};

// TikTok Web (kiểm 08/12/2026 bằng tin thử gửi tới tài khoản phụ của người dùng): nút "Tin nhắn" (message-button,
// hiện chậm ~10s), khung soạn tin (message-input-area > contenteditable), Enter gửi; mỗi tin là dm-new-chat-item,
// chữ trong dm-new-message-text, avatar trỏ /@<người gửi> (tin của mình: avatar khác người đang chat, xếp row-reverse).
export const TIKTOK_SELECTORS = {
  loginButton: '[data-e2e="top-login-button"]',
  messageButton: '[data-e2e="message-button"]',
  composer: '[data-e2e="message-input-area"] div[contenteditable="true"], div[contenteditable="true"][data-e2e*="message"]',
  chatItem: '[data-e2e="dm-new-chat-item"]',
  messageText: '[data-e2e="dm-new-message-text"]',
  partnerHandle: '[data-e2e="chat-uniqueid"]'
};

const zalo: Driver = {
  loginUrl: 'https://chat.zalo.me/',
  home: 'https://chat.zalo.me/',
  addressKind: 'phone',
  async detect(page) {
    if (/id\.zalo\.me/.test(page.url())) return { state: 'expired', detail: 'Zalo đã đăng xuất. Hãy đăng nhập lại (quét QR).' };
    if (CAPTCHA_TEXT.test(await bodyText(page))) return { state: 'challenge', detail: 'Zalo yêu cầu captcha/xác minh. Hãy xử lý thủ công.' };
    const ready = await page.locator(ZALO_SELECTORS.searchInput).first().isVisible({ timeout: 15000 }).catch(() => false);
    return ready ? { state: 'ok' } : { state: 'expired', detail: 'Không nhận ra giao diện Zalo Web đã đăng nhập.' };
  },
  async openChat(page, phone) {
    const digits = phone.replace(/\D/g, '');
    const input = page.locator(ZALO_SELECTORS.searchInput).first();
    await input.click();
    await input.fill('');
    await input.type(digits, { delay: 80 });
    const result = page.locator(ZALO_SELECTORS.firstResult).first();
    if (!(await result.isVisible({ timeout: 8000 }).catch(() => false))) throw new RecipientUnavailableError(`Không tìm thấy tài khoản Zalo của số ${digits}.`, 'zalo');
    await result.click();
    if (!(await page.locator(ZALO_SELECTORS.composer).first().isVisible({ timeout: 8000 }).catch(() => false))) {
      throw new RecipientUnavailableError(`Không mở được khung chat với ${digits} (có thể chặn tin người lạ).`, 'zalo');
    }
  },
  async type(page, text) {
    await page.locator(ZALO_SELECTORS.composer).first().click();
    for (const [i, line] of text.split('\n').entries()) {
      if (i) await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(line, { delay: 25 });
    }
    await page.keyboard.press('Enter');
  },
  lastMessages: (page) =>
    page
      .$$eval(
        ZALO_SELECTORS.bubbles,
        (els, mineSel) =>
          els
            // Bỏ phần tử lồng trong một bong bóng khác (tránh đọc một tin hai lần).
            .filter((e) => !e.parentElement?.closest('.text-message__container, [data-component="message-text-content"], .card--text'))
            .map((e) => ({ text: (e as HTMLElement).innerText, mine: Boolean(e.closest(mineSel)) })),
        ZALO_SELECTORS.mineAncestor
      )
      .catch(() => [] as ChatBubble[])
};

/** Địa chỉ TikTok có thể là URL hồ sơ (từ Kalodata) hoặc handle. */
export const tiktokHandle = (address: string) => address.replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '').replace(/^@/, '').split(/[/?#]/)[0];

const tiktok: Driver = {
  loginUrl: 'https://www.tiktok.com/login',
  home: 'https://www.tiktok.com/messages',
  addressKind: 'profile_url',
  async detect(page) {
    if (!/tiktok\.com/.test(page.url()) || /\/login/.test(page.url())) return { state: 'not_logged_in', detail: 'TikTok chưa đăng nhập.' };
    if (CAPTCHA_TEXT.test(await bodyText(page)) || (await page.locator('#captcha-verify-container, [id*="captcha"]').count()) > 0) {
      return { state: 'challenge', detail: 'TikTok yêu cầu captcha. Hãy xử lý thủ công.' };
    }
    if (await page.locator(TIKTOK_SELECTORS.loginButton).first().isVisible({ timeout: 3000 }).catch(() => false)) return { state: 'expired', detail: 'TikTok đã đăng xuất.' };
    return { state: 'ok' };
  },
  async openChat(page, address) {
    const handle = tiktokHandle(address);
    await page.goto(`https://www.tiktok.com/@${encodeURIComponent(handle)}`, { waitUntil: 'domcontentloaded' });
    const s = await tiktok.detect(page);
    if (s.state !== 'ok') throw new SessionExpiredError(s.detail ?? 'TikTok cần đăng nhập lại.', 'tiktok');
    const btn = page.locator(TIKTOK_SELECTORS.messageButton).first();
    if (!(await btn.isVisible({ timeout: 20000 }).catch(() => false))) throw new RecipientUnavailableError(`@${handle} không nhận tin nhắn (cần follow nhau hoặc đã tắt DM).`, 'tiktok');
    await btn.click();
    if (!(await page.locator(TIKTOK_SELECTORS.composer).first().isVisible({ timeout: 10000 }).catch(() => false))) {
      throw new RecipientUnavailableError(`Không mở được khung chat với @${handle}.`, 'tiktok');
    }
  },
  async type(page, text) {
    await page.locator(TIKTOK_SELECTORS.composer).first().click();
    await page.keyboard.type(text.replace(/\n/g, ' '), { delay: 25 });
    await page.keyboard.press('Enter');
  },
  lastMessages: (page) =>
    page
      .$$eval(
        TIKTOK_SELECTORS.chatItem,
        (items, sel) => {
          const partner = (document.querySelector(sel.partnerHandle)?.textContent ?? '').trim().replace(/^@/, '').toLowerCase();
          return items
            .map((it) => {
              const text = [...it.querySelectorAll(sel.messageText)].map((t) => (t as HTMLElement).innerText).join('\n');
              const href = it.querySelector('a[href^="/@"]')?.getAttribute('href')?.toLowerCase() ?? null;
              const h = it.querySelector('[class*="MessageHorizontalContainer"]');
              const dir = h ? getComputedStyle(h).flexDirection : null;
              // Ưu tiên avatar người gửi; không có thì dựa vào hướng xếp; không chắc thì null (pickReplies không đoán).
              const mine = href && partner ? href !== `/@${partner}` : dir === 'row-reverse' ? true : dir === 'row' ? false : null;
              return { text, mine };
            })
            .filter((m) => m.text.trim());
        },
        { messageText: TIKTOK_SELECTORS.messageText, partnerHandle: TIKTOK_SELECTORS.partnerHandle }
      )
      .catch(() => [] as ChatBubble[])
};

const DRIVERS: Record<BrowserChannelId, Driver> = { zalo, tiktok };

export interface BrowserChatOptions {
  /** Mở trình duyệt mới (Chrome thật). Mỗi (tenant, tài khoản) gọi riêng → profile tách biệt. */
  launch: () => Promise<Browser>;
  /** Đóng trình duyệt rảnh sau bao lâu (ms). */
  idleMs?: number;
}

interface Open {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  timer?: NodeJS.Timeout;
}

export const createBrowserChatChannel = (channel: BrowserChannelId, opts: BrowserChatOptions): ChannelAdapter => {
  const driver = DRIVERS[channel];
  const open = new Map<string, Open>();
  const logins = new Map<string, Open>();
  const key = (ctx: PluginContext, a: ChannelAccount) => `${ctx.tenantId}|${a.accountId}`;

  const save = async (ctx: PluginContext, a: ChannelAccount, o: Open) => ctx.sessions.save(a.accountId, await o.context.storageState({ indexedDB: true }));

  const close = async (k: string) => {
    const o = open.get(k);
    open.delete(k);
    if (o?.timer) clearTimeout(o.timer);
    await o?.browser.close().catch(() => undefined);
  };

  const touch = (k: string, ctx: PluginContext, a: ChannelAccount) => {
    const o = open.get(k);
    if (!o) return;
    if (o.timer) clearTimeout(o.timer);
    o.timer = setTimeout(() => void save(ctx, a, o).catch(() => undefined).finally(() => close(k)), opts.idleMs ?? 10 * 60_000);
    o.timer.unref?.();
  };

  const page = async (ctx: PluginContext, a: ChannelAccount): Promise<Page> => {
    const k = key(ctx, a);
    const cur = open.get(k);
    if (cur && !cur.page.isClosed()) return cur.page;
    const state = ctx.sessions.load<Exclude<BrowserContextOptions['storageState'], string | undefined>>(a.accountId);
    if (!state) throw new SessionExpiredError(`Chưa có phiên ${channel} cho tài khoản ${a.accountId}. Hãy đăng nhập.`, channel);
    const browser = await opts.launch();
    const context = await browser.newContext({ storageState: state, locale: 'vi-VN' });
    const p = await context.newPage();
    await p.goto(driver.home, { waitUntil: 'domcontentloaded' });
    open.set(k, { browser, context, page: p });
    return p;
  };

  const guard = async (p: Page) => {
    const s = await driver.detect(p);
    if (s.state === 'restricted') throw new ChannelRestrictedError(s.detail ?? `${channel} hạn chế tài khoản.`, channel);
    if (s.state !== 'ok') throw new SessionExpiredError(s.detail ?? `${channel} cần đăng nhập lại.`, channel);
    if (RESTRICTED_TEXT.test(await bodyText(p))) throw new ChannelRestrictedError(`${channel} báo tài khoản đang bị hạn chế gửi tin.`, channel);
  };

  return {
    id: channel,
    kind: 'channel',
    displayName: channel === 'zalo' ? 'Zalo (trình duyệt)' : 'TikTok (trình duyệt)',
    addressKind: driver.addressKind,

    async checkSession(ctx, a) {
      try {
        const p = await page(ctx, a);
        const s = await driver.detect(p);
        touch(key(ctx, a), ctx, a);
        return s;
      } catch (e) {
        return { state: ctx.sessions.load(a.accountId) ? 'expired' : 'not_logged_in', detail: e instanceof Error ? e.message : undefined };
      }
    },

    async send(ctx, a, message: OutboundMessage): Promise<SentMessage> {
      const p = await page(ctx, a);
      await guard(p);
      await driver.openChat(p, message.recipient.address);
      try {
        await driver.type(p, message.body);
      } catch (e) {
        // Đã gõ dở/không rõ đã gửi: không phân loại → engine giữ attempt "queued", không gửi lại.
        throw e instanceof PluginError ? e : new Error(`Lỗi khi gõ tin ${channel}: ${e instanceof Error ? e.message : e}`);
      }
      await p.waitForTimeout(1500);
      if (RESTRICTED_TEXT.test(await bodyText(p))) throw new ChannelRestrictedError(`${channel} chặn tin vừa gửi (bị hạn chế).`, channel);
      await save(ctx, a, open.get(key(ctx, a))!).catch(() => undefined);
      touch(key(ctx, a), ctx, a);
      return { externalId: null, threadKey: `${channel}:${message.recipient.address}`, sentAt: ctx.now().toISOString() };
    },

    async readReplies(ctx, a, conversations: ConversationRef[]): Promise<Reply[]> {
      const p = await page(ctx, a);
      await guard(p);
      const out: Reply[] = [];
      for (const conv of conversations) {
        try {
          await driver.openChat(p, conv.recipient.address);
        } catch (e) {
          if (e instanceof RecipientUnavailableError) continue;
          throw e;
        }
        const replies = pickReplies(await driver.lastMessages(p), conv.lastOutboundText);
        if (!replies.length) continue;
        const text = replies.join('\n');
        out.push({
          channel,
          accountId: a.accountId,
          threadKey: conv.threadKey,
          externalId: crypto.createHash('sha256').update(`${conv.threadKey}:${text}`).digest('hex').slice(0, 24),
          text,
          receivedAt: ctx.now().toISOString()
        });
      }
      touch(key(ctx, a), ctx, a);
      return out;
    },

    login: {
      /** Mở Chrome thật để người dùng TỰ đăng nhập (quét QR Zalo / đăng nhập TikTok). */
      async start(ctx, a) {
        const k = key(ctx, a);
        await logins.get(k)?.browser.close().catch(() => undefined);
        await close(k);
        const browser = await opts.launch();
        const context = await browser.newContext({ locale: 'vi-VN' });
        const p = await context.newPage();
        await p.goto(driver.loginUrl, { waitUntil: 'domcontentloaded' });
        logins.set(k, { browser, context, page: p });
        return { instructions: channel === 'zalo' ? 'Quét mã QR trong cửa sổ Chrome vừa mở, rồi bấm "Đã đăng nhập xong".' : 'Trong cửa sổ Chrome vừa mở, chọn "Sử dụng mã QR" rồi quét bằng app TikTok trên điện thoại (cách này không cần nhận mã SMS/email), sau đó bấm "Đã đăng nhập xong".' };
      },
      async finish(ctx, a) {
        const k = key(ctx, a);
        const o = logins.get(k);
        if (!o) return { state: 'not_logged_in', detail: 'Chưa mở cửa sổ đăng nhập.' };
        if (channel === 'tiktok') await o.page.goto(driver.home, { waitUntil: 'domcontentloaded' });
        const s = await driver.detect(o.page);
        if (s.state !== 'ok') return s;
        await save(ctx, a, o);
        await o.browser.close().catch(() => undefined);
        logins.delete(k);
        return s;
      },
      async cancel(ctx, a) {
        const k = key(ctx, a);
        await logins.get(k)?.browser.close().catch(() => undefined);
        logins.delete(k);
      }
    },

    async release(ctx, a) {
      const k = key(ctx, a);
      const o = open.get(k);
      if (o) await save(ctx, a, o).catch(() => undefined);
      await close(k);
    }
  };
};
