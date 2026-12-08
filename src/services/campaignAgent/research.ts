import type { KalodataAdapter, KalodataCreator } from './adapters/kalodata';
import { briefToFilters, parseVndAmount } from './brief';
import type { CampaignAgentConfig } from './config';
import { transition } from './stateMachine';
import type { CampaignAgentStore } from './store';
import type { CampaignBrief, Candidate, ResearchFilters, ResearchRound } from './types';

export interface AgentDeps {
  store: CampaignAgentStore;
  config: CampaignAgentConfig;
  now?: () => string;
  newId?: (prefix: string) => string;
}

const defaultId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Điểm phù hợp 0–100; chỉ số nào thiếu thì bỏ qua và chuẩn hóa theo phần có dữ liệu. */
export const scoreCreator = (c: KalodataCreator, brief: CampaignBrief): number => {
  const parts: Array<[number, number | null]> = [];
  const cat = brief.category?.toLowerCase();
  const ccat = c.metrics.category?.toLowerCase();
  parts.push([25, cat && ccat ? (ccat.includes(cat) || cat.includes(ccat) ? 1 : 0.2) : null]);
  const gmv = c.metrics.gmv;
  parts.push([30, gmv == null ? null : brief.gmvMin ? Math.min(1, gmv / (brief.gmvMin * 2)) : Math.min(1, gmv / 500_000_000)]);
  parts.push([15, c.metrics.followers == null ? null : Math.min(1, c.metrics.followers / 200_000)]);
  parts.push([15, c.metrics.conversionRate == null ? null : Math.min(1, c.metrics.conversionRate / 5)]);
  parts.push([10, c.metrics.engagementRate == null ? null : Math.min(1, c.metrics.engagementRate / 8)]);
  const age = c.metrics.age;
  parts.push([5, age == null || !brief.ageRange ? null : age >= brief.ageRange.min && age <= brief.ageRange.max ? 1 : 0]);
  const avail = parts.filter(([, v]) => v != null);
  const weight = avail.reduce((s, [w]) => s + w, 0);
  if (!weight) return 0;
  return Math.round((avail.reduce((s, [w, v]) => s + w * (v as number), 0) / weight) * 100);
};

/** Tiêu chí cứng: không đạt thì loại. Tuổi chỉ lọc khi biết tuổi (Kalodata thường không có). */
export const passesFilters = (c: KalodataCreator, f: ResearchFilters): boolean => {
  if (f.excludeKolIds?.includes(c.kolId)) return false;
  if (f.gmvMin != null && (c.metrics.gmv == null || c.metrics.gmv < f.gmvMin)) return false;
  if (f.followersMin != null && (c.metrics.followers ?? 0) < f.followersMin) return false;
  if (f.engagementMin != null && (c.metrics.engagementRate ?? 0) < f.engagementMin) return false;
  if (f.ageRange && c.metrics.age != null && (c.metrics.age < f.ageRange.min || c.metrics.age > f.ageRange.max)) return false;
  return true;
};

/** Đọc phản hồi "chưa đạt" thành thay đổi bộ lọc: GMV, follower, tương tác, tuổi, ngành hàng. */
export const applyFeedback = (filters: ResearchFilters, feedback: string): ResearchFilters => {
  const f = { ...filters };
  const s = feedback.toLowerCase();
  const amount = (re: RegExp) => {
    const m = s.match(re);
    return m ? parseVndAmount(m[1]) : null;
  };
  const gmv = amount(/gmv\s*(?:>=|≥|>|tối thiểu|từ|trên)?\s*([\d.,]+\s*(?:k|tr|triệu|m|tỷ)?)/);
  if (gmv != null) f.gmvMin = gmv;
  const fol = amount(/(?:follower|follow|người theo dõi)s?\s*(?:>=|≥|>|tối thiểu|từ|trên)?\s*([\d.,]+\s*(?:k|tr|triệu|m)?)/);
  if (fol != null) f.followersMin = fol;
  const eng = s.match(/(?:tương tác|engagement)\s*(?:>=|≥|>|từ|trên)?\s*([\d.,]+)\s*%?/);
  if (eng) f.engagementMin = Number(eng[1].replace(',', '.'));
  const age = s.match(/tuổi\s*(\d{1,2})\s*(?:-|–|đến)\s*(\d{1,2})/);
  if (age) f.ageRange = { min: Number(age[1]), max: Number(age[2]) };
  const cat = feedback.match(/(?:ngành|ngành hàng|category)\s*[:=]?\s*([^,;.]+)/i);
  if (cat) f.category = cat[1].trim();
  return f;
};

