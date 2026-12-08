import { validateTemplate, type CampaignTemplate } from '../core/campaign/templates';
import { nowIso, type Db } from './db';
import { tenantScope } from './tenantStore';

export class TemplateValidationError extends Error {
  constructor(public readonly errors: string[]) {
    super(`Template không hợp lệ: ${errors.join('; ')}`);
    this.name = 'TemplateValidationError';
  }
}

/** Template riêng của tenant (ghi đè/ẩn template mặc định cùng id). */
export const templateRepo = (db: Db, tenantId: string) => ({
  list(): CampaignTemplate[] {
    return (db.prepare('SELECT data FROM campaign_templates WHERE tenant_id = ? ORDER BY template_id').all(tenantId) as Array<{ data: string }>).map(
      (r) => JSON.parse(r.data) as CampaignTemplate
    );
  },
  save(t: CampaignTemplate, actorUserId: string | null) {
    const errors = validateTemplate(t);
    if (errors.length) throw new TemplateValidationError(errors);
    const stored: CampaignTemplate = { ...t, source: 'tenant' };
    db.prepare(
      `INSERT INTO campaign_templates (tenant_id, template_id, data, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (tenant_id, template_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
    ).run(tenantId, t.id, JSON.stringify(stored), nowIso(), actorUserId);
    tenantScope(db, tenantId).audit({ actorUserId, action: t.disabled ? 'template.disable' : 'template.save', targetType: 'template', targetId: t.id });
    return stored;
  },
  remove(templateId: string, actorUserId: string | null) {
    db.prepare('DELETE FROM campaign_templates WHERE tenant_id = ? AND template_id = ?').run(tenantId, templateId);
    tenantScope(db, tenantId).audit({ actorUserId, action: 'template.remove', targetType: 'template', targetId: templateId });
  }
});
