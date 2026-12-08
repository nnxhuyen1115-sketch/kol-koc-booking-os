import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createMockLlmProvider } from '../../../plugins/mock';
import { campaignService, StateError, type AppDeps } from '../../framework/app/campaignService';
import { buildBriefQuestions, criteriaToQuery, llmQuestionGenerator, parseBriefAnswers, parseVndAmount } from '../../framework/core/campaign/brief';
import { newCampaign } from '../../framework/core/campaign/factory';
import { suggestCampaigns } from '../../framework/core/campaign/suggest';
import { effectiveTemplates, FRAMEWORK_TEMPLATES, templateForType, validateTemplate, type CampaignTemplate } from '../../framework/core/campaign/templates';
import { DEFAULT_TENANT_CONFIG, mergeTenantConfig, resolveTenantConfig } from '../../framework/core/config/tenantConfig';
import { createPluginRegistry } from '../../framework/core/plugins/registry';
import { ForbiddenError, type Role } from '../../framework/core/tenancy/roles';
import { openFrameworkDb } from '../../framework/storage/db';
import { createSecretStore } from '../../framework/storage/pluginContext';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { createPlatformStore, tenantScope } from '../../framework/storage/tenantStore';

const NOW = new Date('2026-11-20T00:00:00.000Z');
const cfg = DEFAULT_TENANT_CONFIG;
const camp = (over = {}) =>
  newCampaign('acme', { id: 'c1', name: 'Sale 12.12', campaignType: 'double-day', period: { start: '2026-11-20', end: '2026-12-19' }, goal: 'Đẩy GMV sale cuối năm', targetConfirmed: 20, createdBy: null, ...over }, cfg, [], NOW);

const tenantTpl = (over: Partial<CampaignTemplate> = {}): CampaignTemplate => ({
  id: 'acme-flash',
  name: 'Flash sale Acme',
  description: '',
  campaignType: 'double-day',
  language: 'vi',
  defaults: { targetConfirmed: 12, durationDays: 10, goal: 'Flash sale' },
  briefQuestions: [{ id: 'shopLink', label: 'Link shop', kind: 'text', required: true }],
  briefPrefill: {},
  researchKeywords: ['flash'],
  source: 'tenant',
  ...over
});

test('template: mặc định framework hợp lệ; tenant thêm, ghi đè, ẩn theo id; ưu tiên template tenant cho loại campaign', () => {
  for (const t of FRAMEWORK_TEMPLATES) assert.deepEqual(validateTemplate(t), [], t.id);
  assert.ok(validateTemplate({ ...tenantTpl(), id: 'Bad ID', defaults: { targetConfirmed: 0 } }).length >= 2);
  const eff = effectiveTemplates([tenantTpl(), { ...tenantTpl(), id: 'product-launch', disabled: true }, { ...FRAMEWORK_TEMPLATES[3], name: 'Affiliate riêng' }]);
  assert.ok(eff.some((t) => t.id === 'acme-flash'));
  assert.ok(!eff.some((t) => t.id === 'product-launch'));
  assert.equal(eff.find((t) => t.id === 'always-on-affiliate')?.name, 'Affiliate riêng');
  assert.equal(templateForType(eff, 'double-day')?.id, 'acme-flash');
  assert.equal(templateForType(effectiveTemplates([]), 'double-day')?.id, 'double-day-sale');
});

test('brief: câu hỏi = câu gốc tenant + câu template + câu sinh thêm, không trùng', async () => {
  const tpl = FRAMEWORK_TEMPLATES[0];
  const { questions, generatedBy } = await buildBriefQuestions(camp(), cfg, tpl);
  assert.equal(generatedBy, 'rules');
  const ids = questions.map((q) => q.id);
  assert.deepEqual(ids.slice(0, 6), cfg.briefQuestions.map((q) => q.id));
  assert.ok(ids.includes('voucher'));
  assert.equal(new Set(ids).size, ids.length);
  // Câu tùy biến của tenant (config) thay câu gốc.
  const custom = mergeTenantConfig({ briefQuestions: [{ id: 'nganh', label: 'Ngành hàng', kind: 'text', required: true, field: 'category' }] });
  assert.equal((await buildBriefQuestions(camp(), custom, null)).questions[0].id, 'nganh');
});

