import { nowIso, tx, type Db } from './db';
import { tenantScope } from './tenantStore';

export type AccountStatus = 'active' | 'paused_session' | 'paused_restricted' | 'paused_error';

export interface ChannelAccountState {
  tenantId: string;
  channel: string;
  accountId: string;
  label: string | null;
  status: AccountStatus;
  pauseReason: string | null;
  pausedAt: string | null;
  nextSendAt: string | null;
  consecutiveErrors: number;
}

export interface Notification {
  id: number;
  tenantId: string;
  level: 'info' | 'warning' | 'error';
  kind: string;
  message: string;
  channel: string | null;
  campaignId: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

const toAccount = (r: Record<string, unknown>): ChannelAccountState => ({
  tenantId: String(r.tenant_id),
  channel: String(r.channel),
  accountId: String(r.account_id),
  label: (r.label as string | null) ?? null,
  status: r.status as AccountStatus,
  pauseReason: (r.pause_reason as string | null) ?? null,
  pausedAt: (r.paused_at as string | null) ?? null,
  nextSendAt: (r.next_send_at as string | null) ?? null,
  consecutiveErrors: Number(r.consecutive_errors ?? 0)
});

/** Tài khoản kênh + thông báo của MỘT tenant. Dừng tài khoản của tenant này không ảnh hưởng tenant khác. */
export const channelRepo = (db: Db, tenantId: string) => {
  const scope = tenantScope(db, tenantId);
  const get = (channel: string, accountId: string): ChannelAccountState | null => {
    const r = db.prepare('SELECT * FROM channel_accounts WHERE tenant_id = ? AND channel = ? AND account_id = ?').get(tenantId, channel, accountId) as
      | Record<string, unknown>
      | undefined;
    return r ? toAccount(r) : null;
  };
  const notify = (n: Pick<Notification, 'level' | 'kind' | 'message'> & { channel?: string | null; campaignId?: string | null }) => {
    db.prepare('INSERT INTO notifications (tenant_id, level, kind, message, channel, campaign_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      tenantId,
      n.level,
      n.kind,
      n.message,
      n.channel ?? null,
      n.campaignId ?? null,
      nowIso()
    );
  };
  return {
    get,
    /** Tài khoản mặc định của kênh (tạo nếu chưa có). */
    ensure(channel: string, accountId = 'main', label?: string): ChannelAccountState {
      db.prepare(
        `INSERT INTO channel_accounts (tenant_id, channel, account_id, label, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)
         ON CONFLICT (tenant_id, channel, account_id) DO NOTHING`
      ).run(tenantId, channel, accountId, label ?? null, nowIso());
      return get(channel, accountId)!;
    },
    list(): ChannelAccountState[] {
      return (db.prepare('SELECT * FROM channel_accounts WHERE tenant_id = ? ORDER BY channel, account_id').all(tenantId) as Record<string, unknown>[]).map(toAccount);
    },
    /** Tài khoản đang dùng được của kênh (ưu tiên 'main'). */
    activeAccount(channel: string): ChannelAccountState | null {
      const all = (db.prepare("SELECT * FROM channel_accounts WHERE tenant_id = ? AND channel = ? ORDER BY account_id <> 'main', account_id").all(tenantId, channel) as Record<string, unknown>[]).map(toAccount);
      return all.find((a) => a.status === 'active') ?? null;
    },
    /**
     * Dừng tài khoản: job trên lane này ngừng được claim; ghi audit + thông báo cho người dùng của tenant.
     * Gọi lại khi đã dừng thì không thông báo lặp.
     */
    pause(channel: string, accountId: string, status: Exclude<AccountStatus, 'active'>, reason: string, campaignId?: string | null) {
      tx(db, () => {
        const cur = get(channel, accountId) ?? this.ensure(channel, accountId);
        if (cur.status === status) return;
        db.prepare('UPDATE channel_accounts SET status = ?, pause_reason = ?, paused_at = ? WHERE tenant_id = ? AND channel = ? AND account_id = ?').run(
          status,
          reason.slice(0, 300),
          nowIso(),
          tenantId,
          channel,
          accountId
        );
        const msg =
          status === 'paused_session'
            ? `Kênh ${channel} (${accountId}) đã dừng: ${reason}. Hãy đăng nhập lại rồi mở lại kênh. Agent không tự vượt đăng nhập/captcha.`
            : `Kênh ${channel} (${accountId}) đã dừng: ${reason}.`;
        notify({ level: 'error', kind: `channel.${status}`, message: msg, channel, campaignId });
        scope.audit({ actorUserId: null, action: 'channel.pause', targetType: 'channel_account', targetId: `${channel}:${accountId}`, detail: { status, reason } });
      });
    },
    /** Mở lại sau khi người dùng đăng nhập lại / xử lý xong. */
    resume(channel: string, accountId: string, actorUserId: string | null) {
      tx(db, () => {
        db.prepare("UPDATE channel_accounts SET status = 'active', pause_reason = NULL, paused_at = NULL, consecutive_errors = 0 WHERE tenant_id = ? AND channel = ? AND account_id = ?").run(
          tenantId,
          channel,
          accountId
        );
        db.prepare("UPDATE notifications SET resolved_at = ? WHERE tenant_id = ? AND channel = ? AND resolved_at IS NULL AND kind LIKE 'channel.%'").run(nowIso(), tenantId, channel);
        scope.audit({ actorUserId, action: 'channel.resume', targetType: 'channel_account', targetId: `${channel}:${accountId}` });
      });
    },
    setNextSendAt(channel: string, accountId: string, at: Date) {
      db.prepare('UPDATE channel_accounts SET next_send_at = ? WHERE tenant_id = ? AND channel = ? AND account_id = ?').run(at.toISOString(), tenantId, channel, accountId);
    },
    /** Đếm lỗi liên tiếp; trả về số mới. Gửi thành công thì đặt lại 0. */
    bumpErrors(channel: string, accountId: string, reset = false): number {
      db.prepare(`UPDATE channel_accounts SET consecutive_errors = ${reset ? '0' : 'consecutive_errors + 1'} WHERE tenant_id = ? AND channel = ? AND account_id = ?`).run(tenantId, channel, accountId);
      return get(channel, accountId)?.consecutiveErrors ?? 0;
    },
    notify,
    notifications(includeResolved = false): Notification[] {
      const rows = db
        .prepare(`SELECT * FROM notifications WHERE tenant_id = ? ${includeResolved ? '' : 'AND resolved_at IS NULL'} ORDER BY id DESC LIMIT 100`)
        .all(tenantId) as Record<string, unknown>[];
      return rows.map((r) => ({
        id: Number(r.id),
        tenantId: String(r.tenant_id),
        level: r.level as Notification['level'],
        kind: String(r.kind),
        message: String(r.message),
        channel: (r.channel as string | null) ?? null,
        campaignId: (r.campaign_id as string | null) ?? null,
        createdAt: String(r.created_at),
        resolvedAt: (r.resolved_at as string | null) ?? null
      }));
    },
    resolveNotification(id: number) {
      db.prepare('UPDATE notifications SET resolved_at = ? WHERE tenant_id = ? AND id = ?').run(nowIso(), tenantId, id);
    }
  };
};

export type ChannelRepo = ReturnType<typeof channelRepo>;
