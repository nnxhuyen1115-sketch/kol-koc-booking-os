import { applyQuote, isFollowUpDue, isNoResponse, markNoResponse } from '../core/campaign/dropMath';
import { attemptKey, type BookingAttempt, type Campaign } from '../core/campaign/model';
import { classifyReply, composeMessage, nextSendDelayMs, rateLimitWait } from '../core/booking/messaging';
import type { TenantConfig } from '../core/config/tenantConfig';
import {
  ChannelRestrictedError,
  PluginError,
  RecipientUnavailableError,
  SessionExpiredError,
  type ChannelAccount,
  type ChannelAdapter
} from '../core/plugins/types';
import type { Candidate, ConversationRef } from '../core/schema';
import { campaignRepo } from '../storage/campaignStore';
import { channelRepo } from '../storage/channelStore';
import { checkpointRepo } from '../storage/checkpointStore';
import { tx } from '../storage/db';
import { laneOf, tenantJobs, type Job } from '../storage/jobQueue';
import { createPluginContext } from '../storage/pluginContext';
import { tenantScope } from '../storage/tenantStore';
import type { AppDeps } from './campaignService';

const REPLY_STATUS_LABEL: Record<string, string> = {
  confirmed: 'đồng ý',
  declined: 'từ chối',
  over_budget: 'báo giá vượt ngân sách',
  replied: 'đã trả lời'
};

export const JOB = { tick: 'booking.tick', send: 'booking.send', replies: 'booking.replies' } as const;

export interface SendPayload {
  campaignId: string;
  candidateId: string;
  channel: string;
  accountId: string;
  sequence: number;
}

export interface RepliesPayload {
  campaignId: string;
  channel: string;
  accountId: string;
}

/** Kết quả handler → worker chuyển thành thao tác trên queue. */
export type JobResult =
  | { outcome: 'done'; note?: string }
  | { outcome: 'retry'; error: string }
  | { outcome: 'defer'; until: Date; reason: string }
  | { outcome: 'fail'; error: string }
  | { outcome: 'cancel'; reason: string };

const FINAL = new Set(['confirmed', 'no_response', 'over_budget', 'declined']);
const MAX_CONSECUTIVE_ERRORS = 3;

export interface TickReport {
  skipped?: string;
  enqueuedInvites: number;
  enqueuedFollowUps: number;
  enqueuedReplyChecks: number;
  markedNoResponse: number;
  noChannel: number;
  done: boolean;
}

/**
 * Engine booking của MỘT tenant. Mọi thao tác ra ngoài đi qua job (gắn tenant + kênh) và kiểm tra lại
 * điều kiện human-in-the-loop ngay trước khi gửi: campaign ở BOOKING + có quyết định duyệt danh sách
 * của approver + người nhận nằm trong danh sách đã duyệt.
 */
