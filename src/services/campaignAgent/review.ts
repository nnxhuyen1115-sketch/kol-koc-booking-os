import type { AgentDeps } from './research';
import { latestRound } from './research';
import { transition } from './stateMachine';
import type { Campaign, Candidate } from './types';

export type CandidateSortKey = 'score' | 'gmv' | 'followers' | 'conversionRate' | 'displayName';

export interface CandidateQuery {
  search?: string;
  minScore?: number;
  minGmv?: number;
  onlyApproved?: boolean;
  sortBy?: CandidateSortKey;
  dir?: 'asc' | 'desc';
}

/** Lọc/sắp xếp cho bảng duyệt danh sách (checkpoint 2). */
export const queryCandidates = (list: Candidate[], q: CandidateQuery = {}): Candidate[] => {
  const term = q.search?.trim().toLowerCase();
  const val = (c: Candidate): number | string =>
    q.sortBy === 'displayName' ? c.displayName.toLowerCase()
      : q.sortBy === 'gmv' ? c.metrics.gmv ?? -1
      : q.sortBy === 'followers' ? c.metrics.followers ?? -1
      : q.sortBy === 'conversionRate' ? c.metrics.conversionRate ?? -1
      : c.score;
  const dir = q.dir === 'asc' ? 1 : -1;
  return list
    .filter((c) => !term || c.displayName.toLowerCase().includes(term) || c.kolId.toLowerCase().includes(term))
    .filter((c) => q.minScore == null || c.score >= q.minScore)
    .filter((c) => q.minGmv == null || (c.metrics.gmv ?? 0) >= q.minGmv)
    .filter((c) => !q.onlyApproved || c.approved)
    .sort((a, b) => (val(a) > val(b) ? dir : val(a) < val(b) ? -dir : 0));
};

const requireReview = (deps: AgentDeps, campaignId: string): Campaign => {
  const c = deps.store.getCampaign(campaignId);
  if (!c) throw new Error('Không tìm thấy campaign.');
  if (c.status !== 'LIST_REVIEW') throw new Error('Campaign không ở bước duyệt danh sách.');
  return c;
};

/** Danh sách đang duyệt = các candidate của vòng research mới nhất. */
export const currentCandidates = (deps: AgentDeps, campaignId: string): Candidate[] => {
  const round = latestRound(deps.store, campaignId);
  return round ? deps.store.listCandidates(campaignId, round.id) : [];
};

/** Bỏ chọn / chọn lại từng người. */
export const setApproval = (deps: AgentDeps, campaignId: string, candidateIds: string[], approved: boolean) => {
  requireReview(deps, campaignId);
  const ids = new Set(candidateIds);
  const updated = currentCandidates(deps, campaignId).filter((c) => ids.has(c.id)).map((c) => ({ ...c, approved }));
  deps.store.saveCandidates(updated);
  return updated.length;
};

/** Checkpoint 2 – "Duyệt": chỉ người được chọn mới đi tiếp sang booking. */
export const approveList = (deps: AgentDeps, campaignId: string): Campaign => {
  const campaign = requireReview(deps, campaignId);
  const approved = currentCandidates(deps, campaignId).filter((c) => c.approved).length;
  const next = transition(campaign, 'BOOKING', {
    approvedCandidates: approved,
    now: deps.now?.() ?? new Date().toISOString(),
    note: `User duyệt ${approved} người`
  });
  deps.store.saveCampaign(next);
  return next;
};
