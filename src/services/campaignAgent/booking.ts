import { addressFor, ChannelRestrictedError, RecipientUnavailableError, SessionExpiredError, type ChannelAdapter } from './adapters/channel';
import { applyQuote, isFollowUpDue, isNoResponse, markNoResponse } from './dropMath';
import { checkRateLimit, classifyReply, composeFollowUp, composeInvitation, randomDelayMs } from './messaging';
import { latestRound, type AgentDeps } from './research';
import { transition } from './stateMachine';
import type { BookingAlert, BookingAttempt, BookingState, Campaign, Candidate, Channel } from './types';

export interface BookingDeps extends AgentDeps {
  adapters: Partial<Record<Channel, ChannelAdapter>>;
  sleep?: (ms: number) => Promise<void>;
  rng?: () => number;
  sender?: string;
}

export interface TickReport {
  sent: number;
  followUps: number;
  failed: number;
  replies: number;
  dropped: number;
  confirmed: number;
  /** Kênh bị dừng trong tick này. */
  blocked: Channel[];
  waitingRateLimit: Channel[];
  done: boolean;
}

const FINAL = new Set(['confirmed', 'no_response', 'over_budget', 'declined']);
const MAX_CONSECUTIVE_ERRORS = 3;

export const initialBookingState = (): BookingState => ({
  mode: 'trial', fullRunApprovedAt: null, channelBlocks: {}, consecutiveErrors: {}, lastRepliesCheckedAt: {}, alerts: []
});

const attemptKey = (campaignId: string, kolId: string, channel: Channel, seq: number) => `${campaignId}:${kolId}:${channel}:${seq}`;

/** Người đi tiếp sang booking = những người được duyệt ở vòng research cuối. */
const approvedCandidates = (deps: AgentDeps, campaignId: string) => {
  const round = latestRound(deps.store, campaignId);
  return round ? deps.store.listCandidates(campaignId, round.id).filter((c) => c.approved) : [];
};

const requireBooking = (deps: AgentDeps, campaignId: string): Campaign => {
  const c = deps.store.getCampaign(campaignId);
  if (!c) throw new Error('Không tìm thấy campaign.');
  // Human-in-the-loop: chỉ BOOKING (đã qua checkpoint 2) mới được gửi tin ra ngoài.
  if (c.status !== 'BOOKING') throw new Error('Danh sách chưa được duyệt, không gửi tin.');
  return { ...c, booking: c.booking ?? initialBookingState() };
};

/** User xác nhận sau chạy thử: cho phép gửi cả danh sách. */
export const approveFullRun = (deps: AgentDeps, campaignId: string): Campaign => {
  const c = requireBooking(deps, campaignId);
  const now = deps.now?.() ?? new Date().toISOString();
  const next = { ...c, booking: { ...c.booking!, mode: 'full' as const, fullRunApprovedAt: now }, updatedAt: now };
  deps.store.saveCampaign(next);
  return next;
};

/** Sau khi user đăng nhập lại / xử lý hạn chế: mở lại kênh. */
export const clearChannelBlock = (deps: AgentDeps, campaignId: string, channel: Channel): Campaign => {
  const c = requireBooking(deps, campaignId);
  const blocks = { ...c.booking!.channelBlocks };
  delete blocks[channel];
  const next = { ...c, booking: { ...c.booking!, channelBlocks: blocks, consecutiveErrors: { ...c.booking!.consecutiveErrors, [channel]: 0 } } };
  deps.store.saveCampaign(next);
  return next;
};

/**
 * Một lượt chạy booking. Gọi định kỳ (server) hoặc thủ công; an toàn khi gọi lại sau lỗi:
 * mọi tin có idempotencyKey, attempt 'queued' chưa rõ kết quả thì KHÔNG gửi lại.
 */
