import type { BookingRecord } from '../../src/types';
import { buildBookingTasks } from '../../src/services/agentTasks';
import { buildReport, periodOf } from '../../src/services/bookingReport';
import { tt } from '../../src/i18n';
import { assertCan, type TenantContext } from '../../src/framework/core/tenancy/roles';
import type { Db } from '../../src/framework/storage/db';
import { createPlatformStore } from '../../src/framework/storage/tenantStore';
import { tenantRecords } from '../../src/framework/storage/workspaceStore';
import { createPluginContext } from '../../src/framework/storage/pluginContext';
import { tenantScope } from '../../src/framework/storage/tenantStore';
import type { AppDeps } from '../../src/framework/app/campaignService';

export interface DigestPref { daily: boolean; weekly: boolean }

const SEND_HOUR = 8;
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Khóa của tuần (ngày thứ 2). */
const weekKey = (d: Date) => dayKey(periodOf('week', d, 0).start);

/** Bật/tắt nhắc việc qua email của CHÍNH người dùng trong công ty. */
export const digestPrefs = (db: Db, actor: TenantContext) => ({
  get(): DigestPref {
    assertCan(actor, 'tenant.read');
    const r = db.prepare('SELECT daily, weekly FROM digest_prefs WHERE tenant_id = ? AND user_id = ?').get(actor.tenantId, actor.userId) as { daily: number; weekly: number } | undefined;
    return { daily: Boolean(r?.daily), weekly: Boolean(r?.weekly) };
  },
  set(p: Partial<DigestPref>): DigestPref {
    assertCan(actor, 'tenant.read');
    const cur = this.get();
    const next = { daily: p.daily ?? cur.daily, weekly: p.weekly ?? cur.weekly };
    db.prepare(
      `INSERT INTO digest_prefs (tenant_id, user_id, daily, weekly) VALUES (?, ?, ?, ?)
       ON CONFLICT (tenant_id, user_id) DO UPDATE SET daily = excluded.daily, weekly = excluded.weekly`
    ).run(actor.tenantId, actor.userId, next.daily ? 1 : 0, next.weekly ? 1 : 0);
    return next;
  }
});

const PRI = () => ({ urgent: tt('GẤP', 'URGENT'), high: tt('CAO', 'HIGH'), normal: tt('THƯỜNG', 'NORMAL') });

export const dailyBody = (name: string, bookings: BookingRecord[], now: Date) => {
  const tasks = buildBookingTasks(bookings, now);
  const urgent = tasks.filter((t) => t.priority === 'urgent');
  const high = tasks.filter((t) => t.priority === 'high');
  const lines = (list: typeof tasks, max: number) => list.slice(0, max).map((t) => `  • ${t.creator}: ${t.title} (${t.meta})${t.owner ? ` — PIC ${t.owner}` : ''}`);
  return [
    tt(`Chào ${name}, đây là việc booking cần làm hôm nay:`, `Hi ${name}, here is your booking to-do for today:`),
    '',
    tt(`Tổng ${tasks.length} việc chưa xong: ${urgent.length} gấp, ${high.length} ưu tiên cao.`, `${tasks.length} open tasks: ${urgent.length} urgent, ${high.length} high priority.`),
    '',
    ...(urgent.length ? [`${PRI().urgent}:`, ...lines(urgent, 10), ...(urgent.length > 10 ? [tt(`  … và ${urgent.length - 10} việc gấp khác`, `  … and ${urgent.length - 10} more urgent`)] : []), ''] : []),
    ...(high.length ? [`${PRI().high}:`, ...lines(high, 5), ''] : []),
    tt('Mở trang AI Agents để xem đầy đủ, đánh dấu xong hoặc hoãn từng việc.', 'Open the AI Agents page to see everything and mark tasks done or snooze them.')
  ].join('\n');
};

