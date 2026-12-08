import type { Db } from '../storage/db';
import { createJobWorkerQueue, tenantJobs, type Job } from '../storage/jobQueue';
import { campaignRepo } from '../storage/campaignStore';
import { createPlatformStore } from '../storage/tenantStore';
import { bookingEngine, JOB, type JobResult } from './bookingEngine';
import type { AppDeps } from './campaignService';

export type JobHandler = (deps: AppDeps, job: Job) => Promise<JobResult>;

/** Handler mặc định. Mỗi handler chỉ làm việc trong tenant của job. */
export const DEFAULT_HANDLERS: Record<string, JobHandler> = {
  [JOB.tick]: async (deps, job) => {
    bookingEngine(deps, job.tenantId).tick(String(job.payload.campaignId));
    return { outcome: 'done' };
  },
  [JOB.send]: (deps, job) => bookingEngine(deps, job.tenantId).send(job),
  [JOB.replies]: (deps, job) => bookingEngine(deps, job.tenantId).replies(job)
};

export interface WorkerOptions {
  workerId?: string;
  handlers?: Record<string, JobHandler>;
  log?: (line: string) => void;
}

/**
 * Worker lấy job từ queue chung. Lỗi của job này (tenant này) không làm dừng worker hay job của tenant khác.
 */
export const createWorker = (deps: AppDeps, opts: WorkerOptions = {}) => {
  const now = deps.now ?? (() => new Date());
  const queue = createJobWorkerQueue(deps.db, now);
  const handlers = opts.handlers ?? DEFAULT_HANDLERS;
  const workerId = opts.workerId ?? `worker-${process.pid}`;
  const log = opts.log ?? (() => {});

  const apply = (job: Job, r: JobResult) => {
    switch (r.outcome) {
      case 'done':
        return queue.complete(job);
      case 'retry':
        return void queue.fail(job, r.error, true);
      case 'fail':
        return void queue.fail(job, r.error, false);
      case 'defer':
        return queue.defer(job, r.until, r.reason);
      case 'cancel':
        return queue.cancel(job, r.reason);
    }
  };

  return {
    /** Chạy một job nếu có; trả về job đã chạy (hoặc null khi rảnh). */
    async runOnce(): Promise<{ job: Job; result: JobResult } | null> {
      const job = queue.claim(workerId);
      if (!job) return null;
      const handler = handlers[job.kind];
      let result: JobResult;
      try {
        result = handler ? await handler(deps, job) : { outcome: 'fail', error: `Không có handler cho ${job.kind}.` };
      } catch (e) {
        result = { outcome: 'retry', error: e instanceof Error ? e.message : String(e) };
      }
      apply(job, result);
      log(`[${job.tenantId}] ${job.kind} → ${result.outcome}`);
      return { job, result };
    },
    /** Chạy tới khi hết job sẵn sàng (giới hạn để không lặp vô hạn). */
    async drain(max = 500) {
      const ran: Array<{ job: Job; result: JobResult }> = [];
      for (let i = 0; i < max; i++) {
        const r = await this.runOnce();
        if (!r) break;
        ran.push(r);
      }
      return ran;
    }
  };
};

/** Lịch tự chạy: xếp job tick cho mọi campaign BOOKING đã bật autoRun, ở mọi tenant đang hoạt động. */
export const scheduleAutoTicks = (db: Db, now: () => Date = () => new Date()) => {
  let n = 0;
  for (const t of createPlatformStore(db).listTenants().filter((x) => x.status === 'active')) {
    for (const c of campaignRepo(db, t.tenantId).listCampaigns(['BOOKING'])) {
      if (!c.booking?.autoRun) continue;
      if (tenantJobs(db, t.tenantId, now).enqueue({ kind: JOB.tick, campaignId: c.id, payload: { campaignId: c.id }, dedupeKey: `tick:${c.id}` }).created) n++;
    }
  }
  return n;
};
