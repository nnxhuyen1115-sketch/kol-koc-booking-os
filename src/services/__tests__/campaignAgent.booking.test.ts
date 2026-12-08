import assert from 'node:assert/strict';
import test from 'node:test';
import { addressFor, createMockChannelAdapter } from '../campaignAgent/adapters/channel';
import { approveFullRun, clearChannelBlock, runBookingTick } from '../campaignAgent/booking';
import { resolveConfig, type CampaignAgentConfig } from '../campaignAgent/config';
import { checkRateLimit, classifyReply, composeInvitation } from '../campaignAgent/messaging';
import { createCampaignAgentStore, memoryStoreIO } from '../campaignAgent/store';
import type { Campaign, CampaignBrief, Candidate, CampaignStatus } from '../campaignAgent/types';

const fast = (n: number) => ({ perHour: n, perDay: n * 10, minDelaySec: 0, maxDelaySec: 0, batchSize: 100 });

const brief: CampaignBrief = {
  campaignId: 'c1', ageRange: null, gmvMin: 100e6, gmvWindowDays: 30, category: 'Balo du lịch',
  budgetPerKolMax: 3_000_000, collaborationTypes: ['paid', 'gifting'],
  extraAnswers: { 'Sản phẩm/mẫu cụ thể cần booking': 'Balo Stargo 25L' }, updatedAt: ''
};

const cand = (i: number, contact: Partial<Candidate['contact']> = {}): Candidate => ({
  id: `cand${i}`, campaignId: 'c1', roundId: 'r1', kolId: `kol${i}`, displayName: `KOC ${i}`,
  metrics: { gmv: 150e6, followers: 50_000, conversionRate: 2, engagementRate: 5, age: null, category: 'Balo du lịch' },
  contact: { tiktokUrl: `https://www.tiktok.com/@koc${i}`, zalo: `09000000${String(i).padStart(2, '0')}`, email: `koc${i}@mail.com`, ...contact },
  score: 100 - i, approved: true, status: 'pending', dropReason: null, quotedPrice: null, followUpCount: 0, lastContactedAt: null
});

const setup = (opts: { n?: number; status?: CampaignStatus; cfg?: Partial<CampaignAgentConfig>; candidates?: Candidate[] } = {}) => {
  const store = createCampaignAgentStore(memoryStoreIO());
  const campaign: Campaign = {
    id: 'c1', name: 'Sale 12.12', period: { start: '2026-12-01', end: '2026-12-19' }, goal: 'x', targetConfirmed: 2,
    dropRateMin: 0.7, dropRateMax: 0.8, plannedContactCount: 10, status: opts.status ?? 'BOOKING', history: [], createdAt: '', updatedAt: ''
  };
  store.saveCampaign(campaign);
  store.saveBrief(brief);
  store.addRound({ id: 'r1', campaignId: 'c1', roundNo: 1, filters: { category: null, gmvMin: null, gmvWindowDays: null, ageRange: null, limit: 10 }, feedback: null, createdAt: '' });
  store.saveCandidates(opts.candidates ?? Array.from({ length: opts.n ?? 5 }, (_, i) => cand(i + 1)));
  const config = resolveConfig({
    trialSize: 3, maxFollowUps: 2, followUpIntervalDays: 2,
    rateLimits: { zalo: fast(100), gmail: fast(100), tiktok: fast(100) }, ...opts.cfg
  });
  let clock = new Date('2026-12-08T09:00:00.000Z').getTime();
  const zalo = createMockChannelAdapter('zalo');
  const gmail = createMockChannelAdapter('gmail');
  const tiktok = createMockChannelAdapter('tiktok');
  const deps = {
    store, config, adapters: { zalo, gmail, tiktok } as any,
    now: () => new Date(clock).toISOString(), sleep: async () => {}, rng: () => 0
  };
  return { store, deps, zalo, gmail, tiktok, advanceHours: (h: number) => { clock += h * 3_600_000; } };
};

test('không gửi tin khi danh sách chưa duyệt (campaign chưa ở BOOKING)', async () => {
  for (const status of ['LIST_REVIEW', 'RESEARCHING', 'SUGGESTED'] as CampaignStatus[]) {
    const { deps, zalo, gmail } = setup({ status });
    await assert.rejects(runBookingTick(deps, 'c1'), /chưa được duyệt/);
    assert.equal(zalo.sent.length + gmail.sent.length, 0);
  }
});

test('chỉ gửi cho người được duyệt; chạy thử chỉ N người đầu, user cho phép mới chạy cả danh sách', async () => {
  const list = [1, 2, 3, 4, 5].map((i) => cand(i));
  list[0] = { ...list[0], approved: false };
  const { deps, zalo, store } = setup({ candidates: list });
  const r1 = await runBookingTick(deps, 'c1');
  assert.equal(r1.sent, 3);
  assert.deepEqual(zalo.sent.map((s) => s.to.displayName), ['KOC 2', 'KOC 3', 'KOC 4']); // theo điểm, bỏ KOC 1 (bị bỏ chọn)
  assert.equal((await runBookingTick(deps, 'c1')).sent, 0); // vẫn đang chạy thử
  approveFullRun(deps, 'c1');
  assert.equal((await runBookingTick(deps, 'c1')).sent, 1);
  assert.ok(!zalo.sent.some((s) => s.to.displayName === 'KOC 1'));
  assert.equal(store.getCampaign('c1')?.booking?.mode, 'full');
});