export const bookingEngine = (deps: AppDeps, tenantId: string) => {
  const now = deps.now ?? (() => new Date());
  const repo = campaignRepo(deps.db, tenantId);
  const scope = tenantScope(deps.db, tenantId);
  const channels = channelRepo(deps.db, tenantId);
  const jobs = tenantJobs(deps.db, tenantId, now);
  const checkpoints = checkpointRepo(deps.db, tenantId);
  const config = () => scope.getConfig().config;

  const adapterFor = (cfg: TenantConfig, channel: string): ChannelAdapter | null =>
    cfg.channels.priority.includes(channel) ? deps.registry.get('channel', channel) : null;

  const ctxFor = (cfg: TenantConfig, pluginId: string) => createPluginContext(deps.plugin, tenantId, pluginId, cfg);

  /** Danh sách được phép liên hệ = snapshot của quyết định duyệt danh sách (approver). null = chưa được duyệt → không gửi. */
  const approvedSet = (campaign: Campaign): Set<string> | null => {
    if (campaign.status !== 'BOOKING') return null;
    const d = checkpoints.latestApproval(campaign.id, 'list');
    return d?.snapshot?.candidateIds ? new Set(d.snapshot.candidateIds) : null;
  };

  const addressFor = (cand: Candidate, channel: string) => cand.creator.contacts.find((c) => c.channel === channel)?.address ?? null;

  /** Kênh tiếp theo dùng được: theo thứ tự ưu tiên, có plugin, có địa chỉ, tài khoản không bị dừng. */
  const chooseChannel = (cfg: TenantConfig, cand: Candidate, skip: string[] = [], senderUserId: string | null = null) => {
    for (const ch of cfg.channels.priority) {
      const adapter = skip.includes(ch) ? null : adapterFor(cfg, ch);
      if (!adapter || !addressFor(cand, ch)) continue;
      // Gửi bằng tài khoản của người tạo campaign (mỗi người kết nối kênh của mình); không có thì tài khoản chung 'main'.
      const usable = (id: string) => {
        const a = channels.get(ch, id);
        return Boolean(a && a.status === 'active' && (!adapter.login || ctxFor(cfg, adapter.id).sessions.load(id)));
      };
      const ids = [...(senderUserId ? [senderUserId] : []), 'main'];
      const hit = ids.find(usable);
      if (hit) return { channel: ch, accountId: hit };
      if (!adapter.login) {
        channels.ensure(ch);
        const acc = channels.activeAccount(ch);
        if (acc) return { channel: ch, accountId: acc.accountId };
      }
    }
    return null;
  };

  const enqueueSend = (p: SendPayload) =>
    jobs.enqueue<SendPayload>({
      kind: JOB.send,
      lane: laneOf(p.channel, p.accountId),
      campaignId: p.campaignId,
      payload: p,
      dedupeKey: `send:${attemptKey(p.campaignId, p.candidateId, p.channel, p.sequence)}`,
      maxAttempts: 4
    });

  const handlePluginError = (e: unknown, ch: string, accountId: string, campaignId: string): JobResult | null => {
    if (e instanceof SessionExpiredError) {
      // Dừng ngay tài khoản kênh của tenant này + báo người dùng tenant; job chờ tới khi đăng nhập lại.
      channels.pause(ch, accountId, 'paused_session', e.message, campaignId);
      return { outcome: 'defer', until: now(), reason: 'Phiên đăng nhập hết hạn, chờ đăng nhập lại.' };
    }
    if (e instanceof ChannelRestrictedError) {
      channels.pause(ch, accountId, 'paused_restricted', e.message, campaignId);
      return { outcome: 'defer', until: now(), reason: 'Kênh bị hạn chế.' };
    }
    return null;
  };

  return {
    /** Lập kế hoạch một lượt: đánh dấu no_response, xếp job đọc phản hồi, follow-up, lời mời mới. */
    tick(campaignId: string): TickReport {
      const report: TickReport = { enqueuedInvites: 0, enqueuedFollowUps: 0, enqueuedReplyChecks: 0, markedNoResponse: 0, noChannel: 0, done: false };
      const campaign = repo.getCampaign(campaignId);
      if (!campaign || campaign.status !== 'BOOKING' || !campaign.booking) return { ...report, skipped: 'Campaign không ở bước booking.' };
      const allowed = approvedSet(campaign);
      if (!allowed) {
        channels.notify({ level: 'error', kind: 'booking.blocked', message: `Campaign "${campaign.name}" chưa có quyết định duyệt danh sách của approver — không gửi tin.`, campaignId });
        return { ...report, skipped: 'Chưa có duyệt danh sách.' };
      }
      const cfg = config();
      const t = now();
      let cands = repo.listCandidates(campaignId).filter((c) => allowed.has(c.id));

      // 1. Đọc phản hồi trên các kênh đã gửi.
      const attempts = repo.listAttempts(campaignId);
      const lanes = new Set(attempts.filter((a) => a.status === 'sent' || a.status === 'replied').map((a) => `${a.channel}|${a.accountId}`));
      for (const lane of lanes) {
        const [channel, accountId] = lane.split('|');
        const r = jobs.enqueue<RepliesPayload>({ kind: JOB.replies, lane: laneOf(channel, accountId), campaignId, payload: { campaignId, channel, accountId }, dedupeKey: `replies:${campaignId}:${lane}`, maxAttempts: 3 });
        if (r.created) report.enqueuedReplyChecks++;
      }

      // 2. Hết follow-up → no_response; đến hạn → xếp follow-up cùng kênh/tài khoản đã mời.
      for (const c of cands) {
        if (isNoResponse(c, t, cfg)) {
          repo.updateCandidate(markNoResponse(c));
          report.markedNoResponse++;
        } else if (isFollowUpDue(c, t, cfg) && c.contactChannel) {
          const invite = attempts.find((a) => a.candidateId === c.id && a.channel === c.contactChannel && a.sequence === 0 && a.status !== 'failed');
          if (!invite) continue;
          const r = enqueueSend({ campaignId, candidateId: c.id, channel: c.contactChannel, accountId: invite.accountId, sequence: c.followUpCount + 1 });
          if (r.created) report.enqueuedFollowUps++;
        }
      }

      // 3. Lời mời mới: chạy thử chỉ trialSize người đầu (theo điểm), chạy toàn bộ khi approver đã cho phép.
      cands = repo.listCandidates(campaignId).filter((c) => allowed.has(c.id));
      const inFlight = new Set(
        jobs
          .list({ campaignId, statuses: ['queued', 'running'] })
          .filter((j) => j.kind === JOB.send && (j.payload as unknown as SendPayload).sequence === 0)
          .map((j) => (j.payload as unknown as SendPayload).candidateId)
      );
      const started = cands.filter((c) => c.status !== 'pending' || inFlight.has(c.id) || c.needsHuman).length;
      const quota = campaign.booking.mode === 'trial' ? Math.max(0, cfg.trialSize - started) : Infinity;
      const pending = cands.filter((c) => c.status === 'pending' && !inFlight.has(c.id) && !c.needsHuman).sort((a, b) => b.score - a.score);
      for (const c of pending.slice(0, quota === Infinity ? undefined : quota)) {
        const tried = attempts.filter((a) => a.candidateId === c.id && a.sequence === 0 && a.status === 'failed').map((a) => a.channel);
        const pick = chooseChannel(cfg, c, tried, campaign.createdBy);
        if (!pick) {
          repo.updateCandidate({ ...c, needsHuman: true, lastReply: 'Không có kênh liên hệ dùng được (thiếu Zalo/email/TikTok hoặc kênh đang dừng).' });
          report.noChannel++;
          continue;
        }
        if (enqueueSend({ campaignId, candidateId: c.id, sequence: 0, ...pick }).created) report.enqueuedInvites++;
      }

      // 4. Kết thúc khi mọi người được duyệt đều có kết quả cuối.
      cands = repo.listCandidates(campaignId).filter((c) => allowed.has(c.id));
      if (cands.length && cands.every((c) => FINAL.has(c.status))) {
        repo.transition(campaignId, 'DONE', { note: `Kết thúc: ${cands.filter((c) => c.status === 'confirmed').length} confirmed` });
        jobs.cancelCampaign(campaignId);
        report.done = true;
      }
      return report;
    },

    /** Gửi một tin (lời mời hoặc follow-up). An toàn khi chạy lại: không bao giờ gửi trùng. */
    async send(job: Job): Promise<JobResult> {
      const p = job.payload as unknown as SendPayload;
      const campaign = repo.getCampaign(p.campaignId);
      if (!campaign) return { outcome: 'cancel', reason: 'Campaign không còn.' };
      const allowed = approvedSet(campaign);
      if (!allowed || !allowed.has(p.candidateId)) {
        scope.audit({ actorUserId: null, action: 'booking.send.blocked', targetType: 'candidate', targetId: p.candidateId, detail: { reason: 'không có trong danh sách đã duyệt hoặc campaign không ở BOOKING' } });
        return { outcome: 'cancel', reason: 'Người nhận không nằm trong danh sách đã được approver duyệt.' };
      }
      const cand = repo.getCandidate(p.candidateId);
      if (!cand) return { outcome: 'cancel', reason: 'Không còn ứng viên.' };
      if (p.sequence === 0 ? cand.status !== 'pending' : cand.status !== 'contacted' || cand.followUpCount >= p.sequence) {
        return { outcome: 'done', note: 'Ứng viên đã chuyển trạng thái, bỏ qua.' };
      }
      const cfg = config();
      const adapter = adapterFor(cfg, p.channel);
      if (!adapter) return { outcome: 'cancel', reason: `Kênh ${p.channel} không còn trong cấu hình hoặc chưa cài.` };
      const address = addressFor(cand, p.channel);
      if (!address) return { outcome: 'cancel', reason: 'Ứng viên không có địa chỉ trên kênh này.' };
      const acc = channels.ensure(p.channel, p.accountId);
      if (acc.status !== 'active') return { outcome: 'defer', until: now(), reason: 'Kênh đang dừng.' };

      // Rate limit theo (tenant, kênh) + khoảng nghỉ ngẫu nhiên giữa hai tin.
      const t = now();
      const limit = cfg.rateLimits[p.channel];
      const wait = rateLimitWait(repo.sentWindow(p.channel, t), limit, t);
      if (wait) return { outcome: 'defer', until: wait, reason: 'Chạm giới hạn gửi của kênh.' };
      if (acc.nextSendAt && Date.parse(acc.nextSendAt) > t.getTime()) return { outcome: 'defer', until: new Date(acc.nextSendAt), reason: 'Chờ khoảng nghỉ giữa hai tin.' };

      const brief = repo.getBrief(p.campaignId);
      const msg = composeMessage(p.sequence === 0 ? 'invitation' : 'followup', cand, campaign, brief, p.channel, p.sequence, cfg, `team booking ${scope.getTenant()?.name ?? ''}`.trim());
      const key = attemptKey(p.campaignId, p.candidateId, p.channel, p.sequence);
      const reserved = repo.reserveAttempt({
        campaignId: p.campaignId,
        candidateId: p.candidateId,
        channel: p.channel,
        accountId: p.accountId,
        sequence: p.sequence,
        idempotencyKey: key,
        recipient: address,
        subject: msg.subject ?? null,
        body: msg.body
      });
      let attempt: BookingAttempt = reserved.attempt;
      if (!reserved.created) {
        if (attempt.status === 'sent' || attempt.status === 'replied') return { outcome: 'done', note: 'Đã gửi trước đó.' };
        if (attempt.status === 'queued') {
          // Lần trước có thể đã gửi rồi mới lỗi: KHÔNG gửi lại, chuyển người xử lý.
          repo.updateCandidate({ ...cand, needsHuman: true, lastReply: `Chưa rõ tin ${p.channel} đã gửi hay chưa — kiểm tra thủ công, agent không gửi lại.` });
          channels.notify({ level: 'warning', kind: 'booking.ambiguous', message: `Tin tới ${cand.creator.displayName} (${p.channel}) chưa rõ đã gửi; agent không gửi lại.`, channel: p.channel, campaignId: p.campaignId });
          return { outcome: 'done', note: 'Không rõ kết quả lần trước, không gửi lại.' };
        }
        attempt = repo.updateAttempt({ ...attempt, status: 'queued', error: null, body: msg.body, subject: msg.subject ?? null }); // lần trước failed chắc chắn → thử lại
      }

      const account: ChannelAccount = { channel: p.channel, accountId: p.accountId };
      try {
        const sent = await adapter.send(ctxFor(cfg, adapter.id), account, { idempotencyKey: key, kind: p.sequence === 0 ? 'invitation' : 'followup', recipient: { address, displayName: cand.creator.displayName }, subject: msg.subject, body: msg.body });
        tx(deps.db, () => {
          repo.updateAttempt({ ...attempt, status: 'sent', sentAt: sent.sentAt, externalId: sent.externalId, threadKey: sent.threadKey });
          const fresh = repo.getCandidate(cand.id)!;
          repo.updateCandidate(
            p.sequence === 0
              ? { ...fresh, status: 'contacted', contactChannel: p.channel, followUpCount: 0, lastContactedAt: sent.sentAt }
              : { ...fresh, followUpCount: p.sequence, lastContactedAt: sent.sentAt }
          );
          channels.bumpErrors(p.channel, p.accountId, true);
          // Gửi theo lô nhỏ: hết lô thì nghỉ dài, trong lô thì delay ngẫu nhiên.
          channels.setNextSendAt(p.channel, p.accountId, new Date(now().getTime() + nextSendDelayMs(limit, repo.sentWindow(p.channel, now()).lastDay)));
        });
        return { outcome: 'done' };
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        if (!(e instanceof PluginError)) {
          // Lỗi không phân loại: có thể tin đã đi → giữ attempt 'queued' (không gửi lại), báo người xử lý.
          repo.updateAttempt({ ...attempt, error: message.slice(0, 300) });
          repo.updateCandidate({ ...repo.getCandidate(cand.id)!, needsHuman: true, lastReply: 'Lỗi không xác định khi gửi — kiểm tra thủ công.' });
          return { outcome: 'fail', error: message };
        }
        repo.updateAttempt({ ...attempt, status: 'failed', error: message.slice(0, 300) });
        const paused = handlePluginError(e, p.channel, p.accountId, p.campaignId);
        if (paused) {
          // Phiên/hạn chế: tin chưa gửi; xóa attempt failed khỏi đường đi bằng cách cho job chạy lại sau khi mở kênh.
          return paused;
        }
        if (e instanceof RecipientUnavailableError) {
          // Không tính lỗi kênh. Lời mời: thử kênh dự phòng nếu tenant bật fallback.
          if (p.sequence === 0 && cfg.channels.fallback) {
            const next = chooseChannel(cfg, cand, [p.channel, ...repo.listAttempts(p.campaignId).filter((a) => a.candidateId === cand.id && a.status === 'failed').map((a) => a.channel)], campaign.createdBy);
            if (next) {
              enqueueSend({ campaignId: p.campaignId, candidateId: cand.id, sequence: 0, ...next });
              return { outcome: 'done', note: `Chuyển sang kênh ${next.channel}.` };
            }
          }
          repo.updateCandidate({ ...repo.getCandidate(cand.id)!, needsHuman: true, lastReply: `Không liên hệ được qua ${p.channel}: ${message}` });
          return { outcome: 'done', note: 'Không còn kênh dự phòng.' };
        }
        const n = channels.bumpErrors(p.channel, p.accountId);
        if (n >= MAX_CONSECUTIVE_ERRORS) {
          channels.pause(p.channel, p.accountId, 'paused_error', `${n} lỗi liên tiếp (${message})`, p.campaignId);
          return { outcome: 'defer', until: now(), reason: 'Kênh dừng vì lỗi liên tiếp.' };
        }
        return e.retryable ? { outcome: 'retry', error: message } : { outcome: 'fail', error: message };
      }
    },

    /** Đọc phản hồi trên một kênh/tài khoản cho một campaign và cập nhật trạng thái ứng viên. */
    async replies(job: Job): Promise<JobResult> {
      const p = job.payload as unknown as RepliesPayload;
      const campaign = repo.getCampaign(p.campaignId);
      if (!campaign || campaign.status !== 'BOOKING') return { outcome: 'cancel', reason: 'Campaign không ở bước booking.' };
      const cfg = config();
      const adapter = adapterFor(cfg, p.channel);
      if (!adapter) return { outcome: 'cancel', reason: 'Kênh không còn trong cấu hình.' };
      const sent = repo.listAttempts(p.campaignId).filter((a) => a.channel === p.channel && a.accountId === p.accountId && a.threadKey && (a.status === 'sent' || a.status === 'replied'));
      const latestByThread = new Map<string, BookingAttempt>();
      for (const a of sent.sort((x, y) => (x.sentAt ?? '').localeCompare(y.sentAt ?? ''))) latestByThread.set(a.threadKey!, a);
      const convs: ConversationRef[] = [...latestByThread.values()].map((a) => ({ threadKey: a.threadKey!, recipient: { address: a.recipient, displayName: '' }, lastOutboundAt: a.sentAt!, lastOutboundText: a.body }));
      if (!convs.length) return { outcome: 'done' };
      let replies;
      try {
        replies = await adapter.readReplies(ctxFor(cfg, adapter.id), { channel: p.channel, accountId: p.accountId }, convs);
      } catch (e) {
        const paused = handlePluginError(e, p.channel, p.accountId, p.campaignId);
        if (paused) return paused;
        return { outcome: 'retry', error: e instanceof Error ? e.message : String(e) };
      }
      const brief = repo.getBrief(p.campaignId);
      for (const r of replies) {
        const att = latestByThread.get(r.threadKey);
        const cand = att && repo.getCandidate(att.candidateId);
        if (!att || !cand || FINAL.has(cand.status) || cand.lastReplyId === r.externalId) continue;
        tx(deps.db, () => {
          repo.updateAttempt({ ...att, status: 'replied', repliedAt: r.receivedAt });
          const { intent, price } = classifyReply(r.text);
          let next: Candidate = { ...cand, lastReply: r.text.slice(0, 1000), lastReplyId: r.externalId, needsHuman: false };
          if (intent === 'decline') next = { ...next, status: 'declined', dropReason: 'declined' };
          else if (intent === 'quote' && price != null) {
            next = applyQuote(next, price, brief?.criteria.budgetPerKolMax ?? null);
            // Không tự đàm phán (ngoài phạm vi): vượt ngân sách → over_budget; trong ngân sách → người xác nhận.
            if (next.status !== 'over_budget') next = { ...next, needsHuman: true };
          } else if (intent === 'agree') next = { ...next, status: 'confirmed', dropReason: null };
          else next = { ...next, status: 'replied', needsHuman: true };
          repo.updateCandidate(next);
          // Báo trong hệ thống cho người của tenant này (chỉ tenant này thấy).
          const snippet = r.text.replace(/\s+/g, ' ').trim();
          channels.notify({
            level: 'info',
            kind: 'booking.reply',
            message: `${cand.creator.displayName} trả lời qua ${adapter.displayName} (${campaign.name}): "${snippet.length > 140 ? `${snippet.slice(0, 140)}…` : snippet}" → ${REPLY_STATUS_LABEL[next.status] ?? next.status}${next.needsHuman ? ', cần người xử lý' : ''}.`,
            channel: p.channel,
            campaignId: p.campaignId
          });
          scope.audit({ actorUserId: null, action: 'booking.reply', targetType: 'candidate', targetId: cand.id, detail: { channel: p.channel, intent, status: next.status } });
        });
      }
      return { outcome: 'done' };
    }
  };
};

export type BookingEngine = ReturnType<typeof bookingEngine>;
