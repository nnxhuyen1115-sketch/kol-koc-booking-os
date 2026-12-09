import assert from 'node:assert/strict';
import test from 'node:test';
import { briefPrefillFromDirection, formatVnd, parseBriefAnswers } from '../../framework/core/campaign/brief';
import { DEFAULT_BRIEF_QUESTIONS, DEFAULT_TENANT_CONFIG } from '../../framework/core/config/tenantConfig';
import { chipsFor, pendingQuestionIds } from '../briefChips';

const q = (id: string) => DEFAULT_BRIEF_QUESTIONS.find((x) => x.id === id)!;

test('formatVnd rồi parse lại ra đúng số', () => {
  assert.equal(formatVnd(1_500_000), '1,5tr');
  assert.equal(formatVnd(800_000), '800k');
  assert.equal(formatVnd(3_000_000), '3tr');
  const r = parseBriefAnswers(DEFAULT_BRIEF_QUESTIONS, { ageRange: '18-30', gmvMin: '50tr', gmvWindowDays: '30', category: 'balo', budgetPerKolMax: formatVnd(1_500_000), collaborationTypes: 'hoa hồng' }, DEFAULT_TENANT_CONFIG);
  assert.ok(r.ok && r.criteria.budgetPerKolMax === 1_500_000);
});

test('brief điền sẵn từ sản phẩm và hướng đã chọn; campaign cũ thì không điền gì', () => {
  const pre = briefPrefillFromDirection({
    product: { id: 'p', name: 'Balo Senda', category: 'balo du lịch', price: 450_000 },
    direction: { id: 'd', title: 't', reason: 'r', kolType: 'k', collaboration: ['commission', 'gifting'], budgetPerKolVnd: 1_500_000 }
  });
  assert.deepEqual(pre, { category: 'balo du lịch', products: 'Balo Senda', budgetPerKolMax: '1,5tr', collaborationTypes: 'hoa hồng, gửi sản phẩm' });
  assert.deepEqual(briefPrefillFromDirection({}), {});
  // Giá trị điền sẵn phải qua được kiểm tra brief của server.
  const r = parseBriefAnswers(DEFAULT_BRIEF_QUESTIONS, { ageRange: '18-30', gmvMin: '50tr', gmvWindowDays: '30', ...pre }, DEFAULT_TENANT_CONFIG);
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.criteria.collaborationTypes, ['commission', 'gifting']);
});

test('chip theo từng câu; ngân sách bám hướng đã chọn', () => {
  assert.deepEqual(chipsFor(q('ageRange')), ['18-24', '18-30', '25-35', '30-45']);
  assert.deepEqual(chipsFor(q('budgetPerKolMax'), { budgetPerKolVnd: 1_500_000 }), ['750k', '1,5tr', '2,25tr', '3tr']);
  assert.deepEqual(chipsFor(q('budgetPerKolMax')), ['500k', '1tr', '3tr', '5tr']);
  assert.deepEqual(chipsFor(q('category'), { category: 'balo' }), ['balo']);
  assert.deepEqual(chipsFor({ id: 'voucher', label: 'x', kind: 'text', required: false }), []);
});

test('chỉ hỏi những câu chưa có câu trả lời', () => {
  const ids = pendingQuestionIds(DEFAULT_BRIEF_QUESTIONS, { category: 'balo', budgetPerKolMax: '1tr', collaborationTypes: ' ' });
  assert.deepEqual(ids, ['ageRange', 'gmvMin', 'gmvWindowDays', 'collaborationTypes']);
});
