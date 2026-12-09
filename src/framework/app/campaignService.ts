import crypto from 'node:crypto';
import { briefPrefillFromDirection, buildBriefQuestions, llmQuestionGenerator, parseBriefAnswers, ruleBasedQuestionGenerator } from '../core/campaign/brief';
import { suggestDropRate } from '../core/campaign/dropMath';
import { newCampaign, retarget } from '../core/campaign/factory';
import { suggestDirections, type DirectionSuggestion, type ProductInfo } from '../core/campaign/directions';
import type { Campaign, CampaignBrief } from '../core/campaign/model';
import { suggestCampaigns } from '../core/campaign/suggest';
import { effectiveTemplates, type CampaignTemplate } from '../core/campaign/templates';
import type { BriefQuestionConfig, TenantConfig } from '../core/config/tenantConfig';
import type { PluginRegistry } from '../core/plugins/registry';
import { assertCan, type TenantContext } from '../core/tenancy/roles';
import { campaignRepo } from '../storage/campaignStore';
import { checkpointRepo } from '../storage/checkpointStore';
import { tx, type Db } from '../storage/db';
import { createPluginContext, type PluginContextDeps } from '../storage/pluginContext';
import { templateRepo } from '../storage/templateStore';
import { tenantScope } from '../storage/tenantStore';

export interface CampaignProgress {
  approved: number;
  contacted: number;
  replied: number;
  confirmed: number;
  noResponse: number;
  overBudget: number;
  declined: number;
  needsHuman: number;
}

export interface AppDeps {
  db: Db;
  registry: PluginRegistry;
  plugin: PluginContextDeps;
  now?: () => Date;
  newId?: () => string;
}

export class StateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StateError';
  }
}

export interface CreateCampaignInput {
  name?: string;
  templateId?: string | null;
  campaignType?: string;
  eventKey?: string | null;
  period?: { start: string; end: string };
  goal?: string;
  targetConfirmed?: number;
  product?: Campaign['product'];
  direction?: Campaign['direction'];
}

const DAY_MS = 86_400_000;

/**
 * Dịch vụ campaign cho MỘT người dùng trong MỘT tenant. Mọi hàm kiểm tra quyền trước,
 * mọi truy cập dữ liệu đi qua repository đã khóa tenant.
 */