test('rate limit theo kênh: đủ số tin/giờ thì dừng, sang giờ sau gửi tiếp', async () => {
  const { deps, zalo, advanceHours } = setup({ cfg: { trialSize: 10, rateLimits: { zalo: fast(2), gmail: fast(100), tiktok: fast(100) }, channelPriority: ['zalo'] } });
  const r = await runBookingTick(deps, 'c1');
  assert.equal(r.sent, 2);
  assert.deepEqual(r.waitingRateLimit, ['zalo']);
  advanceHours(1);
  assert.equal((await runBookingTick(deps, 'c1')).sent, 2);
  assert.equal(zalo.sent.length, 4);
  assert.equal(checkRateLimit(deps.store.load().attempts, 'zalo', new Date('2026-12-08T10:30:00Z'), fast(2)).hourCount, 2);
});

test('chống gửi trùng: chạy lại không liên hệ lặp; tin "queued" chưa rõ kết quả không gửi lại', async () => {
  const { deps, zalo, store } = setup({ n: 2, cfg: { trialSize: 10 } });
  await runBookingTick(deps, 'c1');
  // giả lập crash: candidate vẫn pending nhưng đã có attempt 'queued' trên zalo
  store.saveCandidates([cand(3)]);
  store.saveAttempt({ id: 'q', candidateId: 'cand3', campaignId: 'c1', channel: 'zalo', sequence: 0, status: 'queued', idempotencyKey: 'c1:kol3:zalo:0', recipient: '0900000003', message: '', externalId: null, threadId: null, sentAt: null, repliedAt: null, error: null });
  store.saveCandidates([{ ...store.listCandidates('c1').find((c) => c.id === 'cand1')!, status: 'pending' }]); // ép trạng thái về pending
  const r = await runBookingTick(deps, 'c1');
  assert.equal(r.sent, 0);
  assert.equal(zalo.sent.length, 2);
  assert.ok(store.getCampaign('c1')?.booking?.alerts.some((a) => /chưa rõ đã gửi/.test(a.message)));
});

test('kênh bị hạn chế → dừng kênh đó, fallback sang Gmail', async () => {
  const { deps, zalo, gmail, store } = setup({ n: 3, cfg: { trialSize: 10 } });
  (zalo as any).sendMessage = async () => { const { ChannelRestrictedError } = await import('../campaignAgent/adapters/channel'); throw new ChannelRestrictedError('zalo', 'Zalo chặn gửi tin cho người lạ'); };
  const r = await runBookingTick(deps, 'c1');
  assert.deepEqual(r.blocked, ['zalo']);
  assert.equal(gmail.sent.length, 3);
  assert.ok(store.listCandidates('c1').every((c) => c.contactChannel === 'gmail'));
});

test('phiên Zalo hết hạn: dừng, báo user, không gửi tiếp kể cả tick sau, tới khi user mở lại kênh', async () => {
  const { deps, zalo, store } = setup({ n: 5, cfg: { trialSize: 10, channelPriority: ['zalo'] } });
  (zalo as any).sendMessage = (() => {
    const orig = zalo.sendMessage.bind(zalo);
    let n = 0;
    return async (...a: any[]) => { if (++n === 3) { const { SessionExpiredError } = await import('../campaignAgent/adapters/channel'); throw new SessionExpiredError('zalo', 'captcha', 'Zalo yêu cầu captcha'); } return (orig as any)(...a); };
  })();
  const r = await runBookingTick(deps, 'c1');
  assert.equal(r.sent, 2);
  assert.deepEqual(r.blocked, ['zalo']);
  const alerts = store.getCampaign('c1')?.booking?.alerts ?? [];
  assert.ok(alerts.some((a) => /đăng nhập lại/.test(a.message)));
  assert.equal((await runBookingTick(deps, 'c1')).sent, 0);
  assert.equal(store.getCampaign('c1')?.booking?.channelBlocks.zalo?.kind, 'session');
  clearChannelBlock(deps, 'c1', 'zalo');
  assert.ok((await runBookingTick(deps, 'c1')).sent > 0);
});

test('checkSession báo đăng xuất trước khi gửi → không gửi gì trên kênh đó', async () => {
  const { deps, zalo, gmail } = setup({ n: 2, cfg: { trialSize: 10 } });
  zalo.setSession({ ok: false, problem: 'verification', message: 'Zalo yêu cầu xác minh thiết bị' });
  const r = await runBookingTick(deps, 'c1');
  assert.equal(zalo.sent.length, 0);
  assert.equal(gmail.sent.length, 2); // fallback
  assert.deepEqual(r.blocked, ['zalo']);
});

