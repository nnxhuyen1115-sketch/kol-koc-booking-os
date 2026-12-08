import crypto from 'node:crypto';
import { criteriaToQuery } from '../core/campaign/brief';
import { initialBookingState, type Campaign, type ResearchRound } from '../core/campaign/model';
import { applyFeedback, queryCandidates, rankCreators, type CandidateQuery } from '../core/campaign/research';
import { effectiveTemplates } from '../core/campaign/templates';
import type { ResearchQuery } from '../core/plugins/types';
import type { Candidate, Creator } from '../core/schema';
import { assertCan, type TenantContext } from '../core/tenancy/roles';
import { campaignRepo } from '../storage/campaignStore';
import { checkpointRepo } from '../storage/checkpointStore';
import { tx } from '../storage/db';
import { tenantJobs } from '../storage/jobQueue';
import { createPluginContext } from '../storage/pluginContext';
import { templateRepo } from '../storage/templateStore';
import { tenantScope } from '../storage/tenantStore';
import { StateError, type AppDeps } from './campaignService';

export class ResearchFailedError extends Error {
  constructor(message: string, public readonly retryable: boolean) {
    super(message);
    this.name = 'ResearchFailedError';
  }
}

export interface ResearchOutcome {
  round: ResearchRound;
  added: Candidate[];
  /** Số người còn thiếu so với số cần liên hệ (sau khi cộng người đã duyệt giữ lại từ vòng trước). */
  shortfall: number;
  providerErrors: Record<string, string>;
}

/**
 * Research + checkpoint duyệt danh sách cho MỘT người dùng trong MỘT tenant.
 * Không hàm nào ở đây gửi tin ra ngoài; chỉ approver mới đẩy campaign sang BOOKING.
 */
