import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CAMPAIGN_AGENT_CONFIG as cfg } from '../campaignAgent/config';
import {
  approveSuggestion,
  createSuggestedCampaign,
  editSuggestion,
  suggestCampaigns
} from '../campaignAgent/suggest';
import {
  BASE_BRIEF_QUESTIONS,
  briefToFilters,
  generateBriefQuestions,
  parseBriefAnswers,
  parseVndAmount
} from '../campaignAgent/brief';

test('đầu tháng 11 gợi ý 11.11, 12.12 và Tết (bắt đầu booking 11/12), kèm số cần liên hệ theo drop rate', () => {
  const s = suggestCampaigns(new Date('2026-11-01T00:00:00Z'), cfg);
  assert.deepEqual(s.map((x) => x.eventKey), ['11-11', '12-12', 'tet']);
  const dec = s[1];
  assert.equal(dec.name, 'Sale 12.12 & Noel 2026');
  assert.equal(dec.targetConfirmed, 25);
  assert.equal(dec.plannedContactCount, 125);
  assert.deepEqual(dec.expectedConfirmed, { min: 25, max: 37 });
  assert.equal(dec.period.start, '2026-11-12'); // 30 ngày trước 12/12
});

test('mốc đã qua tính sang năm sau; ngày bắt đầu không sớm hơn hôm nay', () => {
  const s = suggestCampaigns(new Date('2026-12-08T00:00:00Z'), cfg);
  assert.deepEqual(s.map((x) => x.eventKey), ['12-12', 'tet']); // 3.3 bắt đầu 6/2, ngoài cửa sổ 45 ngày
  assert.equal(s[0].period.start, '2026-12-08');
  assert.equal(s[1].peakDate, '2027-01-20');
});

test('checkpoint 1: chỉnh sửa tính lại số lượng; duyệt chuyển sang BRIEFING', () => {
  const [s] = suggestCampaigns(new Date('2026-11-20T00:00:00Z'), cfg);
  const c = createSuggestedCampaign(s, 'c1', '2026-11-20T00:00:00Z');
  assert.equal(c.status, 'SUGGESTED');
  const edited = editSuggestion(c, { targetConfirmed: 20, dropRateMax: 0.75 });
  assert.equal(edited.plannedContactCount, 80);
  const approved = approveSuggestion(edited);
  assert.equal(approved.status, 'BRIEFING');
  assert.deepEqual(approved.history.map((h) => h.to), ['SUGGESTED', 'APPROVED', 'BRIEFING']);
  assert.throws(() => editSuggestion(approved, { targetConfirmed: 5 }), /đề xuất/);
});

test('đọc số tiền kiểu Việt', () => {
  assert.equal(parseVndAmount('3tr'), 3_000_000);
  assert.equal(parseVndAmount('1,5 tỷ'), 1_500_000_000);
  assert.equal(parseVndAmount('500k'), 500_000);
  assert.equal(parseVndAmount('3.000.000đ'), 3_000_000);
  assert.equal(parseVndAmount('2.5 triệu'), 2_500_000);
  assert.equal(parseVndAmount('abc'), null);
});

test('sinh câu hỏi brief: đủ câu cố định + câu theo loại campaign; LLM lỗi thì dùng luật', async () => {
  const [s] = suggestCampaigns(new Date('2026-11-20T00:00:00Z'), cfg);
  const c = createSuggestedCampaign(s, 'c1');
  const failing = { generate: async () => { throw new Error('LLM down'); } };
  const qs = await generateBriefQuestions(c, failing);
  for (const base of BASE_BRIEF_QUESTIONS) assert.ok(qs.some((q) => q.id === base.id));
  assert.ok(qs.some((q) => q.id === 'voucher')); // campaign sale
  assert.ok(qs.some((q) => q.id === 'giftAngle')); // Noel
});

test('câu trả lời → campaign_brief có cấu trúc, và báo lỗi theo từng câu', async () => {
  const qs = await generateBriefQuestions(createSuggestedCampaign(suggestCampaigns(new Date('2026-11-20T00:00:00Z'), cfg)[0], 'c1'));
  const ok = parseBriefAnswers('c1', qs, {
    ageRange: '18-30', gmvMin: '100tr', gmvWindowDays: '30 ngày', category: 'Balo du lịch',
    budgetPerKolMax: '3tr', collaborationTypes: 'hoa hồng + gửi sản phẩm', voucher: 'SAKOS12'
  });
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.brief?.ageRange, { min: 18, max: 30 });
  assert.equal(ok.brief?.gmvMin, 100_000_000);
  assert.equal(ok.brief?.budgetPerKolMax, 3_000_000);
  assert.deepEqual(ok.brief?.collaborationTypes, ['commission', 'gifting']);
  assert.equal(Object.values(ok.brief?.extraAnswers ?? {})[0], 'SAKOS12');
  assert.deepEqual(briefToFilters(ok.brief!, 125), {
    category: 'Balo du lịch', gmvMin: 100_000_000, gmvWindowDays: 30, ageRange: { min: 18, max: 30 }, limit: 125
  });

  const bad = parseBriefAnswers('c1', qs, { ageRange: '5-200', gmvMin: 'nhiều', collaborationTypes: 'tùy' });
  assert.equal(bad.brief, null);
  assert.ok(bad.errors.ageRange && bad.errors.gmvMin && bad.errors.collaborationTypes);
  assert.equal(bad.errors.category, 'Bắt buộc trả lời.');
});
