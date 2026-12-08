import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CAMPAIGN_AGENT_CONFIG, resolveConfig } from '../campaignAgent/config';
import {
  applyQuote,
  buildCampaignPlan,
  computeDropStats,
  contactsNeeded,
  isFollowUpDue,
  isNoResponse,
  suggestDropRates
} from '../campaignAgent/dropMath';
import type { Candidate, CandidateStatus } from '../campaignAgent/types';

const cand = (over: Partial<Candidate> = {}): Candidate => ({
  id: 'k', campaignId: 'c1', roundId: 'r1', kolId: 'kol', displayName: 'KOL',
  metrics: { gmv: null, followers: null, conversionRate: null, engagementRate: null, age: null, category: null },
  contact: { tiktokUrl: null, zalo: null, email: null },
  score: 0, approved: true, status: 'contacted', dropReason: null, quotedPrice: null,
  followUpCount: 0, lastContactedAt: '2026-12-01T00:00:00.000Z', ...over
});
const cfg = DEFAULT_CAMPAIGN_AGENT_CONFIG;

test('công thức số cần liên hệ = confirmed / (1 − drop_rate), làm tròn lên', () => {
  assert.equal(contactsNeeded(25, 0.8), 125);
  assert.equal(contactsNeeded(25, 0.75), 100);
  assert.equal(contactsNeeded(20, 0.7), 67); // 66.67 → 67
  assert.equal(contactsNeeded(10, 0), 10);
  assert.throws(() => contactsNeeded(0, 0.7));
  assert.throws(() => contactsNeeded(10, 1));
});

test('plan dùng drop max và cho khoảng confirmed/drop dự kiến', () => {
  const p = buildCampaignPlan(25, 0.7, 0.8);
  assert.equal(p.plannedContactCount, 125);
  assert.deepEqual(p.expectedConfirmed, { min: 25, max: 37 });
  assert.deepEqual(p.expectedDropped, { min: 88, max: 100 });
  assert.throws(() => buildCampaignPlan(25, 0.8, 0.7));
});

test('drop rate là config, không hardcode; config sai bị từ chối', () => {
  assert.equal(resolveConfig({ dropRateMin: 0.6, dropRateMax: 0.65 }).dropRateMax, 0.65);
  assert.throws(() => resolveConfig({ dropRateMin: 0.9, dropRateMax: 0.8 }), /không được lớn hơn/);
  assert.throws(() => resolveConfig({ dropRateMax: 1 }), /\[0, 1\)/);
  assert.throws(() => resolveConfig({ rateLimits: { ...cfg.rateLimits, zalo: { ...cfg.rateLimits.zalo, perDay: 1 } } }), /zalo/);
});

test('no_response chỉ khi hết follow-up VÀ đã chờ đủ N ngày', () => {
  const day3 = new Date('2026-12-04T00:00:00.000Z');
  const day1 = new Date('2026-12-02T00:00:00.000Z');
  assert.equal(isNoResponse(cand({ followUpCount: 2 }), day3, cfg), true);
  assert.equal(isNoResponse(cand({ followUpCount: 2 }), day1, cfg), false); // chưa đủ 2 ngày
  assert.equal(isNoResponse(cand({ followUpCount: 1 }), day3, cfg), false); // còn lượt follow-up
  assert.equal(isNoResponse(cand({ followUpCount: 2, status: 'replied' }), day3, cfg), false);
  assert.equal(isFollowUpDue(cand({ followUpCount: 1 }), day3, cfg), true);
  assert.equal(isFollowUpDue(cand({ followUpCount: 2 }), day3, cfg), false);
});

test('báo giá > ngân sách → over_budget; bằng/thấp hơn → vẫn replied', () => {
  const over = applyQuote(cand({ status: 'replied' }), 3_000_001, 3_000_000);
  assert.equal(over.status, 'over_budget');
  assert.equal(over.dropReason, 'over_budget');
  assert.equal(over.quotedPrice, 3_000_001);
  assert.equal(applyQuote(cand({ status: 'replied' }), 3_000_000, 3_000_000).status, 'replied');
  assert.equal(applyQuote(cand({ status: 'replied' }), 9e9, null).status, 'replied'); // chưa đặt ngân sách
});

test('thống kê drop thực tế và đề xuất drop rate cho campaign sau', () => {
  const mk = (s: CandidateStatus, n: number) => Array.from({ length: n }, () => cand({ status: s }));
  const history = [...mk('confirmed', 10), ...mk('no_response', 25), ...mk('over_budget', 10), ...mk('declined', 5), ...mk('contacted', 7)];
  const stats = computeDropStats(history);
  assert.equal(stats.finished, 50);
  assert.equal(stats.dropRate, 0.8);
  assert.deepEqual(stats.byReason, { no_response: 25, over_budget: 10, declined: 5 });

  const learned = suggestDropRates(history, cfg);
  assert.equal(learned.source, 'history');
  assert.deepEqual([learned.dropRateMin, learned.dropRateMax], [0.75, 0.85]);

  const small = suggestDropRates(mk('confirmed', 3), cfg);
  assert.equal(small.source, 'config');
  assert.equal(small.dropRateMax, cfg.dropRateMax);
});
