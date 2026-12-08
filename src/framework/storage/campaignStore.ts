import crypto from 'node:crypto';
import type {
  AttemptStatus,
  BookingAttempt,
  Campaign,
  CampaignBrief,
  CampaignStatus,
  ResearchRound,
  StatusEvent
} from '../core/campaign/model';
import { transition, type TransitionContext } from '../core/campaign/stateMachine';
import type { Candidate, CandidateStatus } from '../core/schema';
import { nowIso, tx, type Db } from './db';
import { tenantScope } from './tenantStore';

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`Không tìm thấy ${what}.`);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

const parse = <T>(raw: unknown): T => JSON.parse(String(raw)) as T;

export const FINISHED_STATUSES: CandidateStatus[] = ['confirmed', 'no_response', 'over_budget', 'declined'];

export interface CandidateFilter {
  approved?: boolean;
  statuses?: CandidateStatus[];
  roundNo?: number;
}

/**
 * Repository campaign khóa theo tenant (tenantId trong closure, mọi câu SQL có "tenant_id = ?").
 * Đọc/ghi bản ghi của tenant khác luôn trả về "không tìm thấy" hoặc bị khóa ngoại chặn.
 */
export const campaignRepo = (db: Db, tenantId: string) => {
  if (!tenantId) throw new Error('Thiếu tenantId.');
  const audit = tenantScope(db, tenantId).audit;

  const getCampaign = (campaignId: string): Campaign | null => {
    const r = db.prepare('SELECT data, version FROM campaigns WHERE tenant_id = ? AND campaign_id = ?').get(tenantId, campaignId) as
      | { data: string; version: number }
      | undefined;
    return r ? { ...parse<Campaign>(r.data), version: r.version } : null;
  };

  const mustCampaign = (campaignId: string) => {
    const c = getCampaign(campaignId);
    if (!c) throw new NotFoundError('campaign');
    return c;
  };

  /** Lưu với kiểm tra version (optimistic lock); trả về bản đã tăng version. */
  const saveCampaign = (c: Campaign): Campaign => {
    if (c.tenantId !== tenantId) throw new Error('Campaign không thuộc tenant này.');
    const next = { ...c, version: c.version + 1, updatedAt: nowIso() };
    const res = db
      .prepare(
        `UPDATE campaigns SET name = ?, campaign_type = ?, status = ?, data = ?, version = ?, updated_at = ?
         WHERE tenant_id = ? AND campaign_id = ? AND version = ?`
      )
      .run(next.name, next.campaignType, next.status, JSON.stringify(next), next.version, next.updatedAt, tenantId, c.id, c.version);
    if (Number(res.changes) !== 1) {
      if (!getCampaign(c.id)) throw new NotFoundError('campaign');
      throw new ConflictError('Campaign vừa được cập nhật ở nơi khác, tải lại rồi thử lại.');
    }
    return next;
  };

  const rowToCandidate = (r: { data: string; approved: number; status: string; score: number }): Candidate => ({
    ...parse<Candidate>(r.data),
    approved: Boolean(r.approved),
    status: r.status as CandidateStatus,
    score: r.score
  });

  const rowToAttempt = (r: { data: string; status: string; sent_at: string | null }): BookingAttempt => ({
    ...parse<BookingAttempt>(r.data),
    status: r.status as AttemptStatus,
    sentAt: r.sent_at
  });

  return {
    tenantId,

    // ---------- Campaign ----------
    createCampaign(c: Campaign): Campaign {
      if (c.tenantId !== tenantId) throw new Error('Campaign không thuộc tenant này.');
      tx(db, () => {
        db.prepare(
          `INSERT INTO campaigns (tenant_id, campaign_id, name, campaign_type, status, data, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(tenantId, c.id, c.name, c.campaignType, c.status, JSON.stringify(c), c.version, c.createdAt, c.updatedAt);
        db.prepare('INSERT INTO campaign_events (tenant_id, campaign_id, from_status, to_status, actor_user_id, note, at) VALUES (?, ?, NULL, ?, ?, ?, ?)').run(
          tenantId,
          c.id,
          c.status,
          c.createdBy,
          'tạo campaign',
          c.createdAt
        );
        audit({ actorUserId: c.createdBy, action: 'campaign.create', targetType: 'campaign', targetId: c.id, detail: { name: c.name, plannedContactCount: c.plannedContactCount } });
      });
      return c;
    },
    getCampaign,
    mustCampaign,
    saveCampaign,
    listCampaigns(statuses?: CampaignStatus[]): Campaign[] {
      const rows = db.prepare('SELECT data, version, status FROM campaigns WHERE tenant_id = ? ORDER BY created_at DESC').all(tenantId) as Array<{
        data: string;
        version: number;
        status: string;
      }>;
      return rows
        .filter((r) => !statuses || statuses.includes(r.status as CampaignStatus))
        .map((r) => ({ ...parse<Campaign>(r.data), version: r.version }));
    },

    /** Chuyển trạng thái + ghi lịch sử + audit trong một transaction. */
    transition(campaignId: string, to: CampaignStatus, ctx: TransitionContext = {}): Campaign {
      return tx(db, () => {
        const cur = mustCampaign(campaignId);
        const { campaign, event } = transition(cur, to, ctx);
        const saved = saveCampaign(campaign);
        db.prepare('INSERT INTO campaign_events (tenant_id, campaign_id, from_status, to_status, actor_user_id, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          tenantId,
          campaignId,
          event.from,
          event.to,
          event.actorUserId,
          event.note ?? null,
          event.at
        );
        audit({ actorUserId: event.actorUserId, action: 'campaign.transition', targetType: 'campaign', targetId: campaignId, detail: { from: event.from, to: event.to, note: event.note } });
        return saved;
      });
    },
    history(campaignId: string): StatusEvent[] {
      return (
        db
          .prepare('SELECT from_status, to_status, actor_user_id, note, at FROM campaign_events WHERE tenant_id = ? AND campaign_id = ? ORDER BY id')
          .all(tenantId, campaignId) as Array<Record<string, string | null>>
      ).map((r) => ({
        from: r.from_status as CampaignStatus | null,
        to: r.to_status as CampaignStatus,
        at: String(r.at),
        actorUserId: r.actor_user_id,
        ...(r.note ? { note: r.note } : {})
      }));
    },

    // ---------- Brief ----------
    saveBrief(b: CampaignBrief) {
      if (b.tenantId !== tenantId) throw new Error('Brief không thuộc tenant này.');
      mustCampaign(b.campaignId);
      db.prepare(
        `INSERT INTO briefs (tenant_id, campaign_id, data, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (tenant_id, campaign_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
      ).run(tenantId, b.campaignId, JSON.stringify(b), b.updatedAt);
    },
    getBrief(campaignId: string): CampaignBrief | null {
      const r = db.prepare('SELECT data FROM briefs WHERE tenant_id = ? AND campaign_id = ?').get(tenantId, campaignId) as { data: string } | undefined;
      return r ? parse<CampaignBrief>(r.data) : null;
    },

    // ---------- Research rounds ----------
    saveRound(r: ResearchRound) {
      if (r.tenantId !== tenantId) throw new Error('Vòng research không thuộc tenant này.');
      db.prepare(
        `INSERT INTO research_rounds (tenant_id, round_id, campaign_id, round_no, status, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (tenant_id, round_id) DO UPDATE SET status = excluded.status, data = excluded.data`
      ).run(tenantId, r.id, r.campaignId, r.roundNo, r.status, JSON.stringify(r), r.createdAt);
    },
    listRounds(campaignId: string): ResearchRound[] {
      return (db.prepare('SELECT data FROM research_rounds WHERE tenant_id = ? AND campaign_id = ? ORDER BY round_no').all(tenantId, campaignId) as Array<{ data: string }>).map(
        (r) => parse<ResearchRound>(r.data)
      );
    },

    // ---------- Candidates ----------
    /**
     * Thêm ứng viên của một vòng; trùng creator (source:externalId) trong cùng campaign thì bỏ qua.
     * Trả về những ứng viên thực sự được thêm.
     */
    addCandidates(list: Candidate[]): Candidate[] {
      const added: Candidate[] = [];
      tx(db, () => {
        const stmt = db.prepare(
          `INSERT INTO candidates (tenant_id, candidate_id, campaign_id, round_no, external_key, status, approved, score, data, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (tenant_id, campaign_id, external_key) DO NOTHING`
        );
        for (const c of list) {
          if (c.tenantId !== tenantId) throw new Error('Ứng viên không thuộc tenant này.');
          const res = stmt.run(tenantId, c.id, c.campaignId, c.roundNo, `${c.creator.source}:${c.creator.externalId}`, c.status, c.approved ? 1 : 0, c.score, JSON.stringify(c), c.updatedAt);
          if (Number(res.changes) === 1) added.push(c);
        }
      });
      return added;
    },
    getCandidate(candidateId: string): Candidate | null {
      const r = db.prepare('SELECT data, approved, status, score FROM candidates WHERE tenant_id = ? AND candidate_id = ?').get(tenantId, candidateId) as
        | { data: string; approved: number; status: string; score: number }
        | undefined;
      return r ? rowToCandidate(r) : null;
    },
    listCandidates(campaignId: string, filter: CandidateFilter = {}): Candidate[] {
      const rows = db
        .prepare('SELECT data, approved, status, score FROM candidates WHERE tenant_id = ? AND campaign_id = ? ORDER BY score DESC, candidate_id')
        .all(tenantId, campaignId) as Array<{ data: string; approved: number; status: string; score: number }>;
      return rows
        .map(rowToCandidate)
        .filter((c) => filter.approved === undefined || c.approved === filter.approved)
        .filter((c) => !filter.statuses || filter.statuses.includes(c.status))
        .filter((c) => filter.roundNo === undefined || c.roundNo === filter.roundNo);
    },
    updateCandidate(c: Candidate): Candidate {
      if (c.tenantId !== tenantId) throw new Error('Ứng viên không thuộc tenant này.');
      const next = { ...c, updatedAt: nowIso() };
      const res = db
        .prepare('UPDATE candidates SET status = ?, approved = ?, score = ?, data = ?, updated_at = ? WHERE tenant_id = ? AND candidate_id = ?')
        .run(next.status, next.approved ? 1 : 0, next.score, JSON.stringify(next), next.updatedAt, tenantId, c.id);
      if (Number(res.changes) !== 1) throw new NotFoundError('ứng viên');
      return next;
    },
    /** Ứng viên đã có kết quả cuối của tenant — đầu vào tính drop rate thực tế (chỉ tenant này). */
    finishedCandidates(): Candidate[] {
      const ph = FINISHED_STATUSES.map(() => '?').join(', ');
      return (
        db.prepare(`SELECT data, approved, status, score FROM candidates WHERE tenant_id = ? AND status IN (${ph})`).all(tenantId, ...FINISHED_STATUSES) as Array<{
          data: string;
          approved: number;
          status: string;
          score: number;
        }>
      ).map(rowToCandidate);
    },

    // ---------- Booking attempts ----------
    /**
     * Ghi lượt gửi ở trạng thái queued TRƯỚC khi gọi kênh. Trùng idempotencyKey → trả bản cũ, created=false,
     * engine sẽ không gửi lại.
     */
    reserveAttempt(a: Omit<BookingAttempt, 'id' | 'tenantId' | 'status' | 'createdAt' | 'sentAt' | 'repliedAt' | 'externalId' | 'threadKey' | 'error'>): {
      attempt: BookingAttempt;
      created: boolean;
    } {
      const attempt: BookingAttempt = {
        ...a,
        tenantId,
        id: crypto.randomUUID(),
        status: 'queued',
        externalId: null,
        threadKey: null,
        sentAt: null,
        repliedAt: null,
        error: null,
        createdAt: nowIso()
      };
      const res = db
        .prepare(
          `INSERT INTO booking_attempts (tenant_id, attempt_id, campaign_id, candidate_id, channel, account_id, sequence, status, idempotency_key, data, sent_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?) ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`
        )
        .run(tenantId, attempt.id, a.campaignId, a.candidateId, a.channel, a.accountId, a.sequence, 'queued', a.idempotencyKey, JSON.stringify(attempt), attempt.createdAt);
      if (Number(res.changes) === 1) return { attempt, created: true };
      return { attempt: this.findAttemptByKey(a.idempotencyKey)!, created: false };
    },
    findAttemptByKey(key: string): BookingAttempt | null {
      const r = db.prepare('SELECT data, status, sent_at FROM booking_attempts WHERE tenant_id = ? AND idempotency_key = ?').get(tenantId, key) as
        | { data: string; status: string; sent_at: string | null }
        | undefined;
      return r ? rowToAttempt(r) : null;
    },
    updateAttempt(a: BookingAttempt): BookingAttempt {
      if (a.tenantId !== tenantId) throw new Error('Lượt gửi không thuộc tenant này.');
      const res = db
        .prepare('UPDATE booking_attempts SET status = ?, data = ?, sent_at = ? WHERE tenant_id = ? AND attempt_id = ?')
        .run(a.status, JSON.stringify(a), a.sentAt, tenantId, a.id);
      if (Number(res.changes) !== 1) throw new NotFoundError('lượt gửi');
      return a;
    },
    listAttempts(campaignId: string): BookingAttempt[] {
      return (
        db.prepare('SELECT data, status, sent_at FROM booking_attempts WHERE tenant_id = ? AND campaign_id = ? ORDER BY created_at').all(tenantId, campaignId) as Array<{
          data: string;
          status: string;
          sent_at: string | null;
        }>
      ).map(rowToAttempt);
    },
    /** Số tin đã gửi + tin cũ nhất trong cửa sổ, trên một kênh của tenant (mọi campaign) — rate limit theo (tenant, kênh). */
    sentWindow(channel: string, now: Date) {
      const q = (sinceMs: number) =>
        db
          .prepare(
            "SELECT COUNT(*) AS n, MIN(sent_at) AS oldest FROM booking_attempts WHERE tenant_id = ? AND channel = ? AND sent_at IS NOT NULL AND sent_at >= ? AND status IN ('sent', 'replied')"
          )
          .get(tenantId, channel, new Date(now.getTime() - sinceMs).toISOString()) as { n: number; oldest: string | null };
      const h = q(3_600_000);
      const d = q(24 * 3_600_000);
      return { lastHour: Number(h.n), lastDay: Number(d.n), oldestInHour: h.oldest, oldestInDay: d.oldest };
    },
    /** Số tin đã gửi trên một kênh của tenant kể từ mốc thời gian — dùng cho rate limit theo (tenant, kênh). */
    countSentSince(channel: string, sinceIso: string): number {
      const r = db
        .prepare("SELECT COUNT(*) AS n FROM booking_attempts WHERE tenant_id = ? AND channel = ? AND sent_at IS NOT NULL AND sent_at >= ? AND status IN ('sent', 'replied')")
        .get(tenantId, channel, sinceIso) as { n: number };
      return Number(r.n);
    }
  };
};

export type CampaignRepo = ReturnType<typeof campaignRepo>;