export const researchService = (deps: AppDeps, actor: TenantContext) => {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const repo = campaignRepo(deps.db, actor.tenantId);
  const scope = tenantScope(deps.db, actor.tenantId);
  const checkpoints = checkpointRepo(deps.db, actor.tenantId);

  /** Danh sách đang duyệt = ứng viên vòng mới nhất + người đã duyệt được giữ lại từ các vòng trước. */
  const currentList = (campaignId: string): Candidate[] => {
    const latest = repo.listRounds(campaignId).filter((r) => r.status === 'done').at(-1)?.roundNo ?? 0;
    return repo.listCandidates(campaignId).filter((c) => c.roundNo === latest || c.approved);
  };

  const mustStatus = (c: Campaign, status: Campaign['status'], action: string) => {
    if (c.status !== status) throw new StateError(`Chỉ ${action} khi campaign ở bước ${status} (hiện tại: ${c.status}).`);
  };

  /** Gọi các nguồn tenant đã chọn theo thứ tự; nguồn lỗi thì ghi lại, còn nguồn khác vẫn dùng được. */
  const searchAll = async (query: ResearchQuery) => {
    const cfg = scope.getConfig().config;
    const plugins = deps.registry.resolveForTenant({ ...cfg, channels: { ...cfg.channels, priority: [] }, llm: { provider: null } }).research;
    const found: Creator[] = [];
    const errors: Record<string, string> = {};
    let retryable = false;
    for (const p of plugins) {
      try {
        const res = await p.search(createPluginContext(deps.plugin, actor.tenantId, p.id, cfg), query);
        found.push(...res.creators.map((c) => ({ ...c, source: p.id })));
      } catch (e) {
        errors[p.id] = e instanceof Error ? e.message : 'Lỗi không xác định.';
        retryable ||= Boolean((e as { retryable?: boolean }).retryable);
      }
    }
    return { found, errors, failedAll: plugins.length > 0 && Object.keys(errors).length === plugins.length, retryable };
  };

  /** Chạy (hoặc chạy lại) một vòng đã lưu ở trạng thái running/failed. */
  const executeRound = async (campaignId: string, round: ResearchRound): Promise<ResearchOutcome> => {
    const brief = repo.getBrief(campaignId)!;
    const campaign = repo.mustCampaign(campaignId);
    const { found, errors, failedAll, retryable } = await searchAll(round.query);
    if (failedAll) {
      repo.saveRound({ ...round, status: 'failed', error: Object.values(errors).join(' | ') });
      scope.audit({ actorUserId: actor.userId, action: 'research.failed', targetType: 'campaign', targetId: campaignId, detail: { roundNo: round.roundNo, errors } });
      throw new ResearchFailedError(`Research vòng ${round.roundNo} lỗi: ${Object.values(errors).join(' | ')}. Có thể chạy tiếp sau.`, retryable);
    }
    const keep = currentApprovedCarry(campaignId, round.roundNo);
    const { ranked, filteredOut } = rankCreators(found, round.query, brief.criteria, round.query.limit);
    const at = now().toISOString();
    return tx(deps.db, () => {
      const added = repo.addCandidates(
        ranked.map(({ creator, score, reasons }) => ({
          id: newId(),
          tenantId: actor.tenantId,
          campaignId,
          roundNo: round.roundNo,
          creator,
          score,
          reasons,
          approved: true,
          status: 'pending',
          dropReason: null,
          contactChannel: null,
          quotedPriceVnd: null,
          followUpCount: 0,
          lastContactedAt: null,
          lastReply: null,
          lastReplyId: null,
          needsHuman: false,
          updatedAt: at
        }))
      );
      const done: ResearchRound = { ...round, status: 'done', error: null, resultCount: added.length, finishedAt: at };
      repo.saveRound(done);
      const shortfall = Math.max(0, campaign.plannedContactCount - keep - added.length);
      repo.transition(campaignId, 'LIST_REVIEW', {
        actorUserId: actor.userId,
        note: `Vòng ${round.roundNo}: ${keep + added.length}/${campaign.plannedContactCount} người${shortfall ? `, thiếu ${shortfall}` : ''}${filteredOut ? `, loại ${filteredOut} không đạt tiêu chí` : ''}`
      });
      return { round: done, added, shortfall, providerErrors: errors };
    });
  };

  /** Xếp job tick (cùng loại với bookingEngine JOB.tick); trùng thì bỏ qua. */
  const kickOff = (campaignId: string) =>
    tenantJobs(deps.db, actor.tenantId, deps.now).enqueue({ kind: 'booking.tick', campaignId, payload: { campaignId }, dedupeKey: `tick:${campaignId}` });

  const currentApprovedCarry = (campaignId: string, roundNo: number) => repo.listCandidates(campaignId).filter((c) => c.approved && c.roundNo < roundNo).length;

  return {
    /**
     * Bắt đầu research (BRIEFING → RESEARCHING) hoặc chạy tiếp vòng đang dở (RESEARCHING).
     * Vòng được lưu TRƯỚC khi gọi nguồn dữ liệu nên lỗi giữa chừng vẫn chạy tiếp được.
     */
    async run(campaignId: string): Promise<ResearchOutcome> {
      assertCan(actor, 'campaign.write');
      const c = repo.mustCampaign(campaignId);
      if (c.status === 'RESEARCHING') {
        const pending = repo.listRounds(campaignId).at(-1);
        if (!pending || pending.status === 'done') throw new StateError('Không có vòng research nào đang dở.');
        return executeRound(campaignId, { ...pending, status: 'running', error: null });
      }
      mustStatus(c, 'BRIEFING', 'bắt đầu research');
      const brief = repo.getBrief(campaignId);
      if (!brief) throw new StateError('Chưa có brief, không thể research.');
      const tpl = c.templateId ? effectiveTemplates(templateRepo(deps.db, actor.tenantId).list()).find((t) => t.id === c.templateId) ?? null : null;
      const round: ResearchRound = {
        tenantId: actor.tenantId,
        id: newId(),
        campaignId,
        roundNo: 1,
        providers: scope.getConfig().config.research.providers,
        query: criteriaToQuery(brief.criteria, tpl, [], c.plannedContactCount),
        feedback: null,
        status: 'running',
        error: null,
        resultCount: 0,
        createdAt: now().toISOString(),
        finishedAt: null
      };
      tx(deps.db, () => {
        repo.transition(campaignId, 'RESEARCHING', { actorUserId: actor.userId, note: 'Bắt đầu research vòng 1' });
        repo.saveRound(round);
      });
      return executeRound(campaignId, round);
    },

    rounds(campaignId: string) {
      assertCan(actor, 'tenant.read');
      return repo.listRounds(campaignId);
    },

    listCandidates(campaignId: string, q: CandidateQuery = {}) {
      assertCan(actor, 'tenant.read');
      repo.mustCampaign(campaignId);
      return queryCandidates(currentList(campaignId), q);
    },

    /** Chọn / bỏ chọn người trong danh sách đang duyệt (chuẩn bị cho checkpoint). */
    setApproval(campaignId: string, candidateIds: string[], approved: boolean): number {
      assertCan(actor, 'campaign.write');
      mustStatus(repo.mustCampaign(campaignId), 'LIST_REVIEW', 'chọn người');
      const ids = new Set(candidateIds);
      const targets = currentList(campaignId).filter((c) => ids.has(c.id) && c.approved !== approved);
      tx(deps.db, () => targets.forEach((c) => repo.updateCandidate({ ...c, approved })));
      return targets.length;
    },

    /**
     * Checkpoint "chưa đạt": CHỈ approver. Bắt buộc lý do; giữ người đã chọn, loại người bỏ chọn,
     * research thêm cho đủ số với truy vấn đã chỉnh theo lý do. Giới hạn số vòng theo config tenant.
     */
    async rejectList(campaignId: string, feedback: string): Promise<ResearchOutcome> {
      assertCan(actor, 'checkpoint.approve');
      const c = repo.mustCampaign(campaignId);
      mustStatus(c, 'LIST_REVIEW', 'yêu cầu research lại');
      const cfg = scope.getConfig().config;
      const rounds = repo.listRounds(campaignId);
      const prev = rounds.at(-1)!;
      const all = repo.listCandidates(campaignId);
      const keep = all.filter((x) => x.approved).length;
      const { query, changes } = applyFeedback(prev.query, feedback ?? '');
      const round: ResearchRound = {
        tenantId: actor.tenantId,
        id: newId(),
        campaignId,
        roundNo: prev.roundNo + 1,
        providers: cfg.research.providers,
        query: { ...query, excludeExternalIds: [...new Set(all.map((x) => x.creator.externalId))], limit: Math.max(1, c.plannedContactCount - keep) },
        feedback: feedback?.trim() ?? null,
        status: 'running',
        error: null,
        resultCount: 0,
        createdAt: now().toISOString(),
        finishedAt: null
      };
      tx(deps.db, () => {
        repo.transition(campaignId, 'RESEARCHING', { actorUserId: actor.userId, feedback, researchRounds: rounds.length, maxResearchRounds: cfg.maxResearchRounds });
        checkpoints.record({ campaignId, checkpoint: 'list', decision: 'rejected', actorUserId: actor.userId, actorRoles: actor.roles, note: feedback.trim(), snapshot: { roundNo: prev.roundNo } });
        scope.audit({ actorUserId: actor.userId, action: 'checkpoint.list.reject', targetType: 'campaign', targetId: campaignId, detail: { changes, kept: keep } });
        repo.saveRound(round);
      });
      return executeRound(campaignId, round);
    },

    /** Checkpoint duyệt danh sách: CHỈ approver. Chốt danh sách (snapshot) → BOOKING ở chế độ chạy thử. */
    approveList(campaignId: string) {
      assertCan(actor, 'checkpoint.approve');
      return tx(deps.db, () => {
        const c = repo.mustCampaign(campaignId);
        mustStatus(c, 'LIST_REVIEW', 'duyệt danh sách');
        const approvedIds = currentList(campaignId).filter((x) => x.approved).map((x) => x.id);
        const moved = repo.transition(campaignId, 'BOOKING', { actorUserId: actor.userId, approvedCandidates: approvedIds.length, note: `Duyệt ${approvedIds.length} người` });
        const autoRun = scope.getConfig().config.autoStartOnApproval;
        const saved = repo.saveCampaign({ ...moved, booking: { ...initialBookingState(), autoRun } });
        const decision = checkpoints.record({
          campaignId,
          checkpoint: 'list',
          decision: 'approved',
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          note: null,
          snapshot: { candidateIds: approvedIds, roundNo: repo.listRounds(campaignId).at(-1)?.roundNo }
        });
        scope.audit({ actorUserId: actor.userId, action: 'checkpoint.list.approve', targetType: 'campaign', targetId: campaignId, detail: { approved: approvedIds.length, autoRun } });
        // Tự động: xếp lượt đầu ngay (worker gửi theo rate limit). Engine vẫn kiểm tra lại duyệt trước mỗi tin.
        if (autoRun) kickOff(campaignId);
        return { campaign: saved, decision };
      });
    },

    /** Checkpoint chạy thử → chạy toàn bộ danh sách: CHỈ approver. */
    approveFullRun(campaignId: string) {
      assertCan(actor, 'checkpoint.approve');
      return tx(deps.db, () => {
        const c = repo.mustCampaign(campaignId);
        mustStatus(c, 'BOOKING', 'cho chạy toàn bộ');
        if (!c.booking) throw new StateError('Campaign chưa có trạng thái booking.');
        if (c.booking.mode === 'full') throw new StateError('Campaign đã chạy toàn bộ danh sách.');
        const at = now().toISOString();
        const saved = repo.saveCampaign({ ...c, booking: { ...c.booking, mode: 'full', fullRunApprovedAt: at, fullRunApprovedBy: actor.userId } });
        checkpoints.record({ campaignId, checkpoint: 'full_run', decision: 'approved', actorUserId: actor.userId, actorRoles: actor.roles, note: null, snapshot: null });
        scope.audit({ actorUserId: actor.userId, action: 'checkpoint.full_run.approve', targetType: 'campaign', targetId: campaignId });
        if (saved.booking?.autoRun) kickOff(campaignId);
        return saved;
      });
    },

    checkpoints(campaignId: string) {
      assertCan(actor, 'tenant.read');
      return checkpoints.list(campaignId);
    }
  };
};
