import crypto from 'node:crypto';
import { tx, type Db } from './db';

export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

export interface Job<P = Record<string, unknown>> {
  tenantId: string;
  id: string;
  kind: string;
  /** "kênh:tài khoản" cho job gửi/đọc tin; '' cho job không gắn kênh. */
  lane: string;
  campaignId: string | null;
  payload: P;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAt: string;
  dedupeKey: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface EnqueueInput<P> {
  kind: string;
  lane?: string;
  campaignId?: string | null;
  payload: P;
  /** Trùng khóa với job đang chờ/chạy → không tạo job mới (enqueue lặp lại là an toàn). */
  dedupeKey?: string;
  runAt?: Date;
  maxAttempts?: number;
}

export const laneOf = (channel: string, accountId: string) => `${channel}:${accountId}`;

const toJob = (r: Record<string, unknown>): Job => ({
  tenantId: String(r.tenant_id),
  id: String(r.job_id),
  kind: String(r.kind),
  lane: String(r.lane),
  campaignId: (r.campaign_id as string | null) ?? null,
  payload: JSON.parse(String(r.payload)),
  status: r.status as JobStatus,
  attempts: Number(r.attempts),
  maxAttempts: Number(r.max_attempts),
  runAt: String(r.run_at),
  dedupeKey: (r.dedupe_key as string | null) ?? null,
  lastError: (r.last_error as string | null) ?? null,
  createdAt: String(r.created_at)
});

/** Enqueue/đọc job của MỘT tenant. */
export const tenantJobs = (db: Db, tenantId: string, now: () => Date = () => new Date()) => ({
  enqueue<P>(input: EnqueueInput<P>): { job: Job<P>; created: boolean } {
    return tx(db, () => {
      if (input.dedupeKey) {
        const r = db
          .prepare("SELECT * FROM jobs WHERE tenant_id = ? AND dedupe_key = ? AND status IN ('queued', 'running')")
          .get(tenantId, input.dedupeKey) as Record<string, unknown> | undefined;
        if (r) return { job: toJob(r) as Job<P>, created: false };
      }
      const at = now().toISOString();
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO jobs (tenant_id, job_id, kind, lane, campaign_id, payload, status, attempts, max_attempts, run_at, dedupe_key, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'queued', 0, ?, ?, ?, ?, ?)`
      ).run(tenantId, id, input.kind, input.lane ?? '', input.campaignId ?? null, JSON.stringify(input.payload), input.maxAttempts ?? 5, (input.runAt ?? now()).toISOString(), input.dedupeKey ?? null, at, at);
      return { job: toJob(db.prepare('SELECT * FROM jobs WHERE tenant_id = ? AND job_id = ?').get(tenantId, id) as Record<string, unknown>) as Job<P>, created: true };
    });
  },
  list(filter: { campaignId?: string; statuses?: JobStatus[]; limit?: number } = {}): Job[] {
    const rows = (
      filter.campaignId
        ? db.prepare('SELECT * FROM jobs WHERE tenant_id = ? AND campaign_id = ? ORDER BY created_at DESC LIMIT ?').all(tenantId, filter.campaignId, filter.limit ?? 200)
        : db.prepare('SELECT * FROM jobs WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ?').all(tenantId, filter.limit ?? 200)
    ) as Record<string, unknown>[];
    return rows.map(toJob).filter((j) => !filter.statuses || filter.statuses.includes(j.status));
  },
  /** Hủy job đang chờ của một campaign (vd campaign kết thúc). */
  cancelCampaign(campaignId: string) {
    db.prepare("UPDATE jobs SET status = 'cancelled', updated_at = ? WHERE tenant_id = ? AND campaign_id = ? AND status = 'queued'").run(now().toISOString(), tenantId, campaignId);
  }
});

export type TenantJobs = ReturnType<typeof tenantJobs>;

const BACKOFF_BASE_MS = 30_000;
const BACKOFF_MAX_MS = 30 * 60_000;

/**
 * Phía worker (nhìn mọi tenant, nhưng mỗi job vẫn mang tenant_id và handler chỉ làm việc trong tenant đó).
 * - Claim nguyên tử, có lease: worker chết giữa chừng thì job được nhận lại khi lease hết hạn.
 * - Mỗi (tenant, lane) chỉ một job chạy cùng lúc; lane của tài khoản kênh đang dừng thì không claim.
 * - Tenant bị khóa thì không chạy job nào của tenant đó.
 */
export const createJobWorkerQueue = (db: Db, now: () => Date = () => new Date()) => ({
  claim(workerId: string, leaseMs = 5 * 60_000): Job | null {
    return tx(db, () => {
      const t = now().toISOString();
      const r = db
        .prepare(
          `SELECT j.* FROM jobs j JOIN tenants t ON t.tenant_id = j.tenant_id
           WHERE t.status = 'active'
             AND ((j.status = 'queued' AND j.run_at <= ?) OR (j.status = 'running' AND j.lease_until < ?))
             AND (j.lane = '' OR NOT EXISTS (
                   SELECT 1 FROM channel_accounts a WHERE a.tenant_id = j.tenant_id AND (a.channel || ':' || a.account_id) = j.lane AND a.status <> 'active'))
             AND (j.lane = '' OR NOT EXISTS (
                   SELECT 1 FROM jobs o WHERE o.tenant_id = j.tenant_id AND o.lane = j.lane AND o.job_id <> j.job_id
                     AND o.status = 'running' AND o.lease_until >= ?))
           ORDER BY j.run_at, j.created_at LIMIT 1`
        )
        .get(t, t, t) as Record<string, unknown> | undefined;
      if (!r) return null;
      const leaseUntil = new Date(now().getTime() + leaseMs).toISOString();
      db.prepare("UPDATE jobs SET status = 'running', lease_owner = ?, lease_until = ?, updated_at = ? WHERE tenant_id = ? AND job_id = ?").run(workerId, leaseUntil, t, r.tenant_id as string, r.job_id as string);
      return { ...toJob(r), status: 'running' };
    });
  },
  complete(job: Job) {
    db.prepare("UPDATE jobs SET status = 'done', lease_owner = NULL, lease_until = NULL, last_error = NULL, updated_at = ? WHERE tenant_id = ? AND job_id = ?").run(now().toISOString(), job.tenantId, job.id);
  },
  /** Lỗi: retryable và còn lượt → chờ backoff rồi chạy lại; ngược lại → failed. Trả về trạng thái mới. */
  fail(job: Job, error: string, retryable: boolean): JobStatus {
    const attempts = job.attempts + 1;
    const again = retryable && attempts < job.maxAttempts;
    const runAt = new Date(now().getTime() + Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (attempts - 1))).toISOString();
    db.prepare(
      `UPDATE jobs SET status = ?, attempts = ?, run_at = ?, last_error = ?, lease_owner = NULL, lease_until = NULL, updated_at = ? WHERE tenant_id = ? AND job_id = ?`
    ).run(again ? 'queued' : 'failed', attempts, again ? runAt : job.runAt, error.slice(0, 500), now().toISOString(), job.tenantId, job.id);
    return again ? 'queued' : 'failed';
  },
  /** Hoãn (vd chạm rate limit, chưa đến giờ gửi): không tính là một lần thử. */
  defer(job: Job, runAt: Date, reason?: string) {
    db.prepare("UPDATE jobs SET status = 'queued', run_at = ?, last_error = ?, lease_owner = NULL, lease_until = NULL, updated_at = ? WHERE tenant_id = ? AND job_id = ?").run(
      runAt.toISOString(),
      reason ?? null,
      now().toISOString(),
      job.tenantId,
      job.id
    );
  },
  cancel(job: Job, reason: string) {
    db.prepare("UPDATE jobs SET status = 'cancelled', last_error = ?, lease_owner = NULL, lease_until = NULL, updated_at = ? WHERE tenant_id = ? AND job_id = ?").run(reason, now().toISOString(), job.tenantId, job.id);
  }
});

export type JobWorkerQueue = ReturnType<typeof createJobWorkerQueue>;
