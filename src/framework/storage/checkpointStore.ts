import crypto from 'node:crypto';
import { isRole, type Role } from '../core/tenancy/roles';
import { nowIso, type Db } from './db';

export type CheckpointKind = 'suggestion' | 'list' | 'full_run';

export interface CheckpointDecision {
  id: string;
  tenantId: string;
  campaignId: string;
  checkpoint: CheckpointKind;
  decision: 'approved' | 'rejected';
  actorUserId: string;
  actorRoles: Role[];
  note: string | null;
  /** Với checkpoint "list": danh sách id ứng viên được duyệt tại thời điểm duyệt. */
  snapshot: { candidateIds?: string[]; roundNo?: number } | null;
  at: string;
}

export const checkpointRepo = (db: Db, tenantId: string) => ({
  record(d: Omit<CheckpointDecision, 'id' | 'tenantId' | 'at'>): CheckpointDecision {
    const rec: CheckpointDecision = { ...d, id: crypto.randomUUID(), tenantId, at: nowIso() };
    db.prepare(
      `INSERT INTO checkpoint_decisions (tenant_id, decision_id, campaign_id, checkpoint, decision, actor_user_id, actor_roles, note, snapshot, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(tenantId, rec.id, rec.campaignId, rec.checkpoint, rec.decision, rec.actorUserId, JSON.stringify(rec.actorRoles), rec.note, rec.snapshot ? JSON.stringify(rec.snapshot) : null, rec.at);
    return rec;
  },
  list(campaignId: string): CheckpointDecision[] {
    return (
      db.prepare('SELECT * FROM checkpoint_decisions WHERE tenant_id = ? AND campaign_id = ? ORDER BY at, rowid').all(tenantId, campaignId) as Array<Record<string, string | null>>
    ).map((r) => ({
      id: String(r.decision_id),
      tenantId: String(r.tenant_id),
      campaignId: String(r.campaign_id),
      checkpoint: r.checkpoint as CheckpointKind,
      decision: r.decision as 'approved' | 'rejected',
      actorUserId: String(r.actor_user_id),
      actorRoles: (JSON.parse(String(r.actor_roles)) as unknown[]).filter(isRole),
      note: r.note,
      snapshot: r.snapshot ? JSON.parse(r.snapshot) : null,
      at: String(r.at)
    }));
  },
  /** Quyết định "approved" gần nhất của checkpoint, chỉ tính khi người duyệt có vai trò approver lúc duyệt. */
  latestApproval(campaignId: string, checkpoint: CheckpointKind): CheckpointDecision | null {
    return this.list(campaignId).filter((d) => d.checkpoint === checkpoint && d.decision === 'approved' && d.actorRoles.includes('approver')).at(-1) ?? null;
  }
});

export type CheckpointRepo = ReturnType<typeof checkpointRepo>;
