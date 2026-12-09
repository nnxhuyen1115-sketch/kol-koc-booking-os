import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createMockChannelAdapter, createMockResearchProvider } from '../../../plugins/mock';
import { bookingEngine, JOB } from '../../framework/app/bookingEngine';
import { campaignService, type AppDeps } from '../../framework/app/campaignService';
import { researchService } from '../../framework/app/researchService';
import { createWorker } from '../../framework/app/worker';
import { classifyReply, composeMessage, nextSendDelayMs, pickTemplate } from '../../framework/core/booking/messaging';
import { DEFAULT_TENANT_CONFIG } from '../../framework/core/config/tenantConfig';
import { createPluginRegistry } from '../../framework/core/plugins/registry';
import type { Role } from '../../framework/core/tenancy/roles';
import { campaignRepo } from '../../framework/storage/campaignStore';
import { channelRepo } from '../../framework/storage/channelStore';
import { openFrameworkDb } from '../../framework/storage/db';
import { laneOf, tenantJobs } from '../../framework/storage/jobQueue';
import { createSecretStore } from '../../framework/storage/pluginContext';
import { createTenantKeyring } from '../../framework/storage/tenantKeys';
import { createPlatformStore, tenantScope } from '../../framework/storage/tenantStore';

const HOUR = 3_600_000;
const RL = { perHour: 50, perDay: 200, minDelaySec: 0, maxDelaySec: 0, batchSize: 10, batchPauseSec: 0 };

const setup = (opts: { chat?: Parameters<typeof createMockChannelAdapter>[0]; config?: Record<string, unknown> } = {}) => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  let t = new Date('2026-12-01T08:00:00.000Z').getTime();
  const now = () => new Date(t);
  const advance = (ms: number) => (t += ms);
  const keyring = createTenantKeyring(db, crypto.randomBytes(32));
  const registry = createPluginRegistry();
  const chat = createMockChannelAdapter({ id: 'mock-chat', ...opts.chat });
  const mail = createMockChannelAdapter({ id: 'mock-mail', addressKind: 'email' });
  registry.register(createMockResearchProvider()).register(chat).register(mail);
  for (const id of ['acme', 'globex']) {
    tenantScope(db, id).setConfig(
      { research: { providers: ['mock-research'] }, channels: { priority: ['mock-chat', 'mock-mail'], fallback: true }, rateLimits: { 'mock-chat': RL, 'mock-mail': RL }, trialSize: 3, followUp: { maxCount: 1, intervalDays: 2 }, ...opts.config },
      null
    );
  }
  let n = 0;
  const deps: AppDeps = { db, registry, plugin: { db, keyring, secrets: createSecretStore(db, keyring), logSink: () => {}, now }, now, newId: () => `id-${++n}` };
  const ctx = (tenantId: string, ...roles: Role[]) => ({ tenantId, userId: `${tenantId}-${roles.join('-')}`, roles });
  const worker = createWorker(deps);
  /** Đưa một campaign của tenant tới LIST_REVIEW với 20 ứng viên. */
  const toReview = async (tenantId: string) => {
    const svc = campaignService(deps, ctx(tenantId, 'owner'));
    const c = svc.createCampaign({ name: 'Hè', campaignType: 'seasonal', goal: 'Balo', targetConfirmed: 4 });
    campaignService(deps, ctx(tenantId, 'approver')).approveSuggestion(c.id);
    const r = await svc.submitBrief(c.id, { ageRange: '18-30', gmvMin: '60tr', gmvWindowDays: '30', category: 'balo du lịch', budgetPerKolMax: '3tr', collaborationTypes: 'hoa hồng' });
    assert.ok(r.ok);
    await researchService(deps, ctx(tenantId, 'owner')).run(c.id);
    return c.id;
  };
  const approve = (tenantId: string, id: string) => researchService(deps, ctx(tenantId, 'approver')).approveList(id);
  const tick = (tenantId: string, id: string) => bookingEngine(deps, tenantId).tick(id);
  const repo = (tenantId: string) => campaignRepo(db, tenantId);
  return { db, deps, chat, mail, worker, advance, now, toReview, approve, tick, repo, ctx };
};