export const campaignService = (deps: AppDeps, actor: TenantContext) => {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const repo = campaignRepo(deps.db, actor.tenantId);
  const scope = tenantScope(deps.db, actor.tenantId);
  const tplRepo = templateRepo(deps.db, actor.tenantId);
  const config = (): TenantConfig => scope.getConfig().config;
  const templates = () => effectiveTemplates(tplRepo.list());
  const template = (id: string | null) => (id ? templates().find((t) => t.id === id) ?? null : null);
  const tenantDropRate = (cfg: TenantConfig) => suggestDropRate(repo.finishedCandidates(), cfg);

  const cleanProduct = (p: ProductInfo): ProductInfo => {
    const name = String(p?.name ?? '').trim();
    if (!p || !String(p.id ?? '').trim() || name.length < 2) throw new StateError('Cần chọn sản phẩm (có tên).');
    const price = typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0 ? p.price : null;
    return { id: String(p.id).slice(0, 80), name: name.slice(0, 120), category: String(p.category ?? '').trim().slice(0, 80), price };
  };

  const mustStatus = (c: Campaign, status: Campaign['status'], action: string) => {
    if (c.status !== status) throw new StateError(`Chỉ ${action} khi campaign ở bước ${status} (hiện tại: ${c.status}).`);
  };

  return {
    config,

    // ---------- Template ----------
    listTemplates(): CampaignTemplate[] {
      assertCan(actor, 'tenant.read');
      return templates();
    },
    saveTemplate(t: CampaignTemplate) {
      assertCan(actor, 'tenant.manage');
      return tplRepo.save(t, actor.userId);
    },
    removeTemplate(id: string) {
      assertCan(actor, 'tenant.manage');
      tplRepo.remove(id, actor.userId);
    },

    /**
     * Tiến độ gọn cho thẻ campaign ở màn chính: chỉ đếm người ĐÃ ĐƯỢC DUYỆT vào danh sách.
     * Drop tách rõ: không trả lời / vượt ngân sách (từ chối thẳng tính riêng).
     */
    progress(): Record<string, CampaignProgress> {
      assertCan(actor, 'tenant.read');
      const out: Record<string, CampaignProgress> = {};
      for (const c of repo.listCampaigns()) {
        const approved = repo.listCandidates(c.id).filter((x) => x.approved);
        const count = (...st: string[]) => approved.filter((x) => st.includes(x.status)).length;
        out[c.id] = {
          approved: approved.length,
          contacted: approved.filter((x) => x.status !== 'pending').length,
          replied: count('replied', 'confirmed', 'over_budget', 'declined'),
          confirmed: count('confirmed'),
          noResponse: count('no_response'),
          overBudget: count('over_budget'),
          declined: count('declined'),
          needsHuman: approved.filter((x) => x.needsHuman).length
        };
      }
      return out;
    },

    // ---------- Gợi ý + tạo campaign ----------
    suggestions(lookaheadDays = 45) {
      assertCan(actor, 'tenant.read');
      const cfg = config();
      const existing = new Set(repo.listCampaigns().map((c) => c.eventKey).filter(Boolean));
      return suggestCampaigns(now(), cfg, tenantDropRate(cfg), templates(), lookaheadDays).map((s) => ({ ...s, alreadyCreated: existing.has(s.eventKey) }));
    },

    createCampaign(input: CreateCampaignInput): Campaign {
      assertCan(actor, 'campaign.write');
      const cfg = config();
      const tpl = template(input.templateId ?? null);
      if (input.templateId && !tpl) throw new StateError('Không có template này.');
      const today = now();
      const start = input.period?.start ?? today.toISOString().slice(0, 10);
      const end = input.period?.end ?? new Date(Date.parse(start) + (tpl?.defaults.durationDays ?? 30) * DAY_MS).toISOString().slice(0, 10);
      const c = newCampaign(
        actor.tenantId,
        {
          id: newId(),
          name: input.name ?? tpl?.name ?? '',
          campaignType: input.campaignType ?? tpl?.campaignType ?? 'general',
          templateId: tpl?.id ?? null,
          eventKey: input.eventKey ?? null,
          period: { start, end },
          goal: input.goal ?? tpl?.defaults.goal ?? '',
          targetConfirmed: input.targetConfirmed ?? tpl?.defaults.targetConfirmed ?? 0,
          product: input.product,
          direction: input.direction,
          createdBy: actor.userId
        },
        cfg,
        repo.finishedCandidates(),
        today
      );
      return repo.createCampaign(c);
    },

    /** Gợi ý 2–5 hướng booking cho (tháng, sản phẩm) của công ty này. Chỉ đọc, không tạo gì. */
    directions(month: string, product: ProductInfo): DirectionSuggestion[] {
      assertCan(actor, 'tenant.read');
      return suggestDirections({ tenantId: actor.tenantId, month, product: cleanProduct(product), cfg: config(), templates: templates(), history: repo.finishedCandidates(), campaigns: repo.listCampaigns(), now: now() });
    },

    /**
     * Tạo campaign (SUGGESTED) từ một hướng gợi ý. Con số luôn tính lại ở server, client chỉ được
     * chỉnh nhanh số người cần chốt và ngân sách mỗi người. Chưa duyệt thì chưa gửi gì.
     */
    createFromDirection(input: { month: string; product: ProductInfo; directionId: string; targetConfirmed?: number; budgetPerKolVnd?: number }): Campaign {
      assertCan(actor, 'campaign.write');
      const product = cleanProduct(input.product);
      const d = this.directions(input.month, product).find((x) => x.id === input.directionId);
      if (!d) throw new StateError('Hướng gợi ý này không có cho tháng và sản phẩm đã chọn.');
      if (d.alreadyCreated) throw new StateError('Đã tạo campaign cho hướng này rồi.');
      const budget = input.budgetPerKolVnd ?? d.budget.perKolVnd;
      if (!Number.isFinite(budget) || budget < 0) throw new StateError('Ngân sách mỗi người không hợp lệ.');
      return this.createCampaign({
        name: `${d.title} · ${product.name}`,
        templateId: d.templateId,
        campaignType: d.campaignType,
        eventKey: d.eventKey,
        period: d.period,
        goal: d.goal,
        targetConfirmed: input.targetConfirmed ?? d.targetConfirmed,
        product,
        direction: { id: d.id, title: d.title, reason: d.reason, kolType: d.kolType, collaboration: d.collaboration, budgetPerKolVnd: Math.round(budget) }
      });
    },

    createFromSuggestion(eventKey: string): Campaign {
      const s = this.suggestions(366).find((x) => x.eventKey === eventKey);
      if (!s) throw new StateError('Mốc mùa vụ này không có trong lịch của tenant.');
      if (s.alreadyCreated) throw new StateError('Đã tạo campaign cho mốc này rồi.');
      return this.createCampaign({ name: s.name, templateId: s.templateId, campaignType: s.campaignType, eventKey: s.eventKey, period: s.period, goal: s.goal, targetConfirmed: s.targetConfirmed });
    },

    /** Checkpoint 1 — chỉnh sửa đề xuất (chỉ khi còn SUGGESTED); số cần liên hệ tự tính lại. */
    editSuggestion(campaignId: string, edit: Partial<Pick<Campaign, 'name' | 'goal' | 'period' | 'targetConfirmed'>> & { budgetPerKolVnd?: number }): Campaign {
      assertCan(actor, 'campaign.write');
      const c = repo.mustCampaign(campaignId);
      mustStatus(c, 'SUGGESTED', 'chỉnh sửa đề xuất');
      let next: Campaign = { ...c, ...(edit.name ? { name: edit.name.trim() } : {}), ...(edit.goal !== undefined ? { goal: edit.goal } : {}), ...(edit.period ? { period: edit.period } : {}) };
      if (edit.targetConfirmed !== undefined) next = retarget(next, edit.targetConfirmed);
      if (edit.budgetPerKolVnd !== undefined) {
        if (!next.direction) throw new StateError('Campaign này không có hướng gợi ý để chỉnh ngân sách.');
        if (!Number.isFinite(edit.budgetPerKolVnd) || edit.budgetPerKolVnd < 0) throw new StateError('Ngân sách mỗi người không hợp lệ.');
        next = { ...next, direction: { ...next.direction, budgetPerKolVnd: Math.round(edit.budgetPerKolVnd) } };
      }
      const saved = repo.saveCampaign(next);
      scope.audit({ actorUserId: actor.userId, action: 'campaign.edit', targetType: 'campaign', targetId: campaignId, detail: { fields: Object.keys(edit) } });
      return saved;
    },

    /** Checkpoint 1 — duyệt đề xuất: CHỈ approver. SUGGESTED → APPROVED → BRIEFING. */
    approveSuggestion(campaignId: string): Campaign {
      assertCan(actor, 'checkpoint.approve');
      return tx(deps.db, () => {
        repo.transition(campaignId, 'APPROVED', { actorUserId: actor.userId, note: 'Duyệt đề xuất campaign' });
        checkpointRepo(deps.db, actor.tenantId).record({ campaignId, checkpoint: 'suggestion', decision: 'approved', actorUserId: actor.userId, actorRoles: actor.roles, note: null, snapshot: null });
        return repo.transition(campaignId, 'BRIEFING', { actorUserId: actor.userId });
      });
    },

    // ---------- Brief ----------
    /** Bộ câu hỏi brief (sinh một lần rồi giữ cố định) + câu trả lời điền sẵn từ template / brief đã lưu. */
    async briefQuestions(campaignId: string): Promise<{ questions: BriefQuestionConfig[]; prefill: Record<string, string>; generatedBy: 'llm' | 'rules' | 'saved' }> {
      assertCan(actor, 'tenant.read');
      let c = repo.mustCampaign(campaignId);
      mustStatus(c, 'BRIEFING', 'soạn brief');
      const tpl = template(c.templateId);
      const saved = repo.getBrief(campaignId);
      // Ưu tiên: câu đã lưu > hướng/sản phẩm đã chọn > mẫu template.
      const prefill = { ...(tpl?.briefPrefill ?? {}), ...briefPrefillFromDirection(c), ...(saved?.answers ?? {}) };
      const cfg = config();
      if (cfg.defaultBudgetPerKolVnd != null && !prefill.budgetPerKolMax) prefill.budgetPerKolMax = String(cfg.defaultBudgetPerKolVnd);
      if (c.briefQuestions) return { questions: c.briefQuestions, prefill, generatedBy: 'saved' };

      const llm = cfg.llm.provider ? deps.registry.get('llm', cfg.llm.provider) : null;
      const generator = llm
        ? llmQuestionGenerator((prompt) => llm.generate(createPluginContext(deps.plugin, actor.tenantId, llm.id, cfg), { prompt, json: true }))
        : ruleBasedQuestionGenerator;
      const { questions, generatedBy } = await buildBriefQuestions(c, cfg, tpl, generator);
      c = repo.mustCampaign(campaignId);
      if (!c.briefQuestions) repo.saveCampaign({ ...c, briefQuestions: questions });
      return { questions: c.briefQuestions ?? questions, prefill, generatedBy };
    },

    /** Lưu brief: kiểm tra từng câu, lỗi trả theo id câu hỏi. Chưa chuyển sang research (bước sau). */
    async submitBrief(campaignId: string, rawAnswers: Record<string, unknown>): Promise<{ ok: true; brief: CampaignBrief } | { ok: false; errors: Record<string, string> }> {
      assertCan(actor, 'campaign.write');
      const { questions } = await this.briefQuestions(campaignId);
      const parsed = parseBriefAnswers(questions, rawAnswers, config());
      if (!parsed.ok) return parsed;
      const brief: CampaignBrief = {
        tenantId: actor.tenantId,
        campaignId,
        answers: parsed.answers,
        criteria: parsed.criteria,
        updatedAt: now().toISOString(),
        updatedBy: actor.userId
      };
      repo.saveBrief(brief);
      scope.audit({ actorUserId: actor.userId, action: 'brief.save', targetType: 'campaign', targetId: campaignId });
      return { ok: true, brief };
    },

    getCampaign(campaignId: string) {
      assertCan(actor, 'tenant.read');
      const c = repo.mustCampaign(campaignId);
      return { campaign: c, history: repo.history(campaignId), brief: repo.getBrief(campaignId) };
    },
    listCampaigns() {
      assertCan(actor, 'tenant.read');
      return repo.listCampaigns();
    }
  };
};

export type CampaignService = ReturnType<typeof campaignService>;
