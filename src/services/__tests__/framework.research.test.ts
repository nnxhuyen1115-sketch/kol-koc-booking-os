import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createMockResearchProvider, makeCreator } from '../../../plugins/mock';
import { campaignService, StateError, type AppDeps } from '../../framework/app/campaignService';
import { ResearchFailedError, researchService } from '../../framework/app/researchService';
import { applyFeedback, passesCriteria, queryCandidates, rankCreators, scoreCreator } from '../../framework/core/campaign/research';
import type { BriefCriteria } from '../../framework/core/campaign/model';
import { createPluginRegistry } from '../../framework/core/plugins/registry';
import type { ResearchQuery } from '../../framework/core/plugins/types';
import type { Candidate, Creator } from '../../framework/core/schema';
import { ForbiddenError, type Role } from '../../framework/core/tenancy/roles';
import { checkpointRepo } from '../../framework/storage/checkpointStore';
import { openFrameworkDb } from '../../framework/storage/db';
import { createSecretStore } from '../../framework/storage/pluginContext';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { createPlatformStore, tenantScope } from '../../framework/storage/tenantStore';

const criteria = (over: Partial<BriefCriteria> = {}): BriefCriteria => ({
  ageRange: { min: 18, max: 30 },
  gmvMin: 60_000_000,
  gmvWindowDays: 30,
  category: 'Balo du lịch',
  budgetPerKolMax: 3_000_000,
  collaborationTypes: ['commission'],
  extra: {},
  ...over
});
const query = (over: Partial<ResearchQuery> = {}): ResearchQuery => ({
  category: 'Balo du lịch', keywords: [], followersMin: null, gmvMin: 60_000_000, gmvWindowDays: 30, engagementMin: null, ageRange: '18-30', excludeExternalIds: [], limit: 10, ...over
});

test('chấm điểm: chỉ số thiếu không bị phạt mà loại khỏi mẫu; có lý do; đúng ngành điểm cao hơn', () => {
  const full = makeCreator(10);
  const s1 = scoreCreator(full, criteria());
  assert.ok(s1.score > 0 && s1.score <= 100);
  assert.ok(s1.reasons.includes('Đúng ngành hàng'));
  const wrongCat = scoreCreator({ ...full, categories: ['Mỹ phẩm'] }, criteria());
  assert.ok(wrongCat.score < s1.score);
  const sparse = { ...full, metrics: { ...full.metrics, followers: null, engagementRate: null, avgViews: null, ageRange: null } };
  assert.ok(scoreCreator(sparse, criteria()).reasons.some((r) => r.startsWith('Thiếu')));
});

test('tiêu chí cứng do core tự kiểm tra: GMV thiếu số liệu bị loại, tuổi chỉ lọc khi biết', () => {
  const c = makeCreator(5); // gmv 75tr, tuổi 18-24
  assert.equal(passesCriteria(c, query()), true);
  assert.equal(passesCriteria({ ...c, metrics: { ...c.metrics, gmv: null } }, query()), false);
  assert.equal(passesCriteria(c, query({ ageRange: '35-45' })), false);
  assert.equal(passesCriteria({ ...c, metrics: { ...c.metrics, ageRange: null } }, query({ ageRange: '35-45' })), true);
  assert.equal(passesCriteria(c, query({ engagementMin: 0.5 })), false);
  assert.equal(passesCriteria(c, query({ excludeExternalIds: [c.externalId] })), false);
});

test('phản hồi "chưa đạt" đổi truy vấn: GMV, follower, tương tác %, tuổi, ngành', () => {
  const { query: q, changes } = applyFeedback(query(), 'GMV từ 200tr, follower trên 50k, tương tác 5%, tuổi 20-28, ngành hàng: vali');
  assert.deepEqual([q.gmvMin, q.followersMin, q.engagementMin, q.ageRange, q.category], [200_000_000, 50_000, 0.05, '20-28', 'vali']);
  assert.equal(changes.length, 5);
});

test('gộp nhiều nguồn: trùng handle chỉ giữ một, bổ sung contact từ nguồn sau; cắt theo limit', () => {
  const a: Creator = { ...makeCreator(1), source: 'kalodata', contacts: [{ channel: 'tiktok', address: 'https://www.tiktok.com/@koc1', source: 'kalodata' }] };
  const b: Creator = { ...makeCreator(1), source: 'internal', externalId: 'crm-1', contacts: [{ channel: 'zalo', address: '0900000001', source: 'internal' }] };
  const { ranked } = rankCreators([a, b, makeCreator(9), makeCreator(12)], query({ gmvMin: null }), criteria(), 2);
  assert.equal(ranked.length, 2);
  const merged = rankCreators([a, b], query({ gmvMin: null }), criteria(), 5).ranked[0].creator;
  assert.deepEqual(merged.contacts.map((x) => x.channel), ['tiktok', 'zalo']);
  assert.equal(merged.source, 'kalodata');
});