test('đọc phản hồi: đồng ý → confirmed, báo giá vượt ngân sách → over_budget, từ chối, hỏi thêm', async () => {
  const { deps, zalo, store } = setup({ n: 4, cfg: { trialSize: 10 } });
  await runBookingTick(deps, 'c1');
  const at = '2026-12-08T10:00:00.000Z';
  const reply = (i: number, text: string) => zalo.pushReply({ channel: 'zalo', address: `09000000${String(i).padStart(2, '0')}`, threadId: null, text, receivedAt: at, externalId: `r${i}` });
  reply(1, 'Ok chị, em nhận nha');
  reply(2, 'Giá booking bên em 5tr/video ạ');
  reply(3, 'Dạ em xin phép không nhận ạ');
  reply(4, 'Sản phẩm này màu gì vậy chị?');
  const r = await runBookingTick(deps, 'c1');
  assert.equal(r.replies, 4);
  const byId = Object.fromEntries(store.listCandidates('c1').map((c) => [c.id, c]));
  assert.equal(byId.cand1.status, 'confirmed');
  assert.equal(byId.cand2.status, 'over_budget');
  assert.equal(byId.cand2.dropReason, 'over_budget');
  assert.equal(byId.cand2.quotedPrice, 5_000_000);
  assert.equal(byId.cand3.status, 'declined');
  assert.equal(byId.cand4.status, 'replied');
  assert.equal(byId.cand4.needsHuman, true);
});

test('follow-up đủ M lần cách N ngày rồi mới no_response; xong hết thì campaign DONE', async () => {
  const { deps, zalo, store, advanceHours } = setup({ n: 1, cfg: { trialSize: 10 } });
  await runBookingTick(deps, 'c1');
  advanceHours(24);
  assert.equal((await runBookingTick(deps, 'c1')).followUps, 0); // chưa đủ 2 ngày
  advanceHours(24);
  assert.equal((await runBookingTick(deps, 'c1')).followUps, 1);
  advanceHours(48);
  assert.equal((await runBookingTick(deps, 'c1')).followUps, 1);
  assert.equal(store.listCandidates('c1')[0].followUpCount, 2);
  advanceHours(48);
  const r = await runBookingTick(deps, 'c1');
  assert.equal(r.dropped, 1);
  assert.equal(store.listCandidates('c1')[0].status, 'no_response');
  assert.equal(zalo.sent.length, 3); // 1 lời mời + 2 follow-up
  assert.equal(r.done, true);
  assert.equal(store.getCampaign('c1')?.status, 'DONE');
});

test('không có kênh liên hệ → đánh dấu cần người xử lý, không gửi', async () => {
  const { deps, zalo, gmail, tiktok, store } = setup({ candidates: [cand(1, { zalo: null, email: null, tiktokUrl: null })] });
  await runBookingTick(deps, 'c1');
  assert.equal(zalo.sent.length + gmail.sent.length + tiktok.sent.length, 0);
  assert.equal(store.listCandidates('c1')[0].needsHuman, true);
});

test('template cá nhân hóa: 20 người nhận 20 tin khác nhau, có nhiều biến thể', () => {
  const campaign = { id: 'c1', name: 'Sale 12.12' } as Campaign;
  const bodies = Array.from({ length: 20 }, (_, i) => composeInvitation(cand(i + 1), campaign, brief, 'zalo').body);
  assert.equal(new Set(bodies).size, 20);
  assert.ok(new Set(bodies.map((b) => b.split('!')[0].replace(/KOC \d+/, ''))).size >= 2);
  assert.match(bodies[0], /Balo Stargo 25L/);
  assert.match(composeInvitation(cand(1), campaign, brief, 'gmail').subject ?? '', /Hợp tác/);
});

test('phân loại phản hồi và chuẩn hóa địa chỉ', () => {
  assert.deepEqual(classifyReply('Báo giá: 2.500.000đ'), { intent: 'quote', price: 2_500_000 });
  assert.equal(classifyReply('oke chị ơi').intent, 'agree');
  assert.equal(classifyReply('em kín lịch rồi ạ').intent, 'decline');
  assert.equal(classifyReply('Bên mình gửi mẫu khi nào ạ?').intent, 'question');
  assert.equal(addressFor(cand(1, { zalo: '+84 912 345 678' }), 'zalo'), '0912345678');
  assert.equal(addressFor(cand(1, { email: 'sai-email' }), 'gmail'), null);
  assert.equal(addressFor(cand(1), 'tiktok'), 'koc1');
});

test('người nhận không có trên Zalo → thử Gmail, không tính là Zalo lỗi', async () => {
  const { deps, gmail, store } = setup({ n: 4, cfg: { trialSize: 10 } });
  const { createMockChannelAdapter: mk } = await import('../campaignAgent/adapters/channel');
  const zalo = mk('zalo', { failAt: { 1: 'unavailable', 2: 'unavailable', 3: 'unavailable', 4: 'unavailable' } });
  deps.adapters.zalo = zalo;
  const r = await runBookingTick(deps, 'c1');
  assert.equal(gmail.sent.length, 4);
  assert.deepEqual(r.blocked, []);
  assert.equal(store.getCampaign('c1')?.booking?.consecutiveErrors.zalo ?? 0, 0);
});
