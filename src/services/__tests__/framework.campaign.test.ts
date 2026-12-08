import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_TENANT_CONFIG, mergeTenantConfig } from '../../framework/core/config/tenantConfig';
import { applyQuote, buildCampaignPlan, computeDropStats, contactsNeeded, isFollowUpDue, isNoResponse, suggestDropRate } from '../../framework/core/campaign/dropMath';
import { newCampaign, retarget } from '../../framework/core/campaign/factory';
import { attemptKey, type Campaign } from '../../framework/core/campaign/model';
import { InvalidTransitionError, transition } from '../../framework/core/campaign/stateMachine';
import type { Candidate, CandidateStatus } from '../../framework/core/schema';
import { campaignRepo, ConflictError, NotFoundError } from '../../framework/storage/campaignStore';
import { openFrameworkDb } from '../../framework/storage/db';
import { createPlatformStore } from '../../framework/storage/tenantStore';
import { makeCreator } from '../../../plugins/mock';

const cfg = DEFAULT_TENANT_CONFIG;
const NOW = new Date('2026-12-01T00:00:00.000Z');

const cand = (tenantId: string, campaignId: string, i: number, over: Partial<Candidate> = {}): Candidate => ({
  id: `${tenantId}-${campaignId}-${i}`,
  tenantId,
  campaignId,
  roundNo: 1,
  creator: makeCreator(i),
  score: 50 + i,
  reasons: [],
  approved: false,
  status: 'pending',
  dropReason: null,
  contactChannel: null,
  quotedPriceVnd: null,
  followUpCount: 0,
  lastContactedAt: '2026-12-01T00:00:00.000Z',
  lastReply: null,
  lastReplyId: null,
  needsHuman: false,
  updatedAt: NOW.toISOString(),
  ...over
});

const mkCampaign = (tenantId: string, id: string, history: Candidate[] = [], c = cfg) =>
  newCampaign(tenantId, { id, name: `Campaign ${id}`, campaignType: 'double-day', period: { start: '2026-12-01', end: '2026-12-12' }, goal: 'GMV', targetConfirmed: 25, createdBy: null }, c, history, NOW);

const setup = () => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  return { db, acme: campaignRepo(db, 'acme'), globex: campaignRepo(db, 'globex') };
};

test('công thức số cần liên hệ = confirmed / (1 − drop), làm tròn lên, không lỗi dấu phẩy động', () => {
  assert.equal(contactsNeeded(25, 0.8), 125);
  assert.equal(contactsNeeded(25, 0.75), 100);
  assert.equal(contactsNeeded(20, 0.7), 67);
  assert.equal(contactsNeeded(10, 0), 10);
  assert.throws(() => contactsNeeded(0, 0.7));
  assert.throws(() => contactsNeeded(10, 1));
  const p = buildCampaignPlan(25, { min: 0.7, max: 0.8, source: 'config', sample: 0 });
  assert.equal(p.plannedContactCount, 125);
  assert.deepEqual(p.expectedConfirmed, { min: 25, max: 37 });
  assert.deepEqual(p.expectedDropped, { min: 88, max: 100 });
});

test('follow-up / no_response / báo giá theo config tenant', () => {
  const c = mergeTenantConfig({ followUp: { maxCount: 2, intervalDays: 2 } });
  const day3 = new Date('2026-12-04T00:00:00.000Z');
  const day1 = new Date('2026-12-02T00:00:00.000Z');
  const contacted = (n: number) => cand('acme', 'c', 1, { status: 'contacted', followUpCount: n });
  assert.equal(isNoResponse(contacted(2), day3, c), true);
  assert.equal(isNoResponse(contacted(2), day1, c), false);
  assert.equal(isNoResponse(contacted(1), day3, c), false);
  assert.equal(isFollowUpDue(contacted(1), day3, c), true);
  assert.equal(isFollowUpDue(contacted(1), day3, mergeTenantConfig({ followUp: { maxCount: 1, intervalDays: 2 } })), false);
  assert.equal(applyQuote(contacted(0), 3_000_001, 3_000_000).status, 'over_budget');
  assert.equal(applyQuote(contacted(0), 3_000_000, 3_000_000).status, 'replied');
});

test('state machine: đúng thứ tự, vòng research lại cần lý do và giới hạn số vòng, BOOKING cần người được duyệt', () => {
  let c: Campaign = mkCampaign('acme', 'c1');
  for (const to of ['APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW'] as const) c = transition(c, to).campaign;
  assert.throws(() => transition(c, 'DONE'), InvalidTransitionError);
  assert.throws(() => transition(c, 'RESEARCHING', { researchRounds: 1, maxResearchRounds: 3 }), /lý do/);
  assert.throws(() => transition(c, 'RESEARCHING', { feedback: 'GMV thấp', researchRounds: 3, maxResearchRounds: 3 }), /tối đa 3/);
  assert.throws(() => transition(c, 'BOOKING', { approvedCandidates: 0 }), /chưa duyệt/);
  const r = transition(c, 'RESEARCHING', { feedback: 'GMV thấp', researchRounds: 1, maxResearchRounds: 3, actorUserId: 'u1' });
  assert.deepEqual([r.event.from, r.event.to, r.event.note, r.event.actorUserId], ['LIST_REVIEW', 'RESEARCHING', 'GMV thấp', 'u1']);
  assert.equal(c.status, 'LIST_REVIEW'); // không sửa object cũ
});

