import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

/**
 * Bảng không có tenant_id — CHỈ là danh tính toàn cục (một người có thể thuộc nhiều tenant).
 * Không bảng nào trong danh sách này được chứa dữ liệu nghiệp vụ. Test schema kiểm tra điều này.
 */
export const GLOBAL_IDENTITY_TABLES = ['users', 'login_sessions'] as const;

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