test('brief: LLM sinh câu hỏi được kiểm tra; LLM lỗi hoặc trả rác thì dùng luật', async () => {
  const good = llmQuestionGenerator(async () => '```json\n[{"label":"Màu sắc ưu tiên của sản phẩm?","placeholder":"vd: đen"},{"label":"x"}]\n```');
  const r1 = await buildBriefQuestions(camp(), cfg, null, good);
  assert.equal(r1.generatedBy, 'llm');
  const ai = r1.questions.filter((q) => q.id.startsWith('ai-'));
  assert.equal(ai.length, 1);
  assert.equal(ai[0].required, false);
  for (const bad of [async () => 'không phải json', async () => '[]', async () => { throw new Error('timeout'); }]) {
    const r = await buildBriefQuestions(camp(), cfg, null, llmQuestionGenerator(bad));
    assert.equal(r.generatedBy, 'rules');
    assert.ok(r.questions.some((q) => q.id === 'products'));
  }
});

test('brief: chuẩn hóa câu trả lời, lỗi theo từng câu, dùng ngân sách mặc định của tenant', () => {
  assert.equal(parseVndAmount('3tr'), 3_000_000);
  assert.equal(parseVndAmount('1,5 tỷ'), 1_500_000_000);
  assert.equal(parseVndAmount('3.000.000đ'), 3_000_000);
  const qs = [...cfg.briefQuestions, { id: 'voucher', label: 'Voucher', kind: 'text' as const, required: false }];
  const bad = parseBriefAnswers(qs, { ageRange: '5-100', gmvMin: 'nhiều', gmvWindowDays: '30', category: 'Balo', collaborationTypes: 'không rõ' }, cfg);
  assert.equal(bad.ok, false);
  assert.deepEqual(Object.keys(bad.ok ? {} : bad.errors).sort(), ['ageRange', 'budgetPerKolMax', 'collaborationTypes', 'gmvMin']);

  const withDefault = mergeTenantConfig({ defaultBudgetPerKolVnd: 2_000_000 });
  const ok = parseBriefAnswers(qs, { ageRange: '18-30', gmvMin: '100tr', gmvWindowDays: '30 ngày', category: 'Balo du lịch', collaborationTypes: 'hoa hồng, gửi sản phẩm', voucher: 'SALE12' }, withDefault);
  assert.ok(ok.ok);
  if (!ok.ok) return;
  assert.deepEqual(ok.criteria, {
    ageRange: { min: 18, max: 30 },
    gmvMin: 100_000_000,
    gmvWindowDays: 30,
    category: 'Balo du lịch',
    budgetPerKolMax: 2_000_000,
    collaborationTypes: ['commission', 'gifting'],
    extra: { voucher: 'SALE12' }
  });
  const q = criteriaToQuery(ok.criteria, FRAMEWORK_TEMPLATES[0], ['x'], 50);
  assert.deepEqual([q.category, q.keywords, q.gmvMin, q.ageRange, q.excludeExternalIds, q.limit], ['Balo du lịch', ['sale', 'Balo du lịch'], 100_000_000, '18-30', ['x'], 50]);
});

test('config: câu hỏi brief có field trùng hoặc sai bị từ chối', () => {
  const r = resolveTenantConfig({ briefQuestions: [{ id: 'a', label: 'A', kind: 'text', required: true, field: 'category' }, { id: 'b', label: 'B', kind: 'text', required: true, field: 'category' }] });
  assert.equal(r.ok, false);
  assert.ok(!r.ok && r.errors.some((e) => e.includes('field "category"')));
});

test('gợi ý campaign theo lịch mùa vụ CỦA TENANT và template tương ứng', () => {
  const own = mergeTenantConfig({ seasonalCalendar: [{ key: 'sinh-nhat', name: 'Sinh nhật shop', month: 12, day: 5, goal: 'Tri ân', targetConfirmed: 10, leadDays: 20, campaignType: 'launch' }] });
  const s = suggestCampaigns(NOW, own, { min: 0.7, max: 0.8, source: 'config', sample: 0 }, effectiveTemplates([]));
  assert.deepEqual(s.map((x) => [x.eventKey, x.templateId, x.plan.plannedContactCount]), [['sinh-nhat', 'product-launch', 50]]);
  const def = suggestCampaigns(NOW, cfg, { min: 0.7, max: 0.8, source: 'config', sample: 0 }, effectiveTemplates([]));
  assert.deepEqual(def.map((x) => x.eventKey), ['12-12', 'tet']);
});