export interface ResearchResult {
  round: ResearchRound;
  candidates: Candidate[];
  /** Số người còn thiếu so với số cần liên hệ. */
  shortfall: number;
}

const latestRound = (store: CampaignAgentStore, campaignId: string) => store.listRounds(campaignId).at(-1) ?? null;

/**
 * Chạy một vòng research. Gọi được ở 3 tình huống:
 * - BRIEFING: vòng đầu (sau khi lưu brief)
 * - LIST_REVIEW + feedback: user bấm "chưa đạt"
 * - RESEARCHING: resume sau khi vòng trước lỗi giữa chừng
 * Trạng thái được lưu TRƯỚC khi gọi Kalodata để lỗi vẫn resume được.
 */
export const runResearchRound = async (
  deps: AgentDeps & { kalodata: KalodataAdapter },
  campaignId: string,
  feedback?: string
): Promise<ResearchResult> => {
  const { store, config } = deps;
  const now = deps.now ?? (() => new Date().toISOString());
  const newId = deps.newId ?? defaultId;
  let campaign = store.getCampaign(campaignId);
  if (!campaign) throw new Error('Không tìm thấy campaign.');
  const brief = store.getBrief(campaignId);
  if (!brief) throw new Error('Chưa có brief, không thể research.');

  const rounds = store.listRounds(campaignId);
  const prev = rounds.at(-1) ?? null;
  if (campaign.status === 'BRIEFING') {
    campaign = transition(campaign, 'RESEARCHING', { now: now(), note: 'Bắt đầu research vòng 1' });
  } else if (campaign.status === 'LIST_REVIEW') {
    campaign = transition(campaign, 'RESEARCHING', {
      now: now(), feedback, researchRounds: rounds.length, maxResearchRounds: config.maxResearchRounds
    });
  } else if (campaign.status !== 'RESEARCHING') {
    throw new Error(`Không research được khi campaign đang ở ${campaign.status}.`);
  }
  store.saveCampaign(campaign);

  // Feedback dùng cho vòng này: tham số mới, hoặc note "chưa đạt" đã lưu nếu đang resume.
  const lastEvent = campaign.history.at(-1);
  const effectiveFeedback = feedback ?? (prev && lastEvent?.from === 'LIST_REVIEW' ? lastEvent.note : undefined) ?? null;

  let filters: ResearchFilters = prev ? { ...prev.filters } : briefToFilters(brief, campaign.plannedContactCount);
  filters.limit = campaign.plannedContactCount;
  if (prev && effectiveFeedback) {
    filters = applyFeedback(filters, effectiveFeedback);
    const rejected = store.listCandidates(campaignId, prev.id).filter((c) => !c.approved).map((c) => c.kolId);
    filters.excludeKolIds = [...new Set([...(prev.filters.excludeKolIds ?? []), ...rejected])];
  }

  const found = await deps.kalodata.searchCreators(filters);

  const seen = new Set<string>();
  const ranked = found
    .filter((c) => (seen.has(c.kolId) ? false : (seen.add(c.kolId), true)))
    .filter((c) => passesFilters(c, filters))
    .map((c) => ({ c, score: scoreCreator(c, brief) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, campaign.plannedContactCount);

  const round: ResearchRound = {
    id: newId('round'),
    campaignId,
    roundNo: rounds.length + 1,
    filters,
    feedback: prev ? effectiveFeedback : null,
    createdAt: now()
  };
  const candidates: Candidate[] = ranked.map(({ c, score }) => ({
    id: newId('cand'),
    campaignId,
    roundId: round.id,
    kolId: c.kolId,
    displayName: c.displayName,
    metrics: c.metrics,
    contact: c.contact,
    score,
    approved: true,
    status: 'pending',
    dropReason: null,
    quotedPrice: null,
    followUpCount: 0,
    lastContactedAt: null
  }));

  store.addRound(round);
  store.saveCandidates(candidates);
  const shortfall = Math.max(0, campaign.plannedContactCount - candidates.length);
  campaign = transition(campaign, 'LIST_REVIEW', {
    now: now(),
    note: `Vòng ${round.roundNo}: ${candidates.length}/${campaign.plannedContactCount} người${shortfall ? `, thiếu ${shortfall}` : ''}`
  });
  store.saveCampaign(campaign);
  return { round, candidates, shortfall };
};

export { latestRound };
