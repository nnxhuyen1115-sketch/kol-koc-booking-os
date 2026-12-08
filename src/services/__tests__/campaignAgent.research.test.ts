import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AdapterError,
  createKalodataApiAdapter,
  createMockKalodataAdapter,
  type KalodataCreator
} from '../campaignAgent/adapters/kalodata';
import { resolveConfig } from '../campaignAgent/config';
import { applyFeedback, runResearchRound, scoreCreator } from '../campaignAgent/research';
import { approveList, currentCandidates, queryCandidates, setApproval } from '../campaignAgent/review';
import { createCampaignAgentStore, memoryStoreIO } from '../campaignAgent/store';
import type { Campaign, CampaignBrief } from '../campaignAgent/types';

const kol = (i: number, gmvTr: number, over: Partial<KalodataCreator['metrics']> = {}): KalodataCreator => ({
  kolId: `k${i}`,
  handle: `koc${i}`,
  displayName: `KOC ${i}`,
  metrics: { gmv: gmvTr * 1e6, followers: 10_000 * i, conversionRate: 2, engagementRate: 5, age: null, category: 'Balo du lịch', ...over },
  contact: { tiktokUrl: `https://www.tiktok.com/@koc${i}`, zalo: null, email: null }
});
// 30 KOC, GMV 10tr..300tr
const dataset = Array.from({ length: 30 }, (_, i) => kol(i + 1, (i + 1) * 10));

const brief: CampaignBrief = {
  campaignId: 'c1', ageRange: { min: 18, max: 30 }, gmvMin: 100_000_000, gmvWindowDays: 30,
  category: 'Balo du lịch', budgetPerKolMax: 3_000_000, collaborationTypes: ['commission'], extraAnswers: {}, updatedAt: ''
};

const setup = (planned = 10, cfg = resolveConfig({ maxResearchRounds: 2 })) => {
  const store = createCampaignAgentStore(memoryStoreIO());
  const campaign: Campaign = {
    id: 'c1', name: '12.12', period: { start: '2026-12-01', end: '2026-12-19' }, goal: 'x',
    targetConfirmed: 2, dropRateMin: 0.7, dropRateMax: 0.8, plannedContactCount: planned,
    status: 'BRIEFING', history: [], createdAt: '', updatedAt: ''
  };
  store.saveCampaign(campaign);
  store.saveBrief(brief);
  let n = 0;
  return { store, deps: { store, config: cfg, newId: (p: string) => `${p}-${++n}` } };
};

test('chấm điểm: GMV cao hơn → điểm cao hơn; chỉ số thiếu không bị tính 0', () => {
  assert.ok(scoreCreator(kol(1, 300), brief) > scoreCreator(kol(2, 110), brief));
  const sparse = kol(3, 200, { followers: null, conversionRate: null, engagementRate: null });
  assert.ok(scoreCreator(sparse, brief) >= 90);
});

test('vòng 1: lọc GMV ≥ brief, xếp hạng giảm dần, đủ số cần liên hệ, sang LIST_REVIEW', async () => {
  const { store, deps } = setup(10);
  const kalodata = createMockKalodataAdapter(dataset);
  const r = await runResearchRound({ ...deps, kalodata }, 'c1');
  assert.equal(r.candidates.length, 10);
  assert.equal(r.shortfall, 0);
  assert.ok(r.candidates.every((c) => (c.metrics.gmv ?? 0) >= 100_000_000));
  assert.deepEqual(r.candidates.map((c) => c.score), [...r.candidates.map((c) => c.score)].sort((a, b) => b - a));
  assert.equal(store.getCampaign('c1')?.status, 'LIST_REVIEW');
  assert.equal(kalodata.calls[0].gmvMin, 100_000_000);
});

test('không đủ người thì báo shortfall', async () => {
  const { deps } = setup(40);
  const r = await runResearchRound({ ...deps, kalodata: createMockKalodataAdapter(dataset) }, 'c1');
  assert.equal(r.candidates.length, 21); // GMV 100tr..300tr
  assert.equal(r.shortfall, 19);
});

test('"chưa đạt": research lại với filter mới, loại người đã bỏ chọn, lưu lịch sử vòng, giới hạn số vòng', async () => {
  const { store, deps } = setup(5);
  const kalodata = createMockKalodataAdapter(dataset);
  const r1 = await runResearchRound({ ...deps, kalodata }, 'c1');
  setApproval(deps, 'c1', [r1.candidates[0].id], false);
  const dropped = r1.candidates[0].kolId;

  const r2 = await runResearchRound({ ...deps, kalodata }, 'c1', 'Cần GMV ≥ 250tr, follower ≥ 50k');
  assert.equal(r2.round.roundNo, 2);
  assert.equal(r2.round.feedback, 'Cần GMV ≥ 250tr, follower ≥ 50k');
  assert.equal(r2.round.filters.gmvMin, 250_000_000);
  assert.equal(r2.round.filters.followersMin, 50_000);
  assert.ok(!r2.candidates.some((c) => c.kolId === dropped));
  assert.ok(r2.candidates.every((c) => (c.metrics.gmv ?? 0) >= 250_000_000));
  assert.deepEqual(store.listRounds('c1').map((x) => x.roundNo), [1, 2]);
  assert.deepEqual(currentCandidates(deps, 'c1').map((c) => c.id), r2.candidates.map((c) => c.id));

  await assert.rejects(runResearchRound({ ...deps, kalodata }, 'c1', 'thêm nữa'), /tối đa 2 vòng/);
});

