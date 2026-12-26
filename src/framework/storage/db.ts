import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

/**
 * Bảng không có tenant_id — CHỈ là danh tính toàn cục (một người có thể thuộc nhiều tenant).
 * Không bảng nào trong danh sách này được chứa dữ liệu nghiệp vụ. Test schema kiểm tra điều này.
 */
/** Bảng mức nền tảng (chưa/không thuộc tenant): danh tính, quản trị nền tảng, yêu cầu tạo công ty. */
export const GLOBAL_IDENTITY_TABLES = ['users', 'login_sessions', 'platform_admins', 'tenant_requests', 'user_passwords', 'demo_links'] as const;

/** Mỗi phần tử là một migration; chỉ thêm vào cuối, không sửa migration đã chạy. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE tenants (
    tenant_id   TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    company_id  TEXT,
    status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at  TEXT NOT NULL
  );
  CREATE TABLE users (
    user_id     TEXT PRIMARY KEY,
    email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name        TEXT,
    created_at  TEXT NOT NULL
  );
  CREATE TABLE memberships (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    user_id     TEXT NOT NULL REFERENCES users(user_id),
    roles       TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    PRIMARY KEY (tenant_id, user_id)
  );
  CREATE INDEX memberships_user ON memberships(user_id);
  CREATE TABLE tenant_configs (
    tenant_id   TEXT PRIMARY KEY REFERENCES tenants(tenant_id),
    override    TEXT NOT NULL,
    version     INTEGER NOT NULL,
    updated_at  TEXT NOT NULL,
    updated_by  TEXT
  );
  CREATE TABLE tenant_keys (
    tenant_id   TEXT PRIMARY KEY REFERENCES tenants(tenant_id),
    wrapped_dek TEXT NOT NULL,
    created_at  TEXT NOT NULL
  );
  CREATE TABLE audit_log (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id     TEXT NOT NULL REFERENCES tenants(tenant_id),
    actor_user_id TEXT,
    action        TEXT NOT NULL,
    target_type   TEXT,
    target_id     TEXT,
    detail        TEXT,
    at            TEXT NOT NULL
  );
  CREATE INDEX audit_tenant_at ON audit_log(tenant_id, at);
  CREATE TABLE login_sessions (
    token_hash  TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(user_id),
    created_at  TEXT NOT NULL,
    expires_at  TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE tenant_secrets (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    name        TEXT NOT NULL,
    ciphertext  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    updated_by  TEXT,
    PRIMARY KEY (tenant_id, name)
  );
  CREATE TABLE channel_sessions (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    channel     TEXT NOT NULL,
    account_id  TEXT NOT NULL,
    ciphertext  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (tenant_id, channel, account_id)
  );
  `,
  // Dữ liệu campaign. Khóa ngoại kép (tenant_id, campaign_id) bảo đảm ở mức DB rằng ứng viên/lượt gửi
  // không thể trỏ sang campaign của tenant khác.
  `
  CREATE TABLE campaigns (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    campaign_id TEXT NOT NULL,
    name        TEXT NOT NULL,
    campaign_type TEXT NOT NULL,
    status      TEXT NOT NULL,
    data        TEXT NOT NULL,
    version     INTEGER NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (tenant_id, campaign_id)
  );
  CREATE INDEX campaigns_status ON campaigns(tenant_id, status);
  CREATE TABLE campaign_events (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id     TEXT NOT NULL,
    campaign_id   TEXT NOT NULL,
    from_status   TEXT,
    to_status     TEXT NOT NULL,
    actor_user_id TEXT,
    note          TEXT,
    at            TEXT NOT NULL,
    FOREIGN KEY (tenant_id, campaign_id) REFERENCES campaigns(tenant_id, campaign_id)
  );
  CREATE INDEX campaign_events_c ON campaign_events(tenant_id, campaign_id, id);
  CREATE TABLE briefs (
    tenant_id   TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    data        TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (tenant_id, campaign_id),
    FOREIGN KEY (tenant_id, campaign_id) REFERENCES campaigns(tenant_id, campaign_id)
  );
  CREATE TABLE research_rounds (
    tenant_id   TEXT NOT NULL,
    round_id    TEXT NOT NULL,
    campaign_id TEXT NOT NULL,
    round_no    INTEGER NOT NULL,
    status      TEXT NOT NULL,
    data        TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    PRIMARY KEY (tenant_id, round_id),
    UNIQUE (tenant_id, campaign_id, round_no),
    FOREIGN KEY (tenant_id, campaign_id) REFERENCES campaigns(tenant_id, campaign_id)
  );
  CREATE TABLE candidates (
    tenant_id    TEXT NOT NULL,
    candidate_id TEXT NOT NULL,
    campaign_id  TEXT NOT NULL,
    round_no     INTEGER NOT NULL,
    external_key TEXT NOT NULL,
    status       TEXT NOT NULL,
    approved     INTEGER NOT NULL DEFAULT 0,
    score        REAL NOT NULL,
    data         TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    PRIMARY KEY (tenant_id, candidate_id),
    UNIQUE (tenant_id, campaign_id, external_key),
    FOREIGN KEY (tenant_id, campaign_id) REFERENCES campaigns(tenant_id, campaign_id)
  );
  CREATE INDEX candidates_status ON candidates(tenant_id, status);
  CREATE TABLE booking_attempts (
    tenant_id       TEXT NOT NULL,
    attempt_id      TEXT NOT NULL,
    campaign_id     TEXT NOT NULL,
    candidate_id    TEXT NOT NULL,
    channel         TEXT NOT NULL,
    account_id      TEXT NOT NULL,
    sequence        INTEGER NOT NULL,
    status          TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    data            TEXT NOT NULL,
    sent_at         TEXT,
    created_at      TEXT NOT NULL,
    PRIMARY KEY (tenant_id, attempt_id),
    UNIQUE (tenant_id, idempotency_key),
    FOREIGN KEY (tenant_id, campaign_id) REFERENCES campaigns(tenant_id, campaign_id),
    FOREIGN KEY (tenant_id, candidate_id) REFERENCES candidates(tenant_id, candidate_id)
  );
  CREATE INDEX attempts_rate ON booking_attempts(tenant_id, channel, sent_at);
  CREATE INDEX attempts_campaign ON booking_attempts(tenant_id, campaign_id);
  `,
  `
  CREATE TABLE campaign_templates (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    template_id TEXT NOT NULL,
    data        TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    updated_by  TEXT,
    PRIMARY KEY (tenant_id, template_id)
  );
  `,
  // Quyết định ở checkpoint (ai duyệt, lúc nào, với vai trò gì, duyệt danh sách nào). Engine booking
  // kiểm tra bảng này trước khi gửi bất kỳ tin nào.
  `
  CREATE TABLE checkpoint_decisions (
    tenant_id     TEXT NOT NULL,
    decision_id   TEXT NOT NULL,
    campaign_id   TEXT NOT NULL,
    checkpoint    TEXT NOT NULL CHECK (checkpoint IN ('suggestion', 'list', 'full_run')),
    decision      TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
    actor_user_id TEXT NOT NULL,
    actor_roles   TEXT NOT NULL,
    note          TEXT,
    snapshot      TEXT,
    at            TEXT NOT NULL,
    PRIMARY KEY (tenant_id, decision_id),
    FOREIGN KEY (tenant_id, campaign_id) REFERENCES campaigns(tenant_id, campaign_id)
  );
  CREATE INDEX checkpoint_c ON checkpoint_decisions(tenant_id, campaign_id, checkpoint, at);
  `,
  // Job queue + trạng thái tài khoản kênh + thông báo. "lane" = kênh:tài khoản; job trong cùng
  // (tenant, lane) chạy tuần tự để giữ rate limit và delay; lane bị dừng thì job chờ, không chạy.
  `
  CREATE TABLE jobs (
    tenant_id    TEXT NOT NULL REFERENCES tenants(tenant_id),
    job_id       TEXT NOT NULL,
    kind         TEXT NOT NULL,
    lane         TEXT NOT NULL DEFAULT '',
    campaign_id  TEXT,
    payload      TEXT NOT NULL,
    status       TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed', 'cancelled')),
    attempts     INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL,
    run_at       TEXT NOT NULL,
    lease_owner  TEXT,
    lease_until  TEXT,
    dedupe_key   TEXT,
    last_error   TEXT,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    PRIMARY KEY (tenant_id, job_id)
  );
  CREATE INDEX jobs_ready ON jobs(status, run_at);
  CREATE INDEX jobs_lane ON jobs(tenant_id, lane, status);
  CREATE UNIQUE INDEX jobs_dedupe ON jobs(tenant_id, dedupe_key) WHERE dedupe_key IS NOT NULL AND status IN ('queued', 'running');
  CREATE TABLE channel_accounts (
    tenant_id    TEXT NOT NULL REFERENCES tenants(tenant_id),
    channel      TEXT NOT NULL,
    account_id   TEXT NOT NULL,
    label        TEXT,
    status       TEXT NOT NULL CHECK (status IN ('active', 'paused_session', 'paused_restricted', 'paused_error')),
    pause_reason TEXT,
    paused_at    TEXT,
    next_send_at TEXT,
    consecutive_errors INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL,
    PRIMARY KEY (tenant_id, channel, account_id)
  );
  CREATE TABLE notifications (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    level       TEXT NOT NULL CHECK (level IN ('info', 'warning', 'error')),
    kind        TEXT NOT NULL,
    message     TEXT NOT NULL,
    channel     TEXT,
    campaign_id TEXT,
    created_at  TEXT NOT NULL,
    resolved_at TEXT
  );
  CREATE INDEX notifications_t ON notifications(tenant_id, resolved_at, id);
  `,
  // 7: công ty tự đăng ký, quản trị nền tảng duyệt.
  `
  CREATE TABLE platform_admins (
    user_id    TEXT PRIMARY KEY REFERENCES users(user_id),
    created_at TEXT NOT NULL
  );
  CREATE TABLE tenant_requests (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL REFERENCES users(user_id),
    company_name  TEXT NOT NULL,
    note          TEXT,
    status        TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    tenant_id     TEXT REFERENCES tenants(tenant_id),
    decided_by    TEXT REFERENCES users(user_id),
    decided_at    TEXT,
    reason        TEXT,
    created_at    TEXT NOT NULL
  );
  CREATE UNIQUE INDEX tenant_requests_one_pending ON tenant_requests(user_id) WHERE status = 'pending';
  CREATE INDEX tenant_requests_status ON tenant_requests(status, created_at);
  `,
  // 8: danh sách KOC riêng của công ty (nguồn research không cần API key).
  `
  CREATE TABLE tenant_creators (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    external_id TEXT NOT NULL,
    data        TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (tenant_id, external_id)
  );
  `,
  // 9: dữ liệu vận hành của app theo công ty (booking, creator, campaign, sản phẩm…) + vào công ty bằng mã mời / yêu cầu.
  `
  CREATE TABLE tenant_records (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    collection  TEXT NOT NULL,
    record_id   TEXT NOT NULL,
    data        TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    updated_by  TEXT,
    PRIMARY KEY (tenant_id, collection, record_id)
  );
  CREATE TABLE tenant_join_codes (
    tenant_id   TEXT PRIMARY KEY REFERENCES tenants(tenant_id),
    code_hash   TEXT NOT NULL,
    created_by  TEXT REFERENCES users(user_id),
    created_at  TEXT NOT NULL
  );
  CREATE TABLE tenant_join_requests (
    id          TEXT PRIMARY KEY,
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    user_id     TEXT NOT NULL REFERENCES users(user_id),
    status      TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    decided_by  TEXT REFERENCES users(user_id),
    decided_at  TEXT,
    reason      TEXT
  );
  CREATE UNIQUE INDEX tenant_join_requests_one_pending ON tenant_join_requests(tenant_id, user_id) WHERE status = 'pending';
  `,
  `
  CREATE TABLE user_passwords (
    user_id    TEXT PRIMARY KEY REFERENCES users(user_id),
    salt       TEXT NOT NULL,
    hash       TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  // 11: nhắc việc qua email (bật/tắt theo từng thành viên trong từng công ty).
  `
  CREATE TABLE digest_prefs (
    tenant_id   TEXT NOT NULL REFERENCES tenants(tenant_id),
    user_id     TEXT NOT NULL REFERENCES users(user_id),
    daily       INTEGER NOT NULL DEFAULT 0,
    weekly      INTEGER NOT NULL DEFAULT 0,
    last_daily  TEXT,
    last_weekly TEXT,
    PRIMARY KEY (tenant_id, user_id)
  );
  `,
  // 12: quản trị nền tảng có thể chặn (kick) một người ra khỏi toàn hệ thống.
  `
  ALTER TABLE users ADD COLUMN blocked_at TEXT;
  `,
  // 13: tên tài khoản (không cần email) để đăng nhập bằng mật khẩu; viết thường, không trùng nhau.
  `
  ALTER TABLE users ADD COLUMN username TEXT;
  CREATE UNIQUE INDEX users_username_uq ON users (username) WHERE username IS NOT NULL;
  `,
  // 14: liên kết/QR xem thử: quét là vào thẳng một tài khoản chỉ-xem. Chỉ lưu băm của mã; thu hồi bằng revoked_at.
  `
  CREATE TABLE demo_links (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(user_id),
    created_at TEXT NOT NULL,
    revoked_at TEXT
  );
  `
];

export const migrate = (db: Db) => {
  const current = Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
};

/** Mở DB của framework (một file cho mọi tenant; cô lập bằng tenant_id + repository bắt buộc theo tenant). */
export const openFrameworkDb = (file: string): Db => {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  migrate(db);
  return db;
};

export const nowIso = () => new Date().toISOString();

/** Chạy fn trong transaction (lồng nhau thì dùng transaction ngoài). */
export const tx = <T>(db: Db, fn: () => T): T => {
  if (db.isTransaction) return fn();
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
};
