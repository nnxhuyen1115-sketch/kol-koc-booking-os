import type { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';
import { createKalodataApiAdapter, AdapterError } from '../src/services/campaignAgent/adapters/kalodata';
import { approveFullRun, clearChannelBlock, initialBookingState, runBookingTick, type TickReport } from '../src/services/campaignAgent/booking';
import { computeDropStats } from '../src/services/campaignAgent/dropMath';
import type { Channel } from '../src/services/campaignAgent/types';
import { createBrowserChannelAdapter, createLoginManager } from './adapters/browserChannels';
import { createGmailAdapter } from './adapters/gmailAdapter';
import { createSessionVault, parseSessionKey } from './adapters/sessionVault';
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

  // ---- Kênh liên hệ ----
  const vault = createSessionVault(path.join(dataDir, 'sessions'), parseSessionKey(process.env.CAMPAIGN_AGENT_SESSION_KEY));
  const launch = () => chromium.launch({ channel: 'chrome', headless: process.env.CAMPAIGN_AGENT_HEADLESS === '1' });
  const login = createLoginManager({ vault, launch });
  const gmailTokenFile = path.join(dataDir, 'gmail-oauth.json');
  const gmail = () => createGmailAdapter({
    readToken: () => { try { return JSON.parse(fs.readFileSync(gmailTokenFile, 'utf8')); } catch { return null; } },
    clientId: process.env.GOOGLE_CLIENT_ID?.trim(),
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim(),
    fetch: fetch as any
  });
  const browserChannel = (ch: 'zalo' | 'tiktok') => (ch === 'zalo' || ch === 'tiktok') ? ch : (() => { throw new Error('Kênh không hỗ trợ đăng nhập trình duyệt.'); })();

  // ---- Chạy booking nền: một lượt / campaign tại một thời điểm ----
  const running = new Set<string>();
  const lastTick = new Map<string, { at: string; report?: TickReport; error?: string }>();
  const startTick = (id: string) => {
    if (running.has(id)) return false;
    running.add(id);
    const zalo = createBrowserChannelAdapter('zalo', { vault, launch });
    const tiktok = createBrowserChannelAdapter('tiktok', { vault, launch });
    runBookingTick({ ...deps, adapters: { zalo, tiktok, gmail: gmail() }, sender: process.env.CAMPAIGN_AGENT_SENDER_NAME?.trim() || undefined }, id)
      .then((report) => lastTick.set(id, { at: new Date().toISOString(), report }))
      .catch((e) => {
        lastTick.set(id, { at: new Date().toISOString(), error: e?.message ?? String(e) });
        console.error('[campaign-agent] booking tick', e?.message ?? e);
      })
      .finally(async () => {
        await Promise.allSettled([zalo.close(), tiktok.close()]);
        running.delete(id);
      });
    return true;
  };
  const autoMinutes = Number(process.env.CAMPAIGN_AGENT_AUTO_INTERVAL_MIN || 15);
  setInterval(() => {
    for (const c of store.listCampaigns()) if (c.status === 'BOOKING' && c.booking?.autoRun) startTick(c.id);
  }, Math.max(5, autoMinutes) * 60_000).unref();

  const view = (id: string) => {
    const campaign = store.getCampaign(id);
    if (!campaign) throw new Error('Không tìm thấy campaign.');
    return {
      campaign,
      brief: store.getBrief(id),
      rounds: store.listRounds(id),
      candidates: currentCandidates(deps, id),
      attempts: store.listAttempts(id).map(({ message, ...a }) => a),
      dropStats: computeDropStats(currentCandidates(deps, id).filter((c) => c.approved)),
      running: running.has(id),
      lastTick: lastTick.get(id) ?? null,
      config: { maxResearchRounds: config.maxResearchRounds, trialSize: config.trialSize, channelPriority: config.channelPriority }
    };
  };

  app.get('/api/campaign-agent/channels', handle(async () => ({
    sessionKeyConfigured: vault.configured,
    zalo: { hasSession: vault.has('zalo') },
    tiktok: { hasSession: vault.has('tiktok') },
    gmail: await gmail().checkSession()
  })));
  app.post('/api/campaign-agent/channels/:ch/login/start', handle(async (req) => {
    await login.start(browserChannel(req.params.ch as any));
    return { started: true };
  }));
  app.post('/api/campaign-agent/channels/:ch/login/finish', handle(async (req) => login.finish(browserChannel(req.params.ch as any))));
  app.post('/api/campaign-agent/channels/:ch/login/cancel', handle(async (req) => {
    await login.cancel(browserChannel(req.params.ch as any));
    return { cancelled: true };
  }));

  app.post('/api/campaign-agent/campaigns/:id/booking/tick', handle((req) => {
    const c = store.getCampaign(req.params.id);
    if (c?.status !== 'BOOKING') throw new Error('Danh sách chưa được duyệt, không gửi tin.');
    startTick(req.params.id);
    return view(req.params.id);
  }));
  app.post('/api/campaign-agent/campaigns/:id/booking/full-run', handle((req) => {
    approveFullRun(deps, req.params.id);
    return view(req.params.id);
  }));
  app.post('/api/campaign-agent/campaigns/:id/booking/auto', handle((req) => {
    const c = store.getCampaign(req.params.id);
    if (c?.status !== 'BOOKING') throw new Error('Campaign không ở bước booking.');
    store.saveCampaign({ ...c, booking: { ...(c.booking ?? initialBookingState()), autoRun: Boolean(req.body?.enabled) } });
    return view(req.params.id);
  }));
  app.post('/api/campaign-agent/campaigns/:id/booking/channels/:ch/clear', handle((req) => {
    clearChannelBlock(deps, req.params.id, req.params.ch as Channel);
    return view(req.params.id);
  }));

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
