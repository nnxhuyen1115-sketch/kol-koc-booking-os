import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_TENANT_CONFIG } from '../../framework/core/config/tenantConfig';
import { buildCampaignPlan, suggestDropRate } from '../../framework/core/campaign/dropMath';
import { priceTier, suggestDirections, type ProductInfo } from '../../framework/core/campaign/directions';
import { FRAMEWORK_TEMPLATES } from '../../framework/core/campaign/templates';
import type { Candidate } from '../../framework/core/schema';
import { makeCreator } from '../../../plugins/mock';

const cfg = DEFAULT_TENANT_CONFIG;
const NOW = new Date('2026-12-09T00:00:00.000Z');
const product: ProductInfo = { id: 'p1', name: 'Balo Senda', category: 'balo du lịch', price: 450_000 };

const cand = (tenantId: string, i: number, status: Candidate['status'], quoted: number | null = null): Candidate => ({
  id: `${tenantId}-${i}`, tenantId, campaignId: 'c', roundNo: 1, creator: makeCreator(i), score: 50, reasons: [], approved: true, status,
  dropReason: null, contactChannel: null, quotedPriceVnd: quoted, followUpCount: 0, lastContactedAt: null, lastReply: null, lastReplyId: null,
  needsHuman: false, updatedAt: NOW.toISOString()
});
const input = (over: Partial<Parameters<typeof suggestDirections>[0]> = {}) => ({ tenantId: 'acme', month: '2026-12', product, cfg, templates: FRAMEWORK_TEMPLATES, history: [], campaigns: [], now: NOW, ...over });

test('tháng có mốc: hướng theo mốc đứng đầu, kèm ≥ 3 hướng để "xem hướng khác"', () => {
  const list = suggestDirections(input());
  assert.equal(list[0].id, 'event:12-12');
  assert.equal(list[0].eventKey, '12-12');
  assert.ok(list.length >= 4);
  assert.equal(new Set(list.map((d) => d.id)).size, list.length);
  for (const d of list) {
    assert.ok(d.reason.length > 20 && d.kolType && d.goal);
    assert.ok(d.period.start <= d.period.end);
  }
});

test('tháng không có mốc: chỉ hướng quanh năm, vẫn đủ 3 hướng', () => {
  const list = suggestDirections(input({ month: '2027-02' }));
  assert.equal(list.length, 3);
  assert.ok(list.every((d) => d.eventKey === null));
});

test('số người cần liên hệ khớp drop rate của chính tenant', () => {
  // 40 người đã có kết quả: 10 đồng ý, 30 drop → 75%.
  const history = [...Array.from({ length: 10 }, (_, i) => cand('acme', i, 'confirmed')), ...Array.from({ length: 30 }, (_, i) => cand('acme', 100 + i, 'no_response'))];
  const rate = suggestDropRate(history, cfg);
  assert.equal(rate.source, 'tenant-history');
  for (const d of suggestDirections(input({ history }))) {
    assert.deepEqual(d.plan.dropRate, rate);
    assert.equal(d.plan.plannedContactCount, buildCampaignPlan(d.targetConfirmed, rate).plannedContactCount);
    assert.ok(d.plan.plannedContactCount > d.targetConfirmed);
  }
  // Chưa đủ dữ liệu → dùng config và nói rõ trong lý do.
  const fresh = suggestDirections(input());
  assert.equal(fresh[0].plan.dropRate.source, 'config');
  assert.match(fresh[0].reason, /chưa đủ dữ liệu/);
});

test('ngân sách: ưu tiên giá báo thực tế của tenant, rồi config, rồi tầm giá', () => {
  const quotes = Array.from({ length: 6 }, (_, i) => cand('acme', i, 'confirmed', 2_000_000));
  const gmv = (l: ReturnType<typeof suggestDirections>) => l.find((d) => d.id === 'evergreen:gmv')!;
  assert.equal(gmv(suggestDirections(input({ history: quotes }))).budget.basis, 'quote-history');
  assert.equal(gmv(suggestDirections(input({ history: quotes }))).budget.perKolVnd, 2_000_000);
  const withCfg = suggestDirections(input({ cfg: { ...cfg, defaultBudgetPerKolVnd: 1_000_000 } }));
  assert.equal(gmv(withCfg).budget.basis, 'config');
  assert.equal(gmv(withCfg).budget.perKolVnd, 1_000_000);
  const none = gmv(suggestDirections(input({ cfg: { ...cfg, defaultBudgetPerKolVnd: null } })));
  assert.equal(none.budget.basis, 'price-tier');
  assert.equal(none.budget.totalVnd, none.budget.perKolVnd * none.targetConfirmed);
});

test('tầm giá đổi hướng ưu tiên và quy mô', () => {
  assert.equal(priceTier(99_000), 'low');
  assert.equal(priceTier(450_000), 'mid');
  assert.equal(priceTier(2_000_000), 'high');
  assert.equal(priceTier(null), 'mid');
  const cheap = suggestDirections(input({ month: '2027-02', product: { ...product, price: 99_000 } }));
  const pricey = suggestDirections(input({ month: '2027-02', product: { ...product, price: 2_000_000 } }));
  assert.equal(cheap[0].id, 'evergreen:seeding');
  assert.equal(pricey[0].id, 'evergreen:content');
  assert.ok(cheap.find((d) => d.id === 'evergreen:gmv')!.targetConfirmed > pricey.find((d) => d.id === 'evergreen:gmv')!.targetConfirmed);
});

test('dữ liệu lẫn tenant khác bị từ chối; tháng sai bị từ chối', () => {
  assert.throws(() => suggestDirections(input({ history: [cand('globex', 1, 'confirmed')] })), /tenant khác/);
  assert.throws(() => suggestDirections(input({ month: '2026-13' })), /Tháng không hợp lệ/);
});