test('mẫu tin: chọn mẫu cụ thể nhất theo kênh/loại/ngôn ngữ; điền biến; biến thể ổn định', () => {
  const templates = [
    ...DEFAULT_TENANT_CONFIG.messageTemplates,
    { id: 'zalo-sale', kind: 'invitation' as const, channel: 'zalo', campaignType: 'double-day', language: 'vi', variants: ['Hi {name}, sale {campaign} nè!'] },
    { id: 'en', kind: 'invitation' as const, channel: '*', campaignType: '*', language: 'en', variants: ['Hello {name}'] }
  ];
  assert.equal(pickTemplate(templates, 'invitation', 'zalo', 'double-day', 'vi').id, 'zalo-sale');
  assert.equal(pickTemplate(templates, 'invitation', 'gmail', 'double-day', 'vi').id, 'default-invite-vi');
  assert.equal(pickTemplate(templates, 'invitation', 'gmail', 'x', 'en').id, 'en');
  const cand = { id: 'k1', creator: { displayName: 'Lan', metrics: { gmv: 1e8 } } } as never;
  const camp = { id: 'c1', name: '12.12', campaignType: 'double-day' } as never;
  const m = composeMessage('invitation', cand, camp, null, 'zalo', 0, { messageTemplates: templates, language: 'vi' }, 'team A');
  assert.equal(m.body, 'Hi Lan, sale 12.12 nè!');
  const d1 = composeMessage('invitation', cand, camp, null, 'gmail', 0, { ...DEFAULT_TENANT_CONFIG }, 'team A');
  assert.deepEqual(d1, composeMessage('invitation', cand, camp, null, 'gmail', 0, { ...DEFAULT_TENANT_CONFIG }, 'team A'));
  assert.ok(!/\{\w+\}/.test(d1.body));
  assert.equal(d1.subject, '[Hợp tác] 12.12 – mời Lan');
});

test('phân loại phản hồi: từ chối > báo giá > đồng ý > câu hỏi', () => {
  assert.equal(classifyReply('Dạ em xin phép không nhận ạ').intent, 'decline');
  assert.deepEqual(classifyReply('Giá booking bên em 5tr/video nha'), { intent: 'quote', price: 5_000_000 });
  assert.equal(classifyReply('Ok mình nhận nha').intent, 'agree');
  assert.equal(classifyReply('Sản phẩm màu gì vậy ạ?').intent, 'question');
});

test('human-in-the-loop: không gửi khi chưa duyệt danh sách, kể cả khi có job gửi bị chèn vào queue', async () => {
  const s = setup();
  const id = await s.toReview('acme');
  const cand = s.repo('acme').listCandidates(id)[0];
  tenantJobs(s.db, 'acme', s.now).enqueue({ kind: JOB.send, lane: laneOf('mock-chat', 'main'), campaignId: id, payload: { campaignId: id, candidateId: cand.id, channel: 'mock-chat', accountId: 'main', sequence: 0 } });
  assert.equal(s.tick('acme', id).skipped, 'Campaign không ở bước booking.');
  await s.worker.drain();
  assert.equal(s.chat.sent.length, 0);
  assert.equal(tenantJobs(s.db, 'acme').list()[0].status, 'cancelled');

  // Đã duyệt nhưng người nhận không nằm trong danh sách được duyệt → vẫn không gửi.
  s.repo('acme').updateCandidate({ ...cand, approved: false });
  s.approve('acme', id);
  tenantJobs(s.db, 'acme', s.now).enqueue({ kind: JOB.send, lane: laneOf('mock-chat', 'main'), campaignId: id, payload: { campaignId: id, candidateId: cand.id, channel: 'mock-chat', accountId: 'main', sequence: 0 } });
  await s.worker.drain();
  assert.ok(!s.chat.sent.some((x) => x.message.recipient.displayName === cand.creator.displayName));
  assert.ok(tenantScope(s.db, 'acme').listAudit().some((a) => a.action === 'booking.send.blocked'));
});

