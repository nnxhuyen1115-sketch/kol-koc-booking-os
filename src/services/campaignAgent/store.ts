import type { BookingAttempt, Campaign, CampaignBrief, Candidate, ResearchRound } from './types';

/** Toàn bộ dữ liệu agent; server lưu thành một file JSON trong .data/ (đã gitignore). */
export interface CampaignAgentData {
  version: 1;
  campaigns: Campaign[];
  briefs: CampaignBrief[];
  rounds: ResearchRound[];
  candidates: Candidate[];
  attempts: BookingAttempt[];
}

/** Lớp IO tách riêng để test dùng bộ nhớ, server dùng file. */
export interface StoreIO {
  read(): string | null;
  write(content: string): void;
}

const empty = (): CampaignAgentData => ({ version: 1, campaigns: [], briefs: [], rounds: [], candidates: [], attempts: [] });

const upsert = <T>(list: T[], item: T, same: (a: T) => boolean): T[] => {
  const idx = list.findIndex(same);
  if (idx === -1) return [...list, item];
  const next = list.slice();
  next[idx] = item;
  return next;
};

export const createCampaignAgentStore = (io: StoreIO) => {
  const load = (): CampaignAgentData => {
    const raw = io.read();
    if (!raw) return empty();
    try {
      const parsed = JSON.parse(raw);
      return parsed?.version === 1 ? { ...empty(), ...parsed } : empty();
    } catch {
      throw new Error('File dữ liệu campaign agent bị hỏng, không ghi đè để tránh mất dữ liệu.');
    }
  };
  const mutate = (fn: (d: CampaignAgentData) => CampaignAgentData) => io.write(JSON.stringify(fn(load()), null, 2));

  return {
    load,
    getCampaign: (id: string) => load().campaigns.find((c) => c.id === id) ?? null,
    listCampaigns: () => load().campaigns,
    saveCampaign: (c: Campaign) => mutate((d) => ({ ...d, campaigns: upsert(d.campaigns, c, (x) => x.id === c.id) })),

    getBrief: (campaignId: string) => load().briefs.find((b) => b.campaignId === campaignId) ?? null,
    saveBrief: (b: CampaignBrief) =>
      mutate((d) => ({ ...d, briefs: upsert(d.briefs, b, (x) => x.campaignId === b.campaignId) })),

    listRounds: (campaignId: string) =>
      load().rounds.filter((r) => r.campaignId === campaignId).sort((a, b) => a.roundNo - b.roundNo),
    addRound: (r: ResearchRound) => mutate((d) => ({ ...d, rounds: [...d.rounds, r] })),

    listCandidates: (campaignId: string, roundId?: string) =>
      load().candidates.filter((c) => c.campaignId === campaignId && (!roundId || c.roundId === roundId)),
    saveCandidates: (items: Candidate[]) =>
      mutate((d) => ({ ...d, candidates: items.reduce((acc, c) => upsert(acc, c, (x) => x.id === c.id), d.candidates) })),

    listAttempts: (campaignId: string) => load().attempts.filter((a) => a.campaignId === campaignId),
    findAttemptByKey: (key: string) => load().attempts.find((a) => a.idempotencyKey === key) ?? null,
    saveAttempt: (a: BookingAttempt) => mutate((d) => ({ ...d, attempts: upsert(d.attempts, a, (x) => x.id === a.id) }))
  };
};

export type CampaignAgentStore = ReturnType<typeof createCampaignAgentStore>;

export const memoryStoreIO = (): StoreIO => {
  let content: string | null = null;
  return { read: () => content, write: (c) => { content = c; } };
};
