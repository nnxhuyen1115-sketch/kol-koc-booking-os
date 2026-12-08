import type { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createKalodataApiAdapter, AdapterError } from '../src/services/campaignAgent/adapters/kalodata';
import { generateBriefQuestions, parseBriefAnswers } from '../src/services/campaignAgent/brief';
import { resolveConfig } from '../src/services/campaignAgent/config';
import { runResearchRound } from '../src/services/campaignAgent/research';
import { approveList, currentCandidates, setApproval } from '../src/services/campaignAgent/review';
import { createCampaignAgentStore, type StoreIO } from '../src/services/campaignAgent/store';
import { approveSuggestion, createSuggestedCampaign, editSuggestion, suggestCampaigns } from '../src/services/campaignAgent/suggest';

/** Ghi file tạm rồi rename để không bao giờ để lại file JSON ghi dở (resume an toàn). */
const fileStoreIO = (file: string): StoreIO => ({
  read: () => {
    try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
  },
  write: (content) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, content, { mode: 0o600 });
    fs.renameSync(tmp, file);
  }
});

const readConfigOverride = () => {
  const n = (v?: string) => (v == null || v === '' ? undefined : Number(v));
  const override: Record<string, number> = {};
  const map: Record<string, string> = {
    CAMPAIGN_AGENT_DROP_RATE_MIN: 'dropRateMin',
    CAMPAIGN_AGENT_DROP_RATE_MAX: 'dropRateMax',
    CAMPAIGN_AGENT_MAX_RESEARCH_ROUNDS: 'maxResearchRounds',
    CAMPAIGN_AGENT_TRIAL_SIZE: 'trialSize'
  };
  for (const [env, key] of Object.entries(map)) {
    const v = n(process.env[env]);
    if (v != null && Number.isFinite(v)) override[key] = v;
  }
  return override;
};

export const registerCampaignAgentRoutes = (app: Express, dataDir: string) => {
  const store = createCampaignAgentStore(fileStoreIO(path.join(dataDir, 'campaign-agent.json')));
  const config = resolveConfig(readConfigOverride());
  const deps = { store, config };
  const kalodata = () => createKalodataApiAdapter(process.env.KALODATA_API_KEY?.trim() ?? '', fetch as any);
  const newId = () => `camp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const handle = (fn: (req: Request, res: Response) => unknown | Promise<unknown>) => async (req: Request, res: Response) => {
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.json(out);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Lỗi không xác định.';
      const status = error instanceof AdapterError ? 502 : 400;
      console.error('[campaign-agent]', message);
      res.status(status).json({ message, source: error instanceof AdapterError ? error.source : undefined });
    }
  };

  const view = (id: string) => {
    const campaign = store.getCampaign(id);
    if (!campaign) throw new Error('Không tìm thấy campaign.');
    return {
      campaign,
      brief: store.getBrief(id),
      rounds: store.listRounds(id),
      candidates: currentCandidates(deps, id),
      config: { maxResearchRounds: config.maxResearchRounds }
    };
  };

  app.get('/api/campaign-agent/suggestions', handle(() => {
    const existing = new Set(store.listCampaigns().map((c) => c.name));
    return suggestCampaigns(new Date(), config).filter((s) => !existing.has(s.name));
  }));

  app.get('/api/campaign-agent/campaigns', handle(() =>
    store.listCampaigns().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))));

  app.post('/api/campaign-agent/campaigns', handle((req) => {
    const suggestion = suggestCampaigns(new Date(), config).find((s) => s.eventKey === req.body?.eventKey);
    if (!suggestion) throw new Error('Đề xuất không còn hợp lệ.');
    const campaign = createSuggestedCampaign(suggestion, newId());
    store.saveCampaign(campaign);
    return view(campaign.id);
  }));

  app.get('/api/campaign-agent/campaigns/:id', handle((req) => view(req.params.id)));

  app.patch('/api/campaign-agent/campaigns/:id', handle((req) => {
    const c = store.getCampaign(req.params.id);
    if (!c) throw new Error('Không tìm thấy campaign.');
    const { name, goal, targetConfirmed, dropRateMin, dropRateMax } = req.body ?? {};
    const edit = Object.fromEntries(Object.entries({ name, goal, targetConfirmed, dropRateMin, dropRateMax }).filter(([, v]) => v !== undefined));
    store.saveCampaign(editSuggestion(c, edit));
    return view(c.id);
  }));

  app.post('/api/campaign-agent/campaigns/:id/approve', handle((req) => {
    const c = store.getCampaign(req.params.id);
    if (!c) throw new Error('Không tìm thấy campaign.');
    store.saveCampaign(approveSuggestion(c));
    return view(c.id);
  }));

  app.get('/api/campaign-agent/campaigns/:id/brief-questions', handle(async (req) => {
    const c = store.getCampaign(req.params.id);
    if (!c) throw new Error('Không tìm thấy campaign.');
    return generateBriefQuestions(c);
  }));

  app.post('/api/campaign-agent/campaigns/:id/brief', handle(async (req, res) => {
    const c = store.getCampaign(req.params.id);
    if (!c) throw new Error('Không tìm thấy campaign.');
    if (c.status !== 'BRIEFING') throw new Error('Campaign không ở bước brief.');
    const questions = await generateBriefQuestions(c);
    const { brief, errors } = parseBriefAnswers(c.id, questions, req.body?.answers ?? {});
    if (!brief) return res.status(422).json({ message: 'Brief chưa hợp lệ.', errors });
    store.saveBrief(brief);
    await runResearchRound({ ...deps, kalodata: kalodata() }, c.id);
    return view(c.id);
  }));

  // Resume khi vòng research trước lỗi (campaign kẹt ở RESEARCHING).
  app.post('/api/campaign-agent/campaigns/:id/research', handle(async (req) => {
    await runResearchRound({ ...deps, kalodata: kalodata() }, req.params.id);
    return view(req.params.id);
  }));

  app.post('/api/campaign-agent/campaigns/:id/candidates/approval', handle((req) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    setApproval(deps, req.params.id, ids, Boolean(req.body?.approved));
    return view(req.params.id);
  }));

  app.post('/api/campaign-agent/campaigns/:id/reject-list', handle(async (req) => {
    const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim() : '';
    await runResearchRound({ ...deps, kalodata: kalodata() }, req.params.id, feedback);
    return view(req.params.id);
  }));

  app.post('/api/campaign-agent/campaigns/:id/approve-list', handle((req) => {
    approveList(deps, req.params.id);
    return view(req.params.id);
  }));
};
