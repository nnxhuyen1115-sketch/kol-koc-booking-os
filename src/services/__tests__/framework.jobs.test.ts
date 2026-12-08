import assert from 'node:assert/strict';
import test from 'node:test';
import { channelRepo } from '../../framework/storage/channelStore';
import { openFrameworkDb } from '../../framework/storage/db';
import { createJobWorkerQueue, laneOf, tenantJobs } from '../../framework/storage/jobQueue';
import { createPlatformStore } from '../../framework/storage/tenantStore';

const setup = () => {
  const db = openFrameworkDb(':memory:');
  const p = createPlatformStore(db);
  p.createTenant({ tenantId: 'acme', name: 'Acme' });
  p.createTenant({ tenantId: 'globex', name: 'Globex' });
  let t = new Date('2026-12-01T00:00:00.000Z').getTime();
  const now = () => new Date(t);
  const advance = (ms: number) => (t += ms);
  return { db, p, now, advance, q: createJobWorkerQueue(db, now), jobs: (id: string) => tenantJobs(db, id, now), ch: (id: string) => channelRepo(db, id) };
};

test('queue: job gắn tenant; enqueue trùng khóa không tạo job mới; tenant khác không thấy', () => {
  const { jobs } = setup();
  const a = jobs('acme').enqueue({ kind: 'send', lane: laneOf('zalo', 'main'), payload: { n: 1 }, dedupeKey: 'k1' });
  const b = jobs('acme').enqueue({ kind: 'send', lane: laneOf('zalo', 'main'), payload: { n: 2 }, dedupeKey: 'k1' });
  assert.equal(a.created, true);
  assert.equal(b.created, false);
  assert.equal(b.job.id, a.job.id);
  assert.equal(jobs('globex').enqueue({ kind: 'send', payload: {}, dedupeKey: 'k1' }).created, true);
  assert.equal(jobs('acme').list().length, 1);
  assert.ok(jobs('globex').list().every((j) => j.tenantId === 'globex'));
});

test('queue: mỗi (tenant, lane) chạy tuần tự; tenant khác và lane khác chạy song song', () => {
  const { jobs, q } = setup();
  jobs('acme').enqueue({ kind: 'send', lane: 'zalo:main', payload: { i: 1 } });
  jobs('acme').enqueue({ kind: 'send', lane: 'zalo:main', payload: { i: 2 } });
  jobs('acme').enqueue({ kind: 'send', lane: 'gmail:main', payload: { i: 3 } });
  jobs('globex').enqueue({ kind: 'send', lane: 'zalo:main', payload: { i: 4 } });
  const claimed = [q.claim('w1'), q.claim('w2'), q.claim('w3'), q.claim('w4')];
  assert.deepEqual(claimed.slice(0, 3).map((j) => j?.payload.i).sort(), [1, 3, 4]);
  assert.equal(claimed[3], null); // job 2 chờ job 1 cùng lane
  q.complete(claimed.find((j) => j?.payload.i === 1)!);
  assert.equal(q.claim('w1')?.payload.i, 2);
});

test('queue: lane của tài khoản bị dừng thì job chờ; chỉ tenant đó bị dừng; mở lại thì chạy tiếp', () => {
  const { jobs, q, ch } = setup();
  ch('acme').ensure('zalo');
  ch('acme').pause('zalo', 'main', 'paused_session', 'Zalo đăng xuất');
  jobs('acme').enqueue({ kind: 'send', lane: 'zalo:main', payload: { t: 'acme' } });
  jobs('globex').enqueue({ kind: 'send', lane: 'zalo:main', payload: { t: 'globex' } });
  assert.equal(q.claim('w')?.payload.t, 'globex');
  assert.equal(q.claim('w'), null);
  assert.equal(ch('acme').notifications()[0].kind, 'channel.paused_session');
  assert.equal(ch('globex').notifications().length, 0);
  ch('acme').pause('zalo', 'main', 'paused_session', 'lặp lại');
  assert.equal(ch('acme').notifications().length, 1); // không báo lặp
  ch('acme').resume('zalo', 'main', 'u1');
  assert.equal(ch('acme').notifications().length, 0);
  assert.equal(q.claim('w')?.payload.t, 'acme');
});

test('queue: tenant bị khóa không chạy job; lease hết hạn thì job được nhận lại', () => {
  const { jobs, q, p, advance } = setup();
  jobs('acme').enqueue({ kind: 'tick', payload: {} });
  p.setTenantStatus('acme', 'suspended');
  assert.equal(q.claim('w'), null);
  p.setTenantStatus('acme', 'active');
  const j = q.claim('w1', 60_000)!;
  assert.equal(q.claim('w2'), null);
  advance(61_000);
  assert.equal(q.claim('w2')?.id, j.id); // worker 1 chết, lease hết → nhận lại
});

test('queue: thử lại có giới hạn với backoff; lỗi không thử lại được thì failed ngay; hoãn không tính lượt', () => {
  const { jobs, q, advance } = setup();
  jobs('acme').enqueue({ kind: 'send', payload: {}, maxAttempts: 2 });
  let j = q.claim('w')!;
  assert.equal(q.fail(j, 'mạng lỗi', true), 'queued');
  assert.equal(q.claim('w'), null); // đang chờ backoff 30s
  advance(30_000);
  j = q.claim('w')!;
  q.defer(j, new Date(Date.parse(j.runAt) + 3_600_000), 'chạm rate limit');
  advance(3_600_000);
  j = q.claim('w')!;
  assert.equal(j.attempts, 1);
  assert.equal(q.fail(j, 'mạng lỗi', true), 'failed');
  jobs('acme').enqueue({ kind: 'send', payload: {} });
  assert.equal(q.fail(q.claim('w')!, 'key sai', false), 'failed');
  assert.deepEqual(jobs('acme').list().map((x) => x.status), ['failed', 'failed']);
});