const setup = (providerOpts: Parameters<typeof createMockResearchProvider>[0] = {}) => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  const keyring = createTenantKeyring(db, crypto.randomBytes(32));
  const registry = createPluginRegistry();
  const provider = createMockResearchProvider(providerOpts);
  registry.register(provider);
  for (const t of ['acme', 'globex']) tenantScope(db, t).setConfig({ research: { providers: ['mock-research'] }, maxResearchRounds: 2 }, null);
  let n = 0;
  const deps: AppDeps = { db, registry, plugin: { db, keyring, secrets: createSecretStore(db, keyring), logSink: () => {} }, newId: () => `id-${++n}` };
  const ctx = (tenantId: string, ...roles: Role[]) => ({ tenantId, userId: `${tenantId}-${roles.join('-')}`, roles });
  const svc = (t: string, ...r: Role[]) => campaignService(deps, ctx(t, ...r));
  const rs = (t: string, ...r: Role[]) => researchService(deps, ctx(t, ...r));
  /** Tạo campaign tới bước BRIEFING kèm brief hợp lệ. */
  const briefed = async (tenantId = 'acme', targetConfirmed = 4) => {
    const c = svc(tenantId, 'owner').createCampaign({ name: 'Hè', campaignType: 'seasonal', goal: 'Balo hè', targetConfirmed });
    svc(tenantId, 'approver').approveSuggestion(c.id);
    const r = await svc(tenantId, 'owner').submitBrief(c.id, { ageRange: '18-30', gmvMin: '60tr', gmvWindowDays: '30', category: 'balo du lịch', budgetPerKolMax: '3tr', collaborationTypes: 'hoa hồng' });
    assert.ok(r.ok);
    return c;
  };
  return { db, provider, svc, rs, briefed };
};

test('research: chạy vòng 1 theo brief, đủ số cần liên hệ, chuyển LIST_REVIEW; tenant khác không thấy', async () => {
  const { rs, briefed, provider } = setup();
  const c = await briefed('acme', 4); // drop 0.8 → 20 người
  assert.equal(c.plannedContactCount, 20);
  await assert.rejects(rs('acme', 'viewer').run(c.id), ForbiddenError);
  const out = await rs('acme', 'owner').run(c.id);
  assert.equal(out.added.length, 20);
  assert.equal(out.shortfall, 0);
  assert.deepEqual(provider.calls.map((x) => x.tenantId), ['acme']);
  assert.equal(provider.calls[0].query.gmvMin, 60_000_000);
  const list = rs('acme', 'viewer').listCandidates(c.id, { sortBy: 'gmv' });
  assert.equal(list.length, 20);
  assert.ok(list.every((x) => (x.creator.metrics.gmv ?? 0) >= 60_000_000));
  assert.ok((list[0].creator.metrics.gmv ?? 0) >= (list[19].creator.metrics.gmv ?? 0));
  await assert.rejects(async () => rs('globex', 'owner').listCandidates(c.id), /Không tìm thấy/);
});

test('research lỗi giữa chừng: vòng được lưu trước, campaign ở RESEARCHING, chạy tiếp được', async () => {
  const { rs, briefed, svc } = setup({ failTimes: 1 });
  const c = await briefed();
  await assert.rejects(rs('acme', 'owner').run(c.id), (e: unknown) => e instanceof ResearchFailedError && e.retryable);
  assert.equal(svc('acme', 'viewer').getCampaign(c.id).campaign.status, 'RESEARCHING');
  assert.equal(rs('acme', 'viewer').rounds(c.id)[0].status, 'failed');
  const out = await rs('acme', 'owner').run(c.id);
  assert.equal(out.round.roundNo, 1);
  assert.equal(rs('acme', 'viewer').rounds(c.id).length, 1);
  assert.equal(svc('acme', 'viewer').getCampaign(c.id).campaign.status, 'LIST_REVIEW');
});

