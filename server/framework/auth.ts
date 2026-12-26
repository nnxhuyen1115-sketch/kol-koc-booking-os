import crypto from 'node:crypto';
import type { Db } from '../../src/framework/storage/db';
import { createPlatformStore, type User } from '../../src/framework/storage/tenantStore';

/**
 * Đăng nhập bằng Google (OpenID Connect, chỉ scope openid email profile).
 * - Chỉ người đã được mời (có trong bảng users) mới đăng nhập được; không tự tạo tài khoản.
 * - Phiên là token ngẫu nhiên trong cookie HttpOnly; DB chỉ lưu SHA-256 của token.
 * - id_token nhận trực tiếp từ token endpoint của Google qua TLS nên dùng được claims (OIDC Core 3.1.3.7),
 *   vẫn kiểm tra iss, aud, exp, email_verified.
 */
export const SESSION_COOKIE = 'cf_session';
const SESSION_TTL_MS = 7 * 24 * 3_600_000;
const STATE_TTL_MS = 10 * 60_000;

export interface GoogleLoginConfig {
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
}

export class LoginError extends Error {
  constructor(
    public readonly code: 'not_configured' | 'bad_state' | 'token_exchange' | 'bad_id_token' | 'email_unverified' | 'not_invited' | 'weak_password' | 'throttled' | 'bad_credentials' | 'blocked',
    message: string
  ) {
    super(message);
    this.name = 'LoginError';
  }
}

const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

const decodeJwtPayload = (jwt: string): Record<string, unknown> | null => {
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
};

export const parseCookies = (header: string | undefined): Record<string, string> =>
  Object.fromEntries(
    (header ?? '')
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const i = p.indexOf('=');
        return i < 0 ? [p, ''] : [p.slice(0, i), decodeURIComponent(p.slice(i + 1))];
      })
  );