const setupApp = () => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  const keyring = createTenantKeyring(db, crypto.randomBytes(32));
  const registry = createPluginRegistry();
  const llm = createMockLlmProvider(() => '[{"label":"Bạn muốn KOL nhắc tới chương trình freeship không?"}]');
  registry.register(llm);
  let n = 0;
  const deps: AppDeps = { db, registry, plugin: { db, keyring, secrets: createSecretStore(db, keyring), logSink: () => {} }, now: () => NOW, newId: () => `id-${++n}` };
  const as = (tenantId: string, ...roles: Role[]) => campaignService(deps, { tenantId, userId: `${tenantId}-${roles.join('-')}`, roles });
  return { db, deps, llm, as };
};

test('service: viewer không tạo được; owner không tự duyệt checkpoint; approver duyệt → BRIEFING', () => {
  const { as } = setupApp();
  assert.throws(() => as('acme', 'viewer').createCampaign({ templateId: 'double-day-sale', name: 'X' }), ForbiddenError);
  const c = as('acme', 'owner').createCampaign({ templateId: 'double-day-sale', name: 'Sale 12.12' });
  assert.deepEqual([c.status, c.targetConfirmed, c.campaignType, c.plannedContactCount], ['SUGGESTED', 20, 'double-day', 100]);
  assert.throws(() => as('acme', 'owner').approveSuggestion(c.id), ForbiddenError);
  as('acme', 'owner').editSuggestion(c.id, { targetConfirmed: 25 });
  const approved = as('acme', 'approver').approveSuggestion(c.id);
  assert.equal(approved.status, 'BRIEFING');
  assert.throws(() => as('acme', 'owner').editSuggestion(c.id, { goal: 'x' }), StateError);
  const hist = as('acme', 'viewer').getCampaign(c.id).history;
  assert.deepEqual(hist.map((h) => [h.to, h.actorUserId]), [['SUGGESTED', 'acme-owner'], ['APPROVED', 'acme-approver'], ['BRIEFING', 'acme-approver']]);
  // Tenant khác không thấy campaign này.
  assert.throws(() => as('globex', 'owner').getCampaign(c.id), /Không tìm thấy/);
});

test('service: brief dùng LLM của tenant (đúng tenant), giữ cố định bộ câu hỏi, lưu brief hợp lệ', async () => {
  const { as, llm, db } = setupApp();
  tenantScope(db, 'acme').setConfig({ llm: { provider: 'mock-llm' }, research: { providers: ['kalodata'] } }, null);
  const owner = as('acme', 'owner', 'approver');
  const c = owner.createCampaign({ templateId: 'double-day-sale', name: 'Sale 12.12' });
  await assert.rejects(owner.briefQuestions(c.id), StateError);
  owner.approveSuggestion(c.id);
  const q1 = await owner.briefQuestions(c.id);
  assert.equal(q1.generatedBy, 'llm');
  assert.deepEqual(llm.calls.map((x) => x.tenantId), ['acme']);
  assert.equal(q1.prefill.gmvWindowDays, '30'); // điền sẵn từ template
  const q2 = await owner.briefQuestions(c.id);
  assert.equal(q2.generatedBy, 'saved');
  assert.deepEqual(q2.questions, q1.questions);
  assert.equal(llm.calls.length, 1);

  const bad = await owner.submitBrief(c.id, { ageRange: '18-30' });
  assert.equal(bad.ok, false);
  const good = await owner.submitBrief(c.id, { ...q1.prefill, ageRange: '18-30', gmvMin: '100tr', category: 'Balo', budgetPerKolMax: '3tr', products: 'Balo 25L', airDeadline: '10/12' });
  assert.ok(good.ok);
  assert.equal(owner.getCampaign(c.id).brief?.criteria.budgetPerKolMax, 3_000_000);
  await assert.rejects(as('acme', 'viewer').submitBrief(c.id, {}), ForbiddenError);
});

test('service: template riêng của tenant không lộ sang tenant khác; chỉ owner sửa template', () => {
  const { as } = setupApp();
  assert.throws(() => as('acme', 'approver').saveTemplate(tenantTpl()), ForbiddenError);
  as('acme', 'owner').saveTemplate(tenantTpl());
  assert.ok(as('acme', 'viewer').listTemplates().some((t) => t.id === 'acme-flash'));
  assert.ok(!as('globex', 'viewer').listTemplates().some((t) => t.id === 'acme-flash'));
  const c = as('acme', 'owner').createCampaign({ templateId: 'acme-flash' });
  assert.deepEqual([c.name, c.targetConfirmed, c.period.end], ['Flash sale Acme', 12, '2026-11-30']);
  assert.throws(() => as('globex', 'owner').createCampaign({ templateId: 'acme-flash' }), /Không có template/);
});