test('checkpoint "chưa đạt": chỉ approver, bắt buộc lý do, giữ người đã chọn, loại người bỏ chọn, giới hạn số vòng', async () => {
  const { rs, briefed, provider } = setup();
  const c = await briefed();
  await rs('acme', 'owner').run(c.id);
  const first = rs('acme', 'viewer').listCandidates(c.id);
  const dropped = first.slice(0, 5).map((x) => x.id);
  assert.equal(rs('acme', 'owner').setApproval(c.id, dropped, false), 5);

  await assert.rejects(rs('acme', 'owner').rejectList(c.id, 'GMV từ 100tr'), ForbiddenError);
  await assert.rejects(rs('acme', 'approver').rejectList(c.id, '  '), /lý do/);
  const out = await rs('acme', 'approver').rejectList(c.id, 'GMV từ 100tr');
  const q2 = provider.calls.at(-1)!.query;
  assert.equal(q2.gmvMin, 100_000_000);
  assert.equal(q2.limit, 5); // 20 cần − 15 giữ lại
  assert.ok(first.every((x) => q2.excludeExternalIds.includes(x.creator.externalId)));
  assert.equal(out.round.roundNo, 2);
  const now = rs('acme', 'viewer').listCandidates(c.id);
  assert.equal(now.length, 20);
  assert.ok(!now.some((x) => dropped.includes(x.id)));
  assert.equal(now.filter((x) => x.roundNo === 1).length, 15);
  // maxResearchRounds = 2 → không được research vòng 3.
  await assert.rejects(rs('acme', 'approver').rejectList(c.id, 'GMV từ 150tr'), /tối đa 2/);
  const decisions = rs('acme', 'viewer').checkpoints(c.id);
  assert.deepEqual(decisions.map((d) => [d.checkpoint, d.decision]), [['suggestion', 'approved'], ['list', 'rejected']]);
});

test('checkpoint duyệt danh sách: chỉ approver; chốt snapshot người được chọn; sau đó không sửa được danh sách', async () => {
  const { rs, briefed, svc, db } = setup();
  const c = await briefed();
  await rs('acme', 'owner').run(c.id);
  const list = rs('acme', 'viewer').listCandidates(c.id);
  rs('acme', 'owner').setApproval(c.id, list.map((x) => x.id), false);
  assert.throws(() => rs('acme', 'approver').approveList(c.id), /chưa duyệt người nào/);
  rs('acme', 'owner').setApproval(c.id, list.slice(0, 3).map((x) => x.id), true);
  assert.throws(() => rs('acme', 'owner').approveList(c.id), ForbiddenError);
  assert.throws(() => rs('acme', 'viewer').approveList(c.id), ForbiddenError);
  const { campaign, decision } = rs('acme', 'approver').approveList(c.id);
  assert.equal(campaign.status, 'BOOKING');
  assert.equal(campaign.booking?.mode, 'trial');
  assert.deepEqual(decision.snapshot?.candidateIds?.sort(), list.slice(0, 3).map((x) => x.id).sort());
  assert.ok(decision.actorRoles.includes('approver'));
  assert.throws(() => rs('acme', 'owner').setApproval(c.id, [list[5].id], true), StateError);
  assert.equal(checkpointRepo(db, 'acme').latestApproval(c.id, 'list')?.id, decision.id);
  assert.equal(checkpointRepo(db, 'globex').latestApproval(c.id, 'list'), null);

  assert.throws(() => rs('acme', 'owner').approveFullRun(c.id), ForbiddenError);
  const full = rs('acme', 'approver').approveFullRun(c.id);
  assert.deepEqual([full.booking?.mode, full.booking?.fullRunApprovedBy], ['full', 'acme-approver']);
  assert.throws(() => rs('acme', 'approver').approveFullRun(c.id), /đã chạy toàn bộ/);
  const audit = tenantScope(db, 'acme').listAudit().map((a) => a.action);
  assert.ok(audit.includes('checkpoint.list.approve') && audit.includes('checkpoint.full_run.approve'));
  assert.equal(svc('acme', 'viewer').getCampaign(c.id).history.at(-1)?.actorUserId, 'acme-approver');
});

test('queryCandidates: tìm không dấu, lọc điểm, sắp xếp', () => {
  const mk = (i: number, name: string) => ({ id: `c${i}`, score: i * 10, approved: i % 2 === 0, creator: { ...makeCreator(i), displayName: name } }) as unknown as Candidate;
  const list = [mk(1, 'Hà Đông'), mk(2, 'Minh Anh'), mk(3, 'Đức Huy')];
  assert.deepEqual(queryCandidates(list, { search: 'duc' }).map((x) => x.id), ['c3']);
  assert.deepEqual(queryCandidates(list, { minScore: 20, dir: 'asc' }).map((x) => x.id), ['c2', 'c3']);
  assert.deepEqual(queryCandidates(list, { onlyApproved: true }).map((x) => x.id), ['c2']);
});
