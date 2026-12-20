import { computeDropStats } from '../core/campaign/dropMath';
import type { ChannelAccount } from '../core/plugins/types';
import { assertCan, type TenantContext } from '../core/tenancy/roles';
import { campaignRepo } from '../storage/campaignStore';
import { channelRepo } from '../storage/channelStore';
import { checkpointRepo } from '../storage/checkpointStore';
import { tenantJobs } from '../storage/jobQueue';
import { createPluginContext } from '../storage/pluginContext';
import { tenantScope } from '../storage/tenantStore';
import { bookingEngine } from './bookingEngine';
import { StateError, type AppDeps } from './campaignService';

/** Thao tác booking/kênh cho MỘT người dùng trong MỘT tenant (kiểm tra quyền trước mọi việc). */
export const bookingService = (deps: AppDeps, actor: TenantContext) => {
  const repo = campaignRepo(deps.db, actor.tenantId);
  const scope = tenantScope(deps.db, actor.tenantId);
  const channels = channelRepo(deps.db, actor.tenantId);
  const config = () => scope.getConfig().config;
  const myEmail = (deps.db.prepare('SELECT email FROM users WHERE user_id = ?').get(actor.userId) as { email?: string } | undefined)?.email;

  const adapter = (channel: string) => {
    const a = deps.registry.get('channel', channel);
    if (!a) throw new StateError(`Kênh ${channel} chưa được cài trên server.`);
    return a;
  };
  const ctx = (pluginId: string) => createPluginContext(deps.plugin, actor.tenantId, pluginId, config());
  const acc = (channel: string, accountId: string): ChannelAccount => {
    channels.ensure(channel, accountId);
    return { channel, accountId };
  };
  /** Mỗi thành viên kết nối kênh bằng tài khoản của CHÍNH MÌNH (accountId = userId). Quản lý tài khoản người khác cần quyền owner. */
  const own = (accountId: string | undefined) => {
    const id = accountId || actor.userId;
    assertCan(actor, id === actor.userId ? 'tenant.read' : 'tenant.manage');
    return id;
  };

  return {
    /** Trạng thái các kênh tenant đang dùng (không gọi ra ngoài; checkSession làm riêng). */
    channelsStatus() {
      assertCan(actor, 'tenant.read');
      const cfg = config();
      for (const ch of cfg.channels.priority) if (deps.registry.get('channel', ch)) channels.ensure(ch);
      const accounts = channels.list();
      return cfg.channels.priority.map((ch) => {
        const a = deps.registry.get('channel', ch);
        const mine = a ? channels.ensure(ch, actor.userId, myEmail) : null;
        return {
          channel: ch,
          mine: mine ? { ...mine, hasSession: Boolean(ctx(ch).sessions.load(actor.userId)) } : null,
          installed: Boolean(a),
          displayName: a?.displayName ?? ch,
          loginKind: a?.login?.completeOAuth ? 'oauth' : a?.login ? 'browser' : 'none',
          accounts: accounts.filter((x) => x.channel === ch).map((x) => ({ ...x, hasSession: Boolean(ctx(ch).sessions.load(x.accountId)) }))
        };
      });
    },

    async checkSession(channel: string, accountId?: string) {
      accountId = own(accountId);
      return adapter(channel).checkSession(ctx(channel), acc(channel, accountId));
    },

    /** Bắt đầu đăng nhập kênh (owner). Người dùng tự đăng nhập; agent không nhập mật khẩu/OTP. */
    async startLogin(channel: string, accountId?: string, oauthState?: string) {
      accountId = own(accountId);
      const a = adapter(channel);
      if (!a.login) throw new StateError(`Kênh ${channel} không cần đăng nhập.`);
      scope.audit({ actorUserId: actor.userId, action: 'channel.login.start', targetType: 'channel_account', targetId: `${channel}:${accountId}` });
      const row = deps.db.prepare('SELECT email FROM users WHERE user_id = ?').get(accountId) as { email?: string } | undefined;
      return a.login.start(ctx(channel), acc(channel, accountId), { oauthState, loginHint: channel === 'gmail' ? row?.email : undefined });
    },

    /** Hoàn tất đăng nhập; thành công thì mở lại tài khoản (job đang chờ chạy tiếp). */
    async finishLogin(channel: string, accountId?: string, oauthParams?: Record<string, string>) {
      accountId = own(accountId);
      const a = adapter(channel);
      if (!a.login) throw new StateError(`Kênh ${channel} không cần đăng nhập.`);
      const s = oauthParams && a.login.completeOAuth ? await a.login.completeOAuth(ctx(channel), acc(channel, accountId), { ...oauthParams, ...(channel === 'gmail' ? { expectEmail: (deps.db.prepare('SELECT email FROM users WHERE user_id = ?').get(accountId) as { email?: string } | undefined)?.email ?? '' } : {}) }) : await a.login.finish(ctx(channel), acc(channel, accountId));
      if (s.state === 'ok') channels.resume(channel, accountId, actor.userId);
      scope.audit({ actorUserId: actor.userId, action: 'channel.login.finish', targetType: 'channel_account', targetId: `${channel}:${accountId}`, detail: { state: s.state } });
      return s;
    },

    async cancelLogin(channel: string, accountId?: string) {
      accountId = own(accountId);
      await adapter(channel).login?.cancel(ctx(channel), acc(channel, accountId));
    },

    /** Mở lại tài khoản kênh sau khi xử lý (owner). Kiểm tra phiên trước — phiên hỏng thì không mở. */
    async resumeChannel(channel: string, accountId?: string) {
      accountId = own(accountId);
      const s = await adapter(channel).checkSession(ctx(channel), acc(channel, accountId));
      if (s.state !== 'ok') throw new StateError(`Chưa mở lại được: ${s.detail ?? s.state}. Hãy đăng nhập lại trước.`);
      channels.resume(channel, accountId, actor.userId);
      return channels.get(channel, accountId);
    },

    /** Lập kế hoạch một lượt ngay (worker sẽ gửi). Không gửi gì khi danh sách chưa được approver duyệt. */
    tick(campaignId: string) {
      assertCan(actor, 'campaign.write');
      repo.mustCampaign(campaignId);
      const r = bookingEngine(deps, actor.tenantId).tick(campaignId);
      if (r.skipped) throw new StateError(r.skipped);
      scope.audit({ actorUserId: actor.userId, action: 'booking.tick', targetType: 'campaign', targetId: campaignId, detail: { invites: r.enqueuedInvites, followUps: r.enqueuedFollowUps } });
      return r;
    },

    setAutoRun(campaignId: string, autoRun: boolean) {
      assertCan(actor, 'campaign.write');
      const c = repo.mustCampaign(campaignId);
      if (c.status !== 'BOOKING' || !c.booking) throw new StateError('Chỉ bật tự chạy khi campaign đang booking.');
      const saved = repo.saveCampaign({ ...c, booking: { ...c.booking, autoRun } });
      scope.audit({ actorUserId: actor.userId, action: 'booking.autorun', targetType: 'campaign', targetId: campaignId, detail: { autoRun } });
      return saved;
    },

    /** Người xử lý chốt kết quả sau khi tự trao đổi (vd đã thỏa thuận giá trong ngân sách). */
    resolveCandidate(campaignId: string, candidateId: string, status: 'confirmed' | 'declined' | 'over_budget', note?: string) {
      assertCan(actor, 'campaign.write');
      const c = repo.getCandidate(candidateId);
      if (!c || c.campaignId !== campaignId) throw new StateError('Không có ứng viên này trong campaign.');
      const saved = repo.updateCandidate({ ...c, status, dropReason: status === 'confirmed' ? null : status, needsHuman: false, lastReply: note ?? c.lastReply });
      scope.audit({ actorUserId: actor.userId, action: 'candidate.resolve', targetType: 'candidate', targetId: candidateId, detail: { status } });
      return saved;
    },

    status(campaignId: string) {
      assertCan(actor, 'tenant.read');
      const campaign = repo.mustCampaign(campaignId);
      const approval = checkpointRepo(deps.db, actor.tenantId).latestApproval(campaignId, 'list');
      const allowed = new Set(approval?.snapshot?.candidateIds ?? []);
      const candidates = repo.listCandidates(campaignId).filter((c) => allowed.has(c.id));
      const attempts = repo.listAttempts(campaignId);
      const jobs = tenantJobs(deps.db, actor.tenantId).list({ campaignId });
      return {
        campaign,
        approvedBy: approval ? { userId: approval.actorUserId, at: approval.at } : null,
        candidates: candidates.map((c) => ({ ...c, attempts: attempts.filter((a) => a.candidateId === c.id).map(({ body: _b, ...a }) => a) })),
        dropStats: computeDropStats(candidates),
        jobs: { queued: jobs.filter((j) => j.status === 'queued').length, running: jobs.filter((j) => j.status === 'running').length, failed: jobs.filter((j) => j.status === 'failed').length },
        notifications: channels.notifications().filter((n) => !n.campaignId || n.campaignId === campaignId)
      };
    },

    notifications() {
      assertCan(actor, 'tenant.read');
      return channels.notifications();
    },
    resolveNotification(id: number) {
      assertCan(actor, 'campaign.write');
      channels.resolveNotification(id);
    }
  };
};