test('chạy thử gửi trialSize người điểm cao nhất; approver cho chạy toàn bộ thì gửi phần còn lại; không gửi trùng', async () => {
  const s = setup();
  const id = await s.toReview('acme');
  s.approve('acme', id);
  assert.equal(s.tick('acme', id).enqueuedInvites, 3);
  assert.equal(s.tick('acme', id).enqueuedInvites, 0); // tick lặp không xếp trùng
  await s.worker.drain();
  assert.equal(s.chat.sent.length, 3);
  const top3 = s.repo('acme').listCandidates(id).slice(0, 3).map((c) => c.creator.displayName).sort();
  assert.deepEqual(s.chat.sent.map((x) => x.message.recipient.displayName).sort(), top3);
  assert.ok(s.chat.sent.every((x) => x.tenantId === 'acme' && x.message.body.includes('team booking Acme')));
  s.tick('acme', id);
  await s.worker.drain();
  assert.equal(s.chat.sent.length, 3); // vẫn ở chạy thử

  researchService(s.deps, s.ctx('acme', 'approver')).approveFullRun(id);
  s.tick('acme', id);
  await s.worker.drain();
  assert.equal(s.chat.sent.length, 20);
  assert.equal(new Set(s.chat.sent.map((x) => x.message.idempotencyKey)).size, 20);
});

test('rate limit theo (tenant, kênh): tenant A chạm giới hạn không ảnh hưởng tenant B; qua giờ thì gửi tiếp', async () => {
  const s = setup({ config: { trialSize: 5 } });
  tenantScope(s.db, 'acme').setConfig({ research: { providers: ['mock-research'] }, channels: { priority: ['mock-chat'], fallback: false }, rateLimits: { 'mock-chat': { ...RL, perHour: 2 } }, trialSize: 5 }, null);
  const a = await s.toReview('acme');
  const b = await s.toReview('globex');
  s.approve('acme', a);
  s.approve('globex', b);
  s.tick('acme', a);
  s.tick('globex', b);
  await s.worker.drain();
  const count = (t: string) => s.chat.sent.filter((x) => x.tenantId === t).length;
  assert.equal(count('acme'), 2);
  assert.equal(count('globex'), 5);
  s.advance(HOUR + 2000);
  await s.worker.drain();
  assert.equal(count('acme'), 4);
});

test('phiên hết hạn: dừng ngay kênh của đúng tenant đó, báo người dùng tenant đó; tenant khác vẫn chạy; đăng nhập lại thì chạy tiếp, không gửi trùng', async () => {
  const s = setup({ chat: { failAt: { 2: 'session' } } });
  const a = await s.toReview('acme');
  const b = await s.toReview('globex');
  s.approve('acme', a);
  s.approve('globex', b);
  s.tick('acme', a);
  await s.worker.drain(); // acme: tin 1 gửi được, tin 2 → hết phiên
  s.tick('globex', b);
  await s.worker.drain();
  const count = (t: string) => s.chat.sent.filter((x) => x.tenantId === t).length;
  assert.equal(count('acme'), 1);
  assert.equal(count('globex'), 3);
  assert.equal(channelRepo(s.db, 'acme').get('mock-chat', 'main')?.status, 'paused_session');
  assert.equal(channelRepo(s.db, 'globex').get('mock-chat', 'main')?.status, 'active');
  assert.match(channelRepo(s.db, 'acme').notifications()[0].message, /đăng nhập lại/);
  assert.equal(channelRepo(s.db, 'globex').notifications().length, 0);
  // Job của acme vẫn chờ (không bị mất, không bị chạy).
  assert.equal(tenantJobs(s.db, 'acme').list({ statuses: ['queued'] }).length, 2);

  s.chat.setSession('ok', 'acme');
  channelRepo(s.db, 'acme').resume('mock-chat', 'main', 'acme-owner');
  await s.worker.drain();
  assert.equal(count('acme'), 3);
  assert.equal(new Set(s.chat.sent.filter((x) => x.tenantId === 'acme').map((x) => x.message.idempotencyKey)).size, 3);
});