test('Kalodata lỗi giữa chừng: trạng thái RESEARCHING được lưu, gọi lại thì resume đúng feedback', async () => {
  const { store, deps } = setup(5);
  const kalodata = createMockKalodataAdapter(dataset);
  await runResearchRound({ ...deps, kalodata }, 'c1');
  const flaky = createMockKalodataAdapter(dataset, { failTimes: 1 });
  await assert.rejects(runResearchRound({ ...deps, kalodata: flaky }, 'c1', 'GMV ≥ 280tr'), AdapterError);
  assert.equal(store.getCampaign('c1')?.status, 'RESEARCHING');
  const resumed = await runResearchRound({ ...deps, kalodata: flaky }, 'c1');
  assert.equal(resumed.round.filters.gmvMin, 280_000_000);
  assert.equal(resumed.round.feedback, 'GMV ≥ 280tr');
});

test('checkpoint 2: lọc/sắp xếp bảng; duyệt chỉ khi còn ít nhất 1 người được chọn', async () => {
  const { store, deps } = setup(5);
  const r = await runResearchRound({ ...deps, kalodata: createMockKalodataAdapter(dataset) }, 'c1');
  const byGmvAsc = queryCandidates(r.candidates, { sortBy: 'gmv', dir: 'asc' });
  assert.ok((byGmvAsc[0].metrics.gmv ?? 0) <= (byGmvAsc[4].metrics.gmv ?? 0));
  const name = r.candidates[3].displayName;
  assert.deepEqual(queryCandidates(r.candidates, { search: name.toUpperCase() }).map((c) => c.displayName), [name]);

  setApproval(deps, 'c1', r.candidates.map((c) => c.id), false);
  assert.throws(() => approveList(deps, 'c1'), /chưa duyệt/);
  setApproval(deps, 'c1', [r.candidates[0].id, r.candidates[1].id], true);
  assert.equal(approveList(deps, 'c1').status, 'BOOKING');
  assert.equal(store.getCampaign('c1')?.history.at(-1)?.note, 'User duyệt 2 người');
  assert.throws(() => setApproval(deps, 'c1', [r.candidates[2].id], true), /duyệt danh sách/);
});

test('đọc phản hồi: tuổi, ngành hàng, tương tác', () => {
  const f = applyFeedback({ category: 'Balo', gmvMin: null, gmvWindowDays: 30, ageRange: null, limit: 5 }, 'tuổi 20-28, ngành: Vali kéo, tương tác ≥ 6%');
  assert.deepEqual(f.ageRange, { min: 20, max: 28 });
  assert.equal(f.category, 'Vali kéo');
  assert.equal(f.engagementMin, 6);
});

test('adapter API thật: map dữ liệu Kalodata, báo lỗi key sai, không gọi khi thiếu key', async () => {
  const pages = [{ code: 0, data: { list: [{ revenue: '150000000', creator: { creator_id: '9', creator_handle: '@an.vlog', creator_nickname: 'An', creator_followers: 120000 } }] } }, { code: 0, data: { list: [] } }];
  let calls = 0;
  const fetchOk = async (_u: string, init: { body: string }) => {
    assert.match(init.body, /"keyword":"Balo"/);
    return { ok: true, status: 200, json: async () => pages[calls++] };
  };
  const res = await createKalodataApiAdapter('key', fetchOk).searchCreators({ category: 'Balo', gmvMin: null, gmvWindowDays: 30, ageRange: null, limit: 5 });
  assert.equal(res[0].handle, 'an.vlog');
  assert.equal(res[0].metrics.gmv, 150_000_000);
  assert.equal(res[0].metrics.followers, 120_000);
  assert.equal(res[0].contact.tiktokUrl, 'https://www.tiktok.com/@an.vlog');

  const fetch403 = async () => ({ ok: false, status: 403, json: async () => ({}) });
  await assert.rejects(createKalodataApiAdapter('bad', fetch403).searchCreators({ category: null, gmvMin: null, gmvWindowDays: null, ageRange: null, limit: 1 }), /không hợp lệ/);
  await assert.rejects(createKalodataApiAdapter('', fetch403).searchCreators({ category: null, gmvMin: null, gmvWindowDays: null, ageRange: null, limit: 1 }), /KALODATA_API_KEY/);
});