export const runBookingTick = async (deps: BookingDeps, campaignId: string): Promise<TickReport> => {
  const { store, config } = deps;
  const nowIso = () => deps.now?.() ?? new Date().toISOString();
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const newId = () => `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  let campaign = requireBooking(deps, campaignId);
  const brief = store.getBrief(campaignId);
  if (!brief) throw new Error('Thiếu brief.');
  let state = campaign.booking!;
  const report: TickReport = { sent: 0, followUps: 0, failed: 0, replies: 0, dropped: 0, confirmed: 0, blocked: [], waitingRateLimit: [], done: false };

  const alert = (level: BookingAlert['level'], message: string, channel?: Channel) => {
    state = { ...state, alerts: [...state.alerts, { at: nowIso(), level, channel, message }].slice(-200) };
  };
  const block = (channel: Channel, kind: 'session' | 'restricted' | 'error', reason: string) => {
    if (state.channelBlocks[channel]) return;
    state = { ...state, channelBlocks: { ...state.channelBlocks, [channel]: { kind, reason, at: nowIso() } } };
    report.blocked.push(channel);
    alert('error', kind === 'session' ? `Kênh ${channel} dừng: ${reason}. Hãy đăng nhập lại rồi bấm "Mở lại kênh".` : `Kênh ${channel} dừng: ${reason}.`, channel);
  };
  const persist = () => {
    campaign = { ...campaign, booking: state, updatedAt: nowIso() };
    store.saveCampaign(campaign);
  };
  const usable = (ch: Channel) => Boolean(deps.adapters[ch]) && !state.channelBlocks[ch];
  const saveCand = (c: Candidate) => store.saveCandidates([c]);

  // 1. Kiểm tra phiên đăng nhập; phiên hỏng thì dừng kênh ngay, không cố vượt.
  for (const ch of config.channelPriority) {
    if (!usable(ch)) continue;
    const s = await deps.adapters[ch]!.checkSession().catch((e) => ({ ok: false as const, problem: 'logged_out' as const, message: String(e?.message ?? e) }));
    if (!s.ok) block(ch, s.problem === 'restricted' ? 'restricted' : 'session', s.message);
  }
  persist();

  // 2. Đọc phản hồi và phân loại.
  let candidates = approvedCandidates(deps, campaignId);
  const attempts = () => store.listAttempts(campaignId);
  for (const ch of config.channelPriority) {
    if (!usable(ch)) continue;
    const sentOnCh = attempts().filter((a) => a.channel === ch && (a.status === 'sent' || a.status === 'replied'));
    if (!sentOnCh.length) continue;
    // Mỗi người nhận một cuộc trò chuyện; lastOutbound = tin gần nhất agent đã gửi.
    const convs = [...new Map(
      [...sentOnCh].sort((a, b) => (a.sentAt ?? '').localeCompare(b.sentAt ?? ''))
        .map((a) => [a.recipient, { address: a.recipient, threadId: a.threadId, lastOutbound: a.message }])
    ).values()];
    let replies;
    try {
      replies = await deps.adapters[ch]!.readReplies(state.lastRepliesCheckedAt[ch] ?? null, convs);
    } catch (e: any) {
      if (e instanceof SessionExpiredError) block(ch, 'session', e.message);
      else alert('warning', `Không đọc được phản hồi ${ch}: ${e?.message ?? e}`, ch);
      continue;
    }
    state = { ...state, lastRepliesCheckedAt: { ...state.lastRepliesCheckedAt, [ch]: nowIso() } };
    for (const r of replies) {
      const att = sentOnCh.find((a) => (r.threadId && a.threadId === r.threadId) || a.recipient === r.address);
      const cand = att && candidates.find((c) => c.id === att.candidateId);
      if (!att || !cand || FINAL.has(cand.status) || cand.lastReply === r.text) continue;
      report.replies++;
      store.saveAttempt({ ...att, status: 'replied', repliedAt: r.receivedAt });
      const { intent, price } = classifyReply(r.text);
      let next: Candidate = { ...cand, lastReply: r.text, needsHuman: false };
      if (intent === 'decline') next = { ...next, status: 'declined', dropReason: null };
      else if (intent === 'quote' && price != null) {
        next = applyQuote(next, price, brief.budgetPerKolMax);
        if (next.status === 'over_budget') { report.dropped++; alert('info', `${cand.displayName} báo giá ${price.toLocaleString('vi-VN')}đ > ngân sách → over_budget (không tự đàm phán).`, ch); }
        else next = { ...next, needsHuman: true };
      } else if (intent === 'agree') {
        next = { ...next, status: 'confirmed', dropReason: null };
        report.confirmed++;
      } else next = { ...next, status: 'replied', needsHuman: true };
      saveCand(next);
    }
  }
  persist();

  // 3. Hết follow-up → no_response; đến hạn → gửi follow-up cùng kênh.
  const now = new Date(nowIso());
  candidates = approvedCandidates(deps, campaignId);
  const sendOne = async (cand: Candidate, ch: Channel, seq: number, msg: { subject?: string; body: string }): Promise<'sent' | 'skip' | 'failed'> => {
    const address = addressFor(cand, ch);
    if (!address) return 'skip';
    const key = attemptKey(campaignId, cand.kolId, ch, seq);
    const existing = store.findAttemptByKey(key);
    if (existing && existing.status !== 'failed') {
      if (existing.status === 'queued') alert('warning', `Tin tới ${cand.displayName} (${ch}) chưa rõ đã gửi hay chưa; không gửi lại, hãy kiểm tra thủ công.`, ch);
      return 'skip';
    }
    const attempt: BookingAttempt = {
      id: existing?.id ?? newId(), candidateId: cand.id, campaignId, channel: ch, sequence: seq, status: 'queued',
      idempotencyKey: key, recipient: address, message: msg.body, externalId: null, threadId: null, sentAt: null, repliedAt: null, error: null
    };
    store.saveAttempt(attempt); // ghi 'queued' trước khi gửi → crash giữa chừng không gửi trùng
    try {
      const res = await deps.adapters[ch]!.sendMessage({ candidateId: cand.id, displayName: cand.displayName, address }, msg);
      store.saveAttempt({ ...attempt, status: 'sent', sentAt: nowIso(), externalId: res.externalId, threadId: res.threadId });
      state = { ...state, consecutiveErrors: { ...state.consecutiveErrors, [ch]: 0 } };
      return 'sent';
    } catch (e: any) {
      store.saveAttempt({ ...attempt, status: 'failed', error: String(e?.message ?? e) });
      report.failed++;
      if (e instanceof RecipientUnavailableError) return 'failed'; // không tính lỗi kênh, để fallback
      if (e instanceof SessionExpiredError) block(ch, 'session', e.message);
      else if (e instanceof ChannelRestrictedError) block(ch, 'restricted', e.message);
      else {
        const n = (state.consecutiveErrors[ch] ?? 0) + 1;
        state = { ...state, consecutiveErrors: { ...state.consecutiveErrors, [ch]: n } };
        if (n >= MAX_CONSECUTIVE_ERRORS) block(ch, 'error', `${n} lỗi liên tiếp (${e?.message ?? e})`);
      }
      return 'failed';
    }
  };

  const sentThisTick: Partial<Record<Channel, number>> = {};
  const canSendOn = (ch: Channel) => {
    if (!usable(ch)) return false;
    const limit = config.rateLimits[ch];
    if ((sentThisTick[ch] ?? 0) >= limit.batchSize) return false;
    const rl = checkRateLimit(store.load().attempts, ch, new Date(nowIso()), limit);
    if (!rl.allowed && !report.waitingRateLimit.includes(ch)) report.waitingRateLimit.push(ch);
    return rl.allowed;
  };
  const afterSend = async (ch: Channel) => {
    sentThisTick[ch] = (sentThisTick[ch] ?? 0) + 1;
    persist();
    await sleep(randomDelayMs(config.rateLimits[ch], deps.rng));
  };

  for (const cand of candidates) {
    if (isNoResponse(cand, now, config)) {
      saveCand(markNoResponse(cand));
      report.dropped++;
    } else if (isFollowUpDue(cand, now, config) && cand.contactChannel && canSendOn(cand.contactChannel)) {
      const seq = cand.followUpCount + 1;
      const r = await sendOne(cand, cand.contactChannel, seq, composeFollowUp(cand, campaign, cand.contactChannel, seq));
      if (r === 'sent') {
        saveCand({ ...cand, followUpCount: seq, lastContactedAt: nowIso() });
        report.followUps++;
        await afterSend(cand.contactChannel);
      }
    }
  }

  // 4. Lời mời mới: chạy thử chỉ N người đầu; theo điểm giảm dần; fallback kênh theo thứ tự ưu tiên.
  candidates = approvedCandidates(deps, campaignId);
  const invited = candidates.filter((c) => c.status !== 'pending').length;
  const quota = state.mode === 'trial' ? Math.max(0, config.trialSize - invited) : Infinity;
  const pending = candidates.filter((c) => c.status === 'pending').sort((a, b) => b.score - a.score).slice(0, quota === Infinity ? undefined : quota);
  for (const cand of pending) {
    if (!config.channelPriority.some((ch) => usable(ch))) break;
    const reachable = config.channelPriority.filter((ch) => addressFor(cand, ch));
    if (!reachable.length) {
      if (!cand.needsHuman) { saveCand({ ...cand, needsHuman: true, lastReply: 'Không có kênh liên hệ (Zalo/email/TikTok).' }); }
      continue;
    }
    for (const ch of reachable) {
      if (!canSendOn(ch)) continue;
      const r = await sendOne(cand, ch, 0, composeInvitation(cand, campaign, brief, ch, deps.sender));
      if (r === 'sent') {
        saveCand({ ...cand, status: 'contacted', contactChannel: ch, followUpCount: 0, lastContactedAt: nowIso() });
        report.sent++;
        await afterSend(ch);
        break;
      }
      if (r === 'skip') break; // đã có attempt trên kênh này → không liên hệ lặp
      // failed → thử kênh tiếp theo (fallback)
    }
  }

  // 5. Xong khi mọi người được duyệt đều có kết quả cuối.
  candidates = approvedCandidates(deps, campaignId);
  persist();
  if (candidates.length && candidates.every((c) => FINAL.has(c.status))) {
    campaign = transition(campaign, 'DONE', { now: nowIso(), note: `Kết thúc: ${candidates.filter((c) => c.status === 'confirmed').length} confirmed` });
    store.saveCampaign(campaign);
    report.done = true;
  }
  return report;
};