test('người nhận không dùng kênh chính → tự chuyển kênh dự phòng (fallback)', async () => {
  const s = setup();
  const id = await s.toReview('acme');
  const top = s.repo('acme').listCandidates(id)[0];
  const zaloAddr = top.creator.contacts.find((c) => c.channel === 'mock-chat')!.address;
  const s2 = setup({ chat: { unavailable: [zaloAddr] } });
  const id2 = await s2.toReview('acme');
  s2.approve('acme', id2);
  s2.tick('acme', id2);
  await s2.worker.drain();
  assert.equal(s2.chat.sent.length, 2);
  assert.equal(s2.mail.sent.length, 1);
  const c = s2.repo('acme').listCandidates(id2).find((x) => x.creator.displayName === top.creator.displayName)!;
  assert.equal(c.contactChannel, 'mock-mail');
});

test('lần gửi trước không rõ kết quả (attempt còn queued) → KHÔNG gửi lại, chuyển người xử lý', async () => {
  const s = setup();
  const id = await s.toReview('acme');
  s.approve('acme', id);
  const c = s.repo('acme').listCandidates(id)[0];
  s.repo('acme').reserveAttempt({ campaignId: id, candidateId: c.id, channel: 'mock-chat', accountId: 'main', sequence: 0, idempotencyKey: `${id}:${c.id}:mock-chat:0`, recipient: 'x', subject: null, body: 'x' });
  s.tick('acme', id);
  await s.worker.drain();
  assert.ok(!s.chat.sent.some((x) => x.message.recipient.displayName === c.creator.displayName));
  assert.equal(s.repo('acme').getCandidate(c.id)?.needsHuman, true);
});

test('phản hồi: đồng ý → confirmed; báo giá vượt ngân sách → over_budget; từ chối; hỏi thêm → cần người; follow-up rồi no_response; xong → DONE', async () => {
  const s = setup();
  const id = await s.toReview('acme');
  // Thu gọn danh sách duyệt còn 4 người để kết thúc được campaign.
  const list = s.repo('acme').listCandidates(id);
  researchService(s.deps, s.ctx('acme', 'owner')).setApproval(id, list.slice(4).map((c) => c.id), false);
  s.approve('acme', id);
  researchService(s.deps, s.ctx('acme', 'approver')).approveFullRun(id);
  s.tick('acme', id);
  await s.worker.drain();
  const sent = s.chat.sent;
  assert.equal(sent.length, 4);
  const [a, b, c, d] = sent.map((x) => x.result.threadKey);
  s.chat.addReply(a, 'Ok mình nhận nha');
  s.chat.addReply(b, 'Giá booking bên em 5tr/video ạ');
  s.chat.addReply(c, 'Sản phẩm màu gì vậy ạ?');
  s.tick('acme', id);
  await s.worker.drain();
  const byName = (i: number) => s.repo('acme').listCandidates(id).find((x) => x.creator.displayName === sent[i].message.recipient.displayName)!;
  assert.equal(byName(0).status, 'confirmed');
  assert.deepEqual([byName(1).status, byName(1).quotedPriceVnd], ['over_budget', 5_000_000]);
  assert.deepEqual([byName(2).status, byName(2).needsHuman], ['replied', true]);
  assert.equal(byName(3).status, 'contacted');
  // Mỗi phản hồi mới thành một thông báo trong hệ thống, chỉ tenant đó thấy, không lặp khi đọc lại.
  const replyNotes = () => channelRepo(s.db, 'acme').notifications().filter((n) => n.kind === 'booking.reply');
  assert.equal(replyNotes().length, 3);
  assert.ok(replyNotes().every((n) => n.level === 'info' && n.campaignId === id));
  assert.ok(replyNotes().some((n) => n.message.includes(sent[0].message.recipient.displayName) && /đồng ý/.test(n.message)));
  assert.ok(replyNotes().some((n) => /vượt ngân sách/.test(n.message)));
  assert.equal(channelRepo(s.db, 'globex').notifications().length, 0);
  s.tick('acme', id);
  await s.worker.drain();
  assert.equal(replyNotes().length, 3, 'đọc lại không tạo thông báo trùng');

  s.advance(2 * 24 * HOUR + 1000);
  s.tick('acme', id);
  await s.worker.drain();
  assert.equal(byName(3).followUpCount, 1);
  assert.equal(s.chat.sent.length, 5);
  s.advance(2 * 24 * HOUR + 1000);
  s.tick('acme', id);
  assert.equal(byName(3).status, 'no_response');
  s.chat.addReply(c, 'Thôi ạ, em kín lịch rồi');
  s.tick('acme', id);
  await s.worker.drain();
  assert.equal(byName(2).status, 'declined');
  s.tick('acme', id);
  assert.equal(s.repo('acme').mustCampaign(id).status, 'DONE');
  void d;
});