test('drop rate tính riêng từng tenant: lịch sử của tenant này không ảnh hưởng tenant kia', () => {
  const { acme, globex } = setup();
  // Acme có 50 kết quả, drop thực tế 0.8 → campaign mới của Acme dùng 0.75–0.85.
  acme.createCampaign(mkCampaign('acme', 'old'));
  const mk = (s: CandidateStatus, from: number, n: number) => Array.from({ length: n }, (_, i) => cand('acme', 'old', from + i, { status: s }));
  acme.addCandidates([...mk('confirmed', 0, 10), ...mk('no_response', 10, 25), ...mk('over_budget', 35, 10), ...mk('declined', 45, 5), ...mk('contacted', 50, 7)]);
  const acmeHistory = acme.finishedCandidates();
  assert.equal(computeDropStats(acmeHistory).dropRate, 0.8);
  const acmeNew = mkCampaign('acme', 'new', acmeHistory);
  assert.deepEqual([acmeNew.dropRate.min, acmeNew.dropRate.max, acmeNew.dropRate.source, acmeNew.dropRate.sample], [0.75, 0.85, 'tenant-history', 50]);
  assert.equal(acmeNew.plannedContactCount, contactsNeeded(25, 0.85));

  // Globex chưa có lịch sử → dùng config riêng của Globex, không học từ Acme.
  const globexCfg = mergeTenantConfig({ dropRate: { min: 0.5, max: 0.6 } });
  assert.deepEqual(globex.finishedCandidates(), []);
  const globexNew = mkCampaign('globex', 'new', globex.finishedCandidates(), globexCfg);
  assert.deepEqual([globexNew.dropRate.min, globexNew.dropRate.max, globexNew.dropRate.source], [0.5, 0.6, 'config']);
  assert.equal(globexNew.plannedContactCount, 63);

  // Gộp lịch sử nhiều tenant bị từ chối thẳng.
  assert.throws(() => computeDropStats([cand('acme', 'x', 1), cand('globex', 'x', 2)]), /nhiều tenant/);
  assert.throws(() => mkCampaign('globex', 'z', acmeHistory), /tenant khác/);
  assert.equal(suggestDropRate([], cfg).source, 'config');
});

test('store: campaign, lịch sử, brief, ứng viên, lượt gửi đều cô lập theo tenant', () => {
  const { db, acme, globex } = setup();
  acme.createCampaign(mkCampaign('acme', 'c1'));
  globex.createCampaign(mkCampaign('globex', 'c1')); // cùng id campaign vẫn tách bạch
  acme.transition('c1', 'APPROVED', { actorUserId: 'u-acme' });
  assert.equal(acme.mustCampaign('c1').status, 'APPROVED');
  assert.equal(globex.mustCampaign('c1').status, 'SUGGESTED');
  assert.deepEqual(acme.history('c1').map((e) => e.to), ['SUGGESTED', 'APPROVED']);
  assert.deepEqual(globex.history('c1').map((e) => e.to), ['SUGGESTED']);

  acme.addCandidates([cand('acme', 'c1', 1), cand('acme', 'c1', 2)]);
  assert.equal(acme.listCandidates('c1').length, 2);
  assert.equal(globex.listCandidates('c1').length, 0);
  assert.equal(globex.getCandidate('acme-c1-1'), null);
  assert.throws(() => globex.updateCandidate({ ...cand('acme', 'c1', 1), tenantId: 'globex' }), NotFoundError);
  assert.throws(() => globex.addCandidates([cand('acme', 'c1', 3)]), /không thuộc tenant/);
  // Khóa ngoại kép: ứng viên của globex không thể trỏ vào campaign chỉ tồn tại ở acme.
  acme.createCampaign(mkCampaign('acme', 'only-acme'));
  assert.throws(() => globex.addCandidates([cand('globex', 'only-acme', 9)]), /FOREIGN KEY/);

  const k = attemptKey('c1', 'acme-c1-1', 'mock-chat', 0);
  const first = acme.reserveAttempt({ campaignId: 'c1', candidateId: 'acme-c1-1', channel: 'mock-chat', accountId: 'main', sequence: 0, idempotencyKey: k, recipient: '0900', subject: null, body: 'hi' });
  const again = acme.reserveAttempt({ campaignId: 'c1', candidateId: 'acme-c1-1', channel: 'mock-chat', accountId: 'main', sequence: 0, idempotencyKey: k, recipient: '0900', subject: null, body: 'hi' });
  assert.equal(first.created, true);
  assert.equal(again.created, false);
  assert.equal(again.attempt.id, first.attempt.id);
  assert.equal(globex.findAttemptByKey(k), null);
  acme.updateAttempt({ ...first.attempt, status: 'sent', sentAt: '2026-12-01T10:00:00.000Z' });
  assert.equal(acme.countSentSince('mock-chat', '2026-12-01T00:00:00.000Z'), 1);
  assert.equal(globex.countSentSince('mock-chat', '2026-12-01T00:00:00.000Z'), 0);
  assert.ok((db.prepare('SELECT COUNT(*) AS n FROM audit_log WHERE tenant_id = ?').get('globex') as { n: number }).n >= 1);
});

test('store: ứng viên trùng creator trong cùng campaign bị bỏ qua; ghi đè campaign cũ bị chặn', () => {
  const { acme } = setup();
  acme.createCampaign(mkCampaign('acme', 'c1'));
  assert.equal(acme.addCandidates([cand('acme', 'c1', 1)]).length, 1);
  assert.equal(acme.addCandidates([cand('acme', 'c1', 1, { id: 'khac', roundNo: 2 })]).length, 0);
  const a = acme.mustCampaign('c1');
  acme.saveCampaign(retarget(a, 30));
  assert.equal(acme.mustCampaign('c1').plannedContactCount, 150);
  assert.throws(() => acme.saveCampaign({ ...a, goal: 'ghi đè bản cũ' }), ConflictError);
});