export const weeklyBody = (name: string, bookings: BookingRecord[], now: Date) => {
  const r = buildReport(bookings, 'week', now, -1, now);
  const n = r.now;
  return [
    tt(`Chào ${name}, báo cáo booking tuần vừa rồi (${r.period.label}):`, `Hi ${name}, last week's booking report (${r.period.label}):`),
    '',
    ...r.insights.map((s) => `  • ${s}`),
    '',
    tt(`Booking mới ${n.created}, đã gửi hàng ${n.shipped}, KOC nhận hàng ${n.received}, đã Air ${n.aired}.`, `New bookings ${n.created}, shipped ${n.shipped}, received ${n.received}, aired ${n.aired}.`),
    '',
    tt('Vào AI Agents → Báo cáo booking để xem chi tiết và tải file Excel.', 'Open AI Agents → Booking report for details and the Excel download.')
  ].join('\n');
};

/** Gửi nhắc việc tới những người đã bật. Chỉ gửi tới CHÍNH email của họ, bằng Gmail của họ; chưa kết nối Gmail thì bỏ qua. */
export const runDigests = async (deps: AppDeps, now: Date = new Date(), log: (s: string) => void = () => undefined) => {
  if (now.getHours() < SEND_HOUR) return 0;
  const adapter = deps.registry.get('channel', 'gmail');
  if (!adapter) return 0;
  const today = dayKey(now);
  const week = weekKey(now);
  const isMonday = now.getDay() === 1;
  const platform = createPlatformStore(deps.db);
  let sent = 0;
  const rows = deps.db.prepare('SELECT tenant_id, user_id, daily, weekly, last_daily, last_weekly FROM digest_prefs WHERE daily = 1 OR weekly = 1').all() as Array<{ tenant_id: string; user_id: string; daily: number; weekly: number; last_daily: string | null; last_weekly: string | null }>;
  for (const r of rows) {
    const tenant = platform.listTenants().find((t) => t.tenantId === r.tenant_id && t.status === 'active');
    const user = platform.getUser(r.user_id);
    if (!tenant || !user) continue;
    const member = platform.tenantsOfUser(r.user_id).find((t) => t.tenantId === r.tenant_id);
    if (!member) continue;
    const ctx = createPluginContext(deps.plugin, r.tenant_id, adapter.id, tenantScope(deps.db, r.tenant_id).getConfig().config);
    if (!ctx.sessions.load(r.user_id)) continue;
    const bookings = (tenantRecords(deps.db, r.tenant_id).list('bookings') as BookingRecord[]).filter((b) => b.accessLevel !== 'admin_only' || member.roles.includes('owner'));
    const name = user.name || user.email;
    const acc = { channel: 'gmail', accountId: r.user_id };
    const send = async (subject: string, body: string) => {
      await adapter.send(ctx, acc, { idempotencyKey: `digest:${r.tenant_id}:${r.user_id}:${subject}:${today}`, kind: 'followup', recipient: { address: user.email, displayName: name }, subject, body });
      sent++;
    };
    try {
      if (r.daily && r.last_daily !== today && buildBookingTasks(bookings, now).length) {
        await send(tt(`[${tenant.name}] Việc booking hôm nay`, `[${tenant.name}] Booking to-do today`), dailyBody(name, bookings, now));
        deps.db.prepare('UPDATE digest_prefs SET last_daily = ? WHERE tenant_id = ? AND user_id = ?').run(today, r.tenant_id, r.user_id);
      }
      if (r.weekly && isMonday && r.last_weekly !== week) {
        await send(tt(`[${tenant.name}] Báo cáo booking tuần`, `[${tenant.name}] Weekly booking report`), weeklyBody(name, bookings, now));
        deps.db.prepare('UPDATE digest_prefs SET last_weekly = ? WHERE tenant_id = ? AND user_id = ?').run(week, r.tenant_id, r.user_id);
      }
    } catch (e) {
      log(`digest ${r.tenant_id}/${r.user_id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  return sent;
};