test('tự động: approver duyệt danh sách xong là worker tự gửi chạy thử (không cần bấm), cho chạy toàn bộ thì tự gửi tiếp; tắt autoStartOnApproval thì không tự gửi', async () => {
  const s = setup();
  const id = await s.toReview('acme');
  await s.worker.drain(50);
  assert.equal(s.chat.sent.length, 0, 'chưa duyệt thì không gửi gì');
  s.approve('acme', id);
  assert.equal(s.repo('acme').getCampaign(id)!.booking!.autoRun, true);
  await s.worker.drain(50);
  assert.equal(s.chat.sent.length, 3, 'tự gửi đúng trialSize sau khi duyệt');
  researchService(s.deps, s.ctx('acme', 'approver')).approveFullRun(id);
  for (let i = 0; i < 5; i++) {
    s.advance(HOUR);
    await s.worker.drain(100);
  }
  assert.ok(s.chat.sent.length > 3, 'chạy toàn bộ thì tự gửi tiếp');
  assert.ok(s.chat.sent.every((x) => x.tenantId === 'acme'));

  const s2 = setup({ config: { autoStartOnApproval: false } });
  const id2 = await s2.toReview('acme');
  s2.approve('acme', id2);
  await s2.worker.drain(50);
  assert.equal(s2.chat.sent.length, 0, 'tắt tự động thì chờ người bấm chạy');
});

test('gửi theo lô nhỏ: hết lô thì nghỉ dài, trong lô chỉ delay ngẫu nhiên', () => {
  const limit = { perHour: 50, perDay: 200, minDelaySec: 10, maxDelaySec: 20, batchSize: 5, batchPauseSec: 600 };
  const mid = () => 0.5;
  assert.equal(nextSendDelayMs(limit, 3, mid), 15_000); // trong lô
  assert.equal(nextSendDelayMs(limit, 5, mid), 600_000); // vừa hết lô 5 tin
  assert.equal(nextSendDelayMs(limit, 10, () => 0), 450_000); // nghỉ dài có dao động ±25%
  assert.equal(nextSendDelayMs({ ...limit, batchPauseSec: undefined }, 5, mid), 900_000); // mặc định 15 phút
});

test('engine: gửi hết một lô thì kênh nghỉ dài trước tin kế tiếp', async () => {
  const s = setup({ config: { trialSize: 5, rateLimits: { 'mock-chat': { ...RL, batchSize: 2, batchPauseSec: 600 }, 'mock-mail': RL } } });
  const id = await s.toReview('acme');
  s.approve('acme', id);
  s.tick('acme', id);
  await s.worker.drain();
  assert.equal(s.chat.sent.length, 2); // một lô 2 tin rồi nghỉ
  s.advance(601_000 * 1.25);
  await s.worker.drain();
  assert.equal(s.chat.sent.length, 4);
});