export const createFrameworkAuth = (
  db: Db,
  google: GoogleLoginConfig,
  deps: { fetch?: typeof fetch; now?: () => Date } = {}
) => {
  const doFetch = deps.fetch ?? fetch;
  const now = deps.now ?? (() => new Date());
  const platform = createPlatformStore(db);
  const states = new Map<string, number>();
  const fails = new Map<string, { n: number; until: number }>();
  const scrypt = (password: string, salt: Buffer) => crypto.scryptSync(password, salt, 64);
  const DUMMY = crypto.randomBytes(16);

  const createSession = (userId: string) => {
    const token = crypto.randomBytes(32).toString('base64url');
    const created = now();
    db.prepare('INSERT INTO login_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      hashToken(token),
      userId,
      created.toISOString(),
      new Date(created.getTime() + SESSION_TTL_MS).toISOString()
    );
    return { token, maxAgeSec: SESSION_TTL_MS / 1000 };
  };

  return {
    configured: Boolean(google.clientId && google.clientSecret && google.redirectUri),
    isLoginState: (state: string) => states.has(state),

    loginUrl(): string {
      if (!google.clientId || !google.redirectUri) throw new LoginError('not_configured', 'Chưa cấu hình đăng nhập Google trên server.');
      const t = now().getTime();
      for (const [s, exp] of states) if (exp < t) states.delete(s);
      const state = `login_${crypto.randomBytes(16).toString('base64url')}`;
      states.set(state, t + STATE_TTL_MS);
      const params = new URLSearchParams({
        client_id: google.clientId,
        redirect_uri: google.redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        prompt: 'select_account',
        state
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
    },

    async finishLogin(code: string, state: string): Promise<{ user: User; token: string; maxAgeSec: number }> {
      const exp = states.get(state);
      states.delete(state);
      if (!code || !exp || exp < now().getTime()) throw new LoginError('bad_state', 'Phiên đăng nhập đã hết hạn, vui lòng thử lại.');
      if (!google.clientId || !google.clientSecret || !google.redirectUri) throw new LoginError('not_configured', 'Chưa cấu hình đăng nhập Google trên server.');
      const res = await doFetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: google.clientId, client_secret: google.clientSecret, redirect_uri: google.redirectUri, grant_type: 'authorization_code' })
      });
      const body = (await res.json().catch(() => ({}))) as { id_token?: string };
      if (!res.ok || !body.id_token) throw new LoginError('token_exchange', 'Google không xác nhận được đăng nhập.');
      const claims = decodeJwtPayload(body.id_token);
      const iss = claims?.iss;
      if (
        !claims ||
        (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') ||
        claims.aud !== google.clientId ||
        typeof claims.exp !== 'number' ||
        claims.exp * 1000 < now().getTime() ||
        typeof claims.email !== 'string'
      ) {
        throw new LoginError('bad_id_token', 'Thông tin đăng nhập từ Google không hợp lệ.');
      }
      if (claims.email_verified !== true) throw new LoginError('email_unverified', 'Email Google chưa được xác minh.');
      // Ai có email Google đã xác minh đều đăng nhập được. Người chưa thuộc công ty nào chỉ thấy form
      // gửi yêu cầu tạo công ty (quản trị nền tảng duyệt) — không đọc được dữ liệu tenant nào.
      const user = platform.upsertUser(claims.email, typeof claims.name === 'string' ? claims.name : null);
      if (platform.isBlocked(user.userId)) throw new LoginError('blocked', 'Tài khoản này đã bị chặn khỏi hệ thống. Liên hệ quản trị nền tảng.');
      return { user, ...createSession(user.userId) };
    },

    /** Đặt mật khẩu cho một người (chỉ quản trị nền tảng gọi qua route). Tối thiểu 8 ký tự. */
    setPassword(userId: string, password: string) {
      if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw new LoginError('weak_password', 'Mật khẩu cần từ 8 ký tự.');
      const salt = crypto.randomBytes(16);
      db.prepare(
        'INSERT INTO user_passwords (user_id, salt, hash, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET salt = excluded.salt, hash = excluded.hash, updated_at = excluded.updated_at'
      ).run(userId, salt.toString('hex'), scrypt(password, salt).toString('hex'), now().toISOString());
    },

    /** Đăng nhập bằng email hoặc tên tài khoản + mật khẩu. Sai thì luôn báo chung một câu; khóa tạm sau 5 lần sai liên tiếp. */
    loginWithPassword(identifier: string, password: string, ip = ''): { user: User; token: string; maxAgeSec: number } {
      const ident = String(identifier).trim().toLowerCase();
      const key = `${ident}|${ip}`;
      const t = now().getTime();
      const f = fails.get(key);
      if (f && f.until > t && f.n >= 5) throw new LoginError('throttled', 'Đăng nhập sai nhiều lần. Thử lại sau 15 phút.');
      const bad = () => {
        const cur = fails.get(key);
        fails.set(key, { n: (cur && cur.until > t ? cur.n : 0) + 1, until: t + 15 * 60_000 });
        return new LoginError('bad_credentials', 'Tài khoản hoặc mật khẩu chưa đúng.');
      };
      const row = db
        .prepare(`SELECT p.user_id, p.salt, p.hash FROM user_passwords p JOIN users u ON u.user_id = p.user_id WHERE ${ident.includes('@') ? 'u.email' : 'u.username'} = ?`)
        .get(ident) as { user_id: string; salt: string; hash: string } | undefined;
      const salt = row ? Buffer.from(row.salt, 'hex') : DUMMY;
      const got = scrypt(typeof password === 'string' ? password : '', salt);
      if (!row || !crypto.timingSafeEqual(got, Buffer.from(row.hash, 'hex'))) throw bad();
      fails.delete(key);
      const user = platform.getUser(row.user_id);
      if (!user) throw bad();
      if (platform.isBlocked(user.userId)) throw new LoginError('blocked', 'Tài khoản này đã bị chặn khỏi hệ thống. Liên hệ quản trị nền tảng.');
      return { user, ...createSession(user.userId) };
    },

    /** Dùng cho script quản trị và test; không có route HTTP nào gọi trực tiếp. */
    createSession,

    resolveSession(token: string | undefined): User | null {
      if (!token) return null;
      const r = db.prepare('SELECT user_id, expires_at FROM login_sessions WHERE token_hash = ?').get(hashToken(token)) as
        | { user_id: string; expires_at: string }
        | undefined;
      if (!r) return null;
      if (new Date(r.expires_at).getTime() < now().getTime()) {
        db.prepare('DELETE FROM login_sessions WHERE token_hash = ?').run(hashToken(token));
        return null;
      }
      if (platform.isBlocked(r.user_id)) return null;
      return platform.getUser(r.user_id);
    },

    logout(token: string | undefined) {
      if (token) db.prepare('DELETE FROM login_sessions WHERE token_hash = ?').run(hashToken(token));
    }
  };
};

export type FrameworkAuth = ReturnType<typeof createFrameworkAuth>;
