import { digestPrefs } from './digest';
import type { Express, NextFunction, Request, Response } from 'express';
import { resolveTenantConfig } from '../../src/framework/core/config/tenantConfig';
import { assertCan, ForbiddenError, isRole, type Permission, type TenantContext } from '../../src/framework/core/tenancy/roles';
import { ConfigValidationError, createPlatformStore, tenantScope, type TenantScope, type User } from '../../src/framework/storage/tenantStore';
import { PluginNotAvailableError } from '../../src/framework/core/plugins/registry';
import { KeyringUnavailableError } from '../../src/framework/storage/tenantKeys';
import type { Db } from '../../src/framework/storage/db';
import { LoginError, parseCookies, SESSION_COOKIE, type FrameworkAuth } from './auth';
import type { FrameworkRuntime } from './bootstrap';
import { campaignService, StateError } from '../../src/framework/app/campaignService';
import { ResearchFailedError, researchService } from '../../src/framework/app/researchService';
import { bookingService } from '../../src/framework/app/bookingService';
import { creatorListRepo } from '../../src/framework/storage/creatorListStore';
import { createOnboardingStore, NotPlatformAdminError, OnboardingError } from '../../src/framework/storage/onboardingStore';
import { createWorkspaceStore, isCollection, JoinError, tenantRecords } from '../../src/framework/storage/workspaceStore';
import crypto from 'node:crypto';
import { InvalidTransitionError } from '../../src/framework/core/campaign/stateMachine';
import { ConflictError, NotFoundError } from '../../src/framework/storage/campaignStore';
import { TemplateValidationError } from '../../src/framework/storage/templateStore';

export interface FrameworkRequest extends Request {
  fwUser?: User;
  fwTenant?: TenantContext;
  fwScope?: TenantScope;
}

const sessionToken = (req: Request) => parseCookies(req.headers.cookie)[SESSION_COOKIE];

const setSessionCookie = (res: Response, token: string, maxAgeSec: number, secure: boolean) =>
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure ? '; Secure' : ''}`
  );

const clearSessionCookie = (res: Response) => res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);

/** Lỗi nghiệp vụ → HTTP; không lộ stack/chi tiết nội bộ. */
export const sendError = (res: Response, e: unknown) => {
  if (e instanceof ForbiddenError || e instanceof NotPlatformAdminError) return res.status(403).json({ message: e.message });
  if (e instanceof OnboardingError) return res.status(409).json({ message: e.message });
  if (e instanceof JoinError) return res.status(400).json({ message: e.message });
  if (e instanceof ConfigValidationError) return res.status(400).json({ message: 'Config không hợp lệ.', errors: e.errors });
  if (e instanceof TemplateValidationError) return res.status(400).json({ message: 'Template không hợp lệ.', errors: e.errors });
  if (e instanceof NotFoundError) return res.status(404).json({ message: e.message });
  if (e instanceof StateError || e instanceof ConflictError || e instanceof InvalidTransitionError) return res.status(409).json({ message: e.message });
  if (e instanceof ResearchFailedError) return res.status(e.retryable ? 503 : 502).json({ message: e.message, retryable: e.retryable });
  if (e instanceof KeyringUnavailableError) return res.status(503).json({ message: e.message });
  if (e instanceof PluginNotAvailableError) return res.status(409).json({ message: e.message, missing: e.missing });
  const message = e instanceof Error ? e.message : 'Lỗi không xác định.';
  return res.status(400).json({ message });
};

/**
 * Middleware: bắt buộc đăng nhập.
 * Mutation chỉ nhận JSON (form cross-site không gửi được application/json), kết hợp cookie SameSite=Lax để chống CSRF.
 */
export const requireUser = (auth: FrameworkAuth) => (req: FrameworkRequest, res: Response, next: NextFunction) => {
  const user = auth.resolveSession(sessionToken(req));
  if (!user) return res.status(401).json({ message: 'Bạn cần đăng nhập.' });
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !req.is('application/json')) {
    return res.status(415).json({ message: 'Yêu cầu phải là JSON.' });
  }
  req.fwUser = user;
  next();
};

/**
 * Middleware: xác định tenant từ :tenantId và kiểm tra membership.
 * Không phải thành viên → 404 (không tiết lộ tenant có tồn tại hay không).
 */
export const requireTenant = (db: Db, permission: Permission = 'tenant.read') => (req: FrameworkRequest, res: Response, next: NextFunction) => {
  const user = req.fwUser;
  if (!user) return res.status(401).json({ message: 'Bạn cần đăng nhập.' });
  const scope = tenantScope(db, String(req.params.tenantId || ''));
  const tenant = scope.getTenant();
  const member = tenant ? scope.getMembership(user.userId) : null;
  if (!tenant || !member) return res.status(404).json({ message: 'Không tìm thấy tenant.' });
  if (tenant.status !== 'active') return res.status(423).json({ message: 'Tenant đang tạm khóa.' });
  const ctx: TenantContext = { tenantId: tenant.tenantId, userId: user.userId, roles: member.roles };
  try {
    assertCan(ctx, permission);
  } catch (e) {
    return sendError(res, e);
  }
  req.fwTenant = ctx;
  req.fwScope = scope;
  next();
};

export const registerFrameworkRoutes = (app: Express, runtime: FrameworkRuntime, auth: FrameworkAuth, opts: { secureCookies?: boolean } = {}) => {
  const { db, registry } = runtime;
  const platform = createPlatformStore(db);
  const secure = Boolean(opts.secureCookies);
  const authed = requireUser(auth);

  app.get('/api/fw/auth/login', (_req, res) => {
    try {
      res.redirect(auth.loginUrl());
    } catch (e) {
      res.status(503).send(e instanceof Error ? e.message : 'Chưa cấu hình đăng nhập.');
    }
  });

  /** Callback dùng chung redirect URI với Gmail; server.ts chuyển sang đây khi state là state đăng nhập. */
  const handleLoginCallback = async (req: Request, res: Response) => {
    try {
      const { token, maxAgeSec } = await auth.finishLogin(String(req.query.code ?? ''), String(req.query.state ?? ''));
      // Email trong PLATFORM_ADMIN_EMAILS tự thành quản trị nền tảng, chỉ khi đăng nhập Google (email đã được Google xác minh).
      const who = auth.resolveSession(token);
      const adminEmails = (process.env.PLATFORM_ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
      if (who && adminEmails.includes(who.email.toLowerCase())) {
        onboarding.grantAdmin(who.email);
        // Quản trị nền tảng không cần chờ duyệt: các yêu cầu tạo công ty của chính mình được duyệt luôn.
        for (const r of onboarding.mine(who.userId)) if (r.status === 'pending') onboarding.approve(who.userId, r.id);
      }
      setSessionCookie(res, token, maxAgeSec, secure);
      res.redirect('/?view=campaign-agent');
    } catch (e) {
      if (e instanceof LoginError && e.code === 'bad_state') return res.redirect('/?view=campaign-agent&login=expired');
      const msg = e instanceof LoginError ? e.message : 'Không đăng nhập được.';
      res.status(e instanceof LoginError && e.code === 'not_invited' ? 403 : 400).send(msg);
    }
  };
  app.get('/api/fw/auth/callback', handleLoginCallback);

  /**
   * Quét QR xem thử: mã trong liên kết khớp một dòng demo_links chưa thu hồi thì mở phiên cho tài khoản đó.
   * Chỉ cho vào nếu tài khoản KHÔNG có quyền nào ngoài viewer (kể cả bị nâng quyền sau đó) và không phải quản trị nền tảng.
   */
  const demoHits = new Map<string, number[]>();
  app.get('/api/fw/demo/enter', (req: FrameworkRequest, res) => {
    const nowMs = Date.now();
    const hits = (demoHits.get(req.ip ?? '') ?? []).filter((t) => nowMs - t < 60_000);
    if (hits.length >= 20) return res.status(429).send('Thử lại sau ít phút.');
    demoHits.set(req.ip ?? '', [...hits, nowMs]);
    const deny = () => res.status(403).send('Liên kết xem thử không còn hiệu lực.');
    try {
      const t = typeof req.query.t === 'string' ? req.query.t : '';
      if (t.length < 20 || t.length > 200) return deny();
      const row = db.prepare('SELECT user_id FROM demo_links WHERE token_hash = ? AND revoked_at IS NULL').get(crypto.createHash('sha256').update(t).digest('hex')) as { user_id: string } | undefined;
      if (!row || platform.isBlocked(row.user_id) || onboarding.isAdmin(row.user_id)) return deny();
      const members = db.prepare('SELECT roles FROM memberships WHERE user_id = ?').all(row.user_id) as Array<{ roles: string }>;
      if (!members.length || members.some((m) => (JSON.parse(m.roles) as string[]).some((r) => r !== 'viewer'))) return deny();
      const { token, maxAgeSec } = auth.createSession(row.user_id);
      setSessionCookie(res, token, maxAgeSec, secure);
      res.redirect('/?view=dashboard&hello=1');
    } catch (e) {
      sendError(res, e);
    }
  });

  app.post('/api/fw/auth/password', (req: FrameworkRequest, res) => {
    if (!req.is('application/json')) return res.status(415).json({ message: 'Yêu cầu phải là JSON.' });
    try {
      const { token, maxAgeSec } = auth.loginWithPassword(String(req.body?.email ?? ''), String(req.body?.password ?? ''), req.ip ?? '');
      setSessionCookie(res, token, maxAgeSec, secure);
      res.json({ ok: true });
    } catch (e) {
      if (e instanceof LoginError) return res.status(e.code === 'throttled' ? 429 : 401).json({ message: e.message });
      sendError(res, e);
    }
  });

  /**
   * Tự đăng ký bằng email + mật khẩu (email nào cũng được). Tài khoản mới chưa thuộc công ty nào nên chưa xem được dữ liệu:
   * phải nhập tên công ty + mã mời (hoặc gửi yêu cầu để chủ duyệt). Email đã có tài khoản thì từ chối để không ai chiếm
   * được tài khoản của thành viên đã được mời.
   */
  const registerHits = new Map<string, number[]>();
  app.post('/api/fw/auth/register', (req: FrameworkRequest, res) => {
    if (!req.is('application/json')) return res.status(415).json({ message: 'Yêu cầu phải là JSON.' });
    try {
      const nowMs = Date.now();
      const hits = (registerHits.get(req.ip ?? '') ?? []).filter((t) => nowMs - t < 3600_000);
      if (hits.length >= 10) return res.status(429).json({ message: 'Tạo tài khoản quá nhiều lần. Thử lại sau 1 giờ.' });
      registerHits.set(req.ip ?? '', [...hits, nowMs]);
      const email = String(req.body?.email ?? '').trim();
      const password = String(req.body?.password ?? '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return res.status(400).json({ message: 'Email chưa đúng.' });
      if (password.length < 8) return res.status(400).json({ message: 'Mật khẩu cần từ 8 ký tự.' });
      if (platform.findUserByEmail(email)) return res.status(409).json({ message: 'Email này đã có tài khoản. Hãy đăng nhập (hoặc dùng Google).' });
      const user = platform.upsertUser(email, null);
      auth.setPassword(user.userId, password);
      const { token, maxAgeSec } = auth.createSession(user.userId);
      setSessionCookie(res, token, maxAgeSec, secure);
      res.json({ ok: true });
    } catch (e) {
      if (e instanceof LoginError) return res.status(400).json({ message: e.message });
      sendError(res, e);
    }
  });

  /** Quản trị nền tảng tạo/đặt lại mật khẩu cho một tài khoản (không cho tự đăng ký để tránh mạo danh email). */
  app.post('/api/fw/admin/users/password', authed, (req: FrameworkRequest, res) => {
    try {
      if (!onboarding.isAdmin(req.fwUser!.userId)) return res.status(403).json({ message: 'Chỉ quản trị nền tảng.' });
      const email = String(req.body?.email ?? '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Email chưa đúng.' });
      const user = platform.upsertUser(email, typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : null);
      auth.setPassword(user.userId, String(req.body?.password ?? ''));
      const username = typeof req.body?.username === 'string' && req.body.username.trim() ? platform.setUsername(user.userId, req.body.username) : null;
      res.json({ ok: true, email: user.email, username });
    } catch (e) {
      if (e instanceof LoginError) return res.status(400).json({ message: e.message });
      if (e instanceof Error && /tên tài khoản/i.test(e.message)) return res.status(400).json({ message: e.message });
      sendError(res, e);
    }
  });

  app.post('/api/fw/auth/logout', (req, res) => {
    auth.logout(sessionToken(req));
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/fw/me', authed, (req: FrameworkRequest, res) => {
    const user = req.fwUser!;
    res.json({
      user,
      tenants: platform.tenantsOfUser(user.userId).map((t) => ({ tenantId: t.tenantId, name: t.name, companyId: t.companyId, roles: t.roles })),
      isPlatformAdmin: onboarding.isAdmin(user.userId),
      requests: onboarding.mine(user.userId),
      joinRequests: workspace.mine(user.userId)
    });
  });

  // ---------- Công ty tự đăng ký, quản trị nền tảng duyệt ----------
  const onboarding = createOnboardingStore(db);
  const workspace = createWorkspaceStore(db);
  const wrap =
    (fn: (req: FrameworkRequest) => unknown) =>
    async (req: FrameworkRequest, res: Response) => {
      try {
        res.json(await fn(req));
      } catch (e) {
        sendError(res, e);
      }
    };
  // Mã nhận quyền quản trị lần đầu: chỉ tồn tại khi chưa có quản trị nào; in ra console server (không qua email).
  let setupToken: string | null = onboarding.adminCount() === 0 ? crypto.randomBytes(18).toString('base64url') : null;
  if (setupToken) console.log(`[framework] Chưa có quản trị nền tảng. Đăng nhập Google rồi mở: /api/fw/setup-admin?token=${setupToken}`);
  app.get('/api/fw/setup-admin', authed, (req: FrameworkRequest, res) => {
    const ok = onboarding.claimFirstAdmin(req.fwUser!.userId, String(req.query.token ?? ''), setupToken);
    if (!ok) return res.status(403).send('Mã không đúng hoặc nền tảng đã có quản trị.');
    setupToken = null;
    res.redirect('/?view=campaign-agent&admin=1');
  });
  app.post('/api/fw/tenant-requests', authed, wrap((req) => onboarding.submit(req.fwUser!.userId, req.body ?? {})));
  app.post('/api/fw/tenant-requests/:id/cancel', authed, wrap((req) => (onboarding.cancel(req.fwUser!.userId, String(req.params.id)), { ok: true })));
  app.get('/api/fw/admin/tenant-requests', authed, wrap((req) => onboarding.list(req.fwUser!.userId, req.query.status === 'pending' ? 'pending' : undefined)));
  app.post(
    '/api/fw/admin/tenant-requests/:id/approve',
    authed,
    wrap((req) => onboarding.approve(req.fwUser!.userId, String(req.params.id), { tenantId: typeof req.body?.tenantId === 'string' ? req.body.tenantId : undefined }))
  );
  app.post('/api/fw/admin/tenant-requests/:id/reject', authed, wrap((req) => onboarding.reject(req.fwUser!.userId, String(req.params.id), req.body?.reason)));
  // Quản trị nền tảng xem và duyệt yêu cầu vào bất kỳ công ty nào (chủ công ty vẫn duyệt được công ty của mình).
  const adminOnly = (req: FrameworkRequest) => {
    if (!onboarding.isAdmin(req.fwUser!.userId)) throw new NotPlatformAdminError();
  };
  app.get('/api/fw/admin/join-requests', authed, wrap((req) => (adminOnly(req), workspace.pendingAll())));
  app.post('/api/fw/admin/join-requests/:id/approve', authed, wrap((req) => {
    adminOnly(req);
    const r = workspace.get(String(req.params.id));
    if (!r) throw new JoinError('Không có yêu cầu này.');
    const roles = Array.isArray(req.body?.roles) ? req.body.roles.filter(isRole) : ['viewer'];
    return workspace.decide(r.tenantId, r.id, req.fwUser!.userId, { approve: true, roles });
  }));
  app.post('/api/fw/admin/join-requests/:id/reject', authed, wrap((req) => {
    adminOnly(req);
    const r = workspace.get(String(req.params.id));
    if (!r) throw new JoinError('Không có yêu cầu này.');
    return workspace.decide(r.tenantId, r.id, req.fwUser!.userId, { approve: false, reason: req.body?.reason });
  }));
  app.get('/api/fw/admin/users', authed, wrap((req) => onboarding.listUsers(req.fwUser!.userId)));
  app.post('/api/fw/admin/users/:userId/kick', authed, wrap((req) => onboarding.kickUser(req.fwUser!.userId, String(req.params.userId))));
  app.post('/api/fw/admin/users/:userId/restore', authed, wrap((req) => onboarding.restoreUser(req.fwUser!.userId, String(req.params.userId))));
  app.get('/api/fw/admin/tenants', authed, wrap((req) => onboarding.tenants(req.fwUser!.userId)));
  app.post(
    '/api/fw/admin/tenants/:tenantId/status',
    authed,
    wrap((req) => {
      const status = req.body?.status;
      if (status !== 'active' && status !== 'suspended') throw new Error('status phải là active hoặc suspended.');
      onboarding.setTenantStatus(req.fwUser!.userId, String(req.params.tenantId), status);
      return { ok: true };
    })
  );

  app.get('/api/fw/tenants/:tenantId/config', authed, requireTenant(db, 'tenant.read'), (req: FrameworkRequest, res) => {
    try {
      res.json(req.fwScope!.getConfig());
    } catch (e) {
      sendError(res, e);
    }
  });

  app.put('/api/fw/tenants/:tenantId/config', authed, requireTenant(db, 'tenant.manage'), (req: FrameworkRequest, res) => {
    try {
      const { override, expectedVersion } = req.body ?? {};
      // Config chỉ được trỏ tới plugin đã cài trên server.
      const check = resolveTenantConfig(override ?? {});
      if (check.ok) registry.resolveForTenant(check.config);
      res.json(req.fwScope!.setConfig(override ?? {}, req.fwUser!.userId, typeof expectedVersion === 'number' ? expectedVersion : undefined));
    } catch (e) {
      sendError(res, e);
    }
  });

  app.get('/api/fw/tenants/:tenantId/members', authed, requireTenant(db, 'tenant.read'), (req: FrameworkRequest, res) => {
    res.json(req.fwScope!.listMembers());
  });

  /** Owner mời/sửa thành viên theo email. Người được mời đăng nhập Google bằng đúng email này. */
  app.put('/api/fw/tenants/:tenantId/members', authed, requireTenant(db, 'tenant.manage'), (req: FrameworkRequest, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const roles = Array.isArray(req.body?.roles) ? req.body.roles.filter(isRole) : [];
      const user = platform.upsertUser(email);
      req.fwScope!.setMember(user.userId, roles, req.fwUser!.userId);
      res.json(req.fwScope!.getMembership(user.userId));
    } catch (e) {
      sendError(res, e);
    }
  });

  app.delete('/api/fw/tenants/:tenantId/members/:userId', authed, requireTenant(db, 'tenant.manage'), (req: FrameworkRequest, res) => {
    try {
      req.fwScope!.removeMember(String(req.params.userId), req.fwUser!.userId);
      res.json({ ok: true });
    } catch (e) {
      sendError(res, e);
    }
  });

  app.get('/api/fw/tenants/:tenantId/audit', authed, requireTenant(db, 'audit.read'), (req: FrameworkRequest, res) => {
    const limit = Number(req.query.limit) || undefined;
    const action = typeof req.query.action === 'string' ? req.query.action : undefined;
    res.json(req.fwScope!.listAudit({ limit, action }));
  });

  /** Danh sách plugin đã cài (để owner chọn trong config) — không có thông tin tenant nào. */
  app.get('/api/fw/plugins', authed, (_req, res) => {
    const describe = (p: { id: string; kind: string; displayName: string; secrets?: unknown }) => ({ id: p.id, kind: p.kind, displayName: p.displayName, secrets: p.secrets ?? [] });
    res.json([...registry.list('research'), ...registry.list('channel'), ...registry.list('llm')].map(describe));
  });

  /** Secret: chỉ owner ghi; đọc ra chỉ có tên, không bao giờ có giá trị. */
  app.get('/api/fw/tenants/:tenantId/secrets', authed, requireTenant(db, 'tenant.manage'), (req: FrameworkRequest, res) => {
    res.json(runtime.secrets.forTenant(req.fwTenant!.tenantId).list());
  });

  app.put('/api/fw/tenants/:tenantId/secrets/:name', authed, requireTenant(db, 'tenant.manage'), (req: FrameworkRequest, res) => {
    try {
      const name = String(req.params.name);
      runtime.secrets.forTenant(req.fwTenant!.tenantId).set(name, typeof req.body?.value === 'string' ? req.body.value : '', req.fwUser!.userId);
      req.fwScope!.audit({ actorUserId: req.fwUser!.userId, action: 'secret.set', targetType: 'secret', targetId: name });
      res.json({ ok: true });
    } catch (e) {
      sendError(res, e);
    }
  });

  app.delete('/api/fw/tenants/:tenantId/secrets/:name', authed, requireTenant(db, 'tenant.manage'), (req: FrameworkRequest, res) => {
    const name = String(req.params.name);
    runtime.secrets.forTenant(req.fwTenant!.tenantId).remove(name);
    req.fwScope!.audit({ actorUserId: req.fwUser!.userId, action: 'secret.remove', targetType: 'secret', targetId: name });
    res.json({ ok: true });
  });

  // ---------- Campaign / template / brief ----------
  const svc = (req: FrameworkRequest) => campaignService(runtime.app, req.fwTenant!);
  const T = '/api/fw/tenants/:tenantId';
  const tenantRead = [authed, requireTenant(db, 'tenant.read')];
  const route =
    (fn: (req: FrameworkRequest) => unknown) =>
    async (req: FrameworkRequest, res: Response) => {
      try {
        res.json(await fn(req));
      } catch (e) {
        sendError(res, e);
      }
    };

  app.get(`${T}/templates`, ...tenantRead, route((req) => svc(req).listTemplates()));
  app.put(`${T}/templates/:templateId`, ...tenantRead, route((req) => svc(req).saveTemplate({ ...req.body, id: String(req.params.templateId) })));
  app.delete(`${T}/templates/:templateId`, ...tenantRead, route((req) => (svc(req).removeTemplate(String(req.params.templateId)), { ok: true })));
  app.get(`${T}/suggestions`, ...tenantRead, route((req) => svc(req).suggestions(Number(req.query.days) || 45)));
  app.get(`${T}/campaigns`, ...tenantRead, route((req) => svc(req).listCampaigns()));
  app.get(`${T}/campaign-progress`, ...tenantRead, route((req) => svc(req).progress()));
  app.post(`${T}/campaigns`, ...tenantRead, route((req) => (req.body?.eventKey && !req.body?.name ? svc(req).createFromSuggestion(String(req.body.eventKey)) : svc(req).createCampaign(req.body ?? {}))));
  app.get(`${T}/campaigns/:campaignId`, ...tenantRead, route((req) => svc(req).getCampaign(String(req.params.campaignId))));
  app.post(`${T}/directions`, ...tenantRead, route((req) => svc(req).directions(String(req.body?.month ?? ''), req.body?.product)));
  app.post(`${T}/campaigns/from-direction`, ...tenantRead, route((req) => svc(req).createFromDirection(req.body ?? {})));
  app.patch(`${T}/campaigns/:campaignId`, ...tenantRead, route((req) => svc(req).editSuggestion(String(req.params.campaignId), req.body ?? {})));
  app.post(`${T}/campaigns/:campaignId/approve`, ...tenantRead, route((req) => svc(req).approveSuggestion(String(req.params.campaignId))));
  app.get(`${T}/campaigns/:campaignId/brief-questions`, ...tenantRead, route((req) => svc(req).briefQuestions(String(req.params.campaignId))));
  app.put(
    `${T}/campaigns/:campaignId/brief`,
    ...tenantRead,
    async (req: FrameworkRequest, res: Response) => {
      try {
        const r = await svc(req).submitBrief(String(req.params.campaignId), req.body?.answers ?? {});
        if (!r.ok) return res.status(400).json({ message: 'Brief chưa hợp lệ.', errors: r.errors });
        res.json(r.brief);
      } catch (e) {
        sendError(res, e);
      }
    }
  );

  // ---------- Research + checkpoint danh sách ----------
  const rsvc = (req: FrameworkRequest) => researchService(runtime.app, req.fwTenant!);
  const C = `${T}/campaigns/:campaignId`;
  const cid = (req: FrameworkRequest) => String(req.params.campaignId);
  app.post(`${C}/research`, ...tenantRead, route((req) => rsvc(req).run(cid(req))));
  app.get(`${C}/rounds`, ...tenantRead, route((req) => rsvc(req).rounds(cid(req))));
  app.get(
    `${C}/candidates`,
    ...tenantRead,
    route((req) =>
      rsvc(req).listCandidates(cid(req), {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        sortBy: typeof req.query.sortBy === 'string' ? (req.query.sortBy as never) : undefined,
        dir: req.query.dir === 'asc' ? 'asc' : 'desc',
        minScore: req.query.minScore ? Number(req.query.minScore) : undefined
      })
    )
  );
  app.post(`${C}/candidates/approval`, ...tenantRead, route((req) => ({ updated: rsvc(req).setApproval(cid(req), Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [], req.body?.approved !== false) })));
  app.post(`${C}/reject-list`, ...tenantRead, route((req) => rsvc(req).rejectList(cid(req), typeof req.body?.feedback === 'string' ? req.body.feedback : '')));
  app.post(`${C}/approve-list`, ...tenantRead, route((req) => rsvc(req).approveList(cid(req))));
  app.post(`${C}/full-run`, ...tenantRead, route((req) => rsvc(req).approveFullRun(cid(req))));
  app.get(`${C}/checkpoints`, ...tenantRead, route((req) => rsvc(req).checkpoints(cid(req))));

  // ---------- Kênh + booking ----------
  const bsvc = (req: FrameworkRequest) => bookingService(runtime.app, req.fwTenant!);
  const CH = `${T}/channels/:channel`;
  const chOf = (req: FrameworkRequest) => String(req.params.channel);
  const accOf = (req: FrameworkRequest) => (typeof req.body?.accountId === 'string' ? req.body.accountId : typeof req.query.accountId === 'string' ? req.query.accountId : req.fwTenant!.userId);
  /** state OAuth kênh → (tenant, kênh, tài khoản, người bắt đầu); dùng một lần, hết hạn sau 10 phút. */
  const oauthStates = new Map<string, { ctx: NonNullable<FrameworkRequest['fwTenant']>; channel: string; accountId: string; exp: number }>();

  app.get(`${T}/channels`, ...tenantRead, route((req) => bsvc(req).channelsStatus()));
  app.get(`${CH}/session`, ...tenantRead, route((req) => bsvc(req).checkSession(chOf(req), accOf(req))));
  app.post(
    `${CH}/login/start`,
    ...tenantRead,
    route(async (req) => {
      const state = `ch_${crypto.randomBytes(16).toString('base64url')}`;
      const r = await bsvc(req).startLogin(chOf(req), accOf(req), state);
      if (r.authUrl) oauthStates.set(state, { ctx: req.fwTenant!, channel: chOf(req), accountId: accOf(req), exp: Date.now() + 10 * 60_000 });
      return r;
    })
  );
  app.post(`${CH}/login/finish`, ...tenantRead, route((req) => bsvc(req).finishLogin(chOf(req), accOf(req))));
  app.post(`${CH}/login/cancel`, ...tenantRead, route(async (req) => (await bsvc(req).cancelLogin(chOf(req), accOf(req)), { ok: true })));
  app.post(`${CH}/resume`, ...tenantRead, route((req) => bsvc(req).resumeChannel(chOf(req), accOf(req))));

  /** Callback OAuth của kênh (dùng chung redirect URI; server.ts chuyển sang đây khi state là state kênh). */
  const isChannelOAuthState = (state: string) => oauthStates.has(state);
  const handleChannelOAuthCallback = async (req: Request, res: Response) => {
    const state = String(req.query.state ?? '');
    const entry = oauthStates.get(state);
    oauthStates.delete(state);
    if (!entry || entry.exp < Date.now()) return res.status(400).send('Phiên kết nối đã hết hạn, hãy thử lại.');
    // Người bắt đầu phải chính là người đang đăng nhập (chống gắn tài khoản kênh vào tenant khác).
    const user = auth.resolveSession(sessionToken(req));
    if (!user || user.userId !== entry.ctx.userId) return res.status(403).send('Phiên đăng nhập không khớp người bắt đầu kết nối.');
    try {
      const s = await bookingService(runtime.app, entry.ctx).finishLogin(entry.channel, entry.accountId, { code: String(req.query.code ?? '') });
      res.redirect(`/?view=campaign-agent&channel=${encodeURIComponent(entry.channel)}&connected=${s.state === 'ok' ? '1' : '0'}${s.state === 'ok' ? '' : `&detail=${encodeURIComponent((s.detail ?? '').slice(0, 300))}`}`);
    } catch (e) {
      res.status(400).send(e instanceof Error ? e.message : 'Không kết nối được.');
    }
  };

  // Nhắc việc qua email: mỗi người tự bật/tắt cho chính mình.
  app.get(`${T}/digest-prefs`, ...tenantRead, route((req) => digestPrefs(db, req.fwTenant!).get()));
  app.put(`${T}/digest-prefs`, ...tenantRead, route((req) => digestPrefs(db, req.fwTenant!).set({ daily: typeof req.body?.daily === 'boolean' ? req.body.daily : undefined, weekly: typeof req.body?.weekly === 'boolean' ? req.body.weekly : undefined })));

  app.post(`${C}/booking/tick`, ...tenantRead, route((req) => bsvc(req).tick(cid(req))));
  app.post(`${C}/booking/auto`, ...tenantRead, route((req) => bsvc(req).setAutoRun(cid(req), req.body?.autoRun === true)));
  app.get(`${C}/booking`, ...tenantRead, route((req) => bsvc(req).status(cid(req))));
  app.post(
    `${C}/candidates/:candidateId/resolve`,
    ...tenantRead,
    route((req) => {
      const status = req.body?.status;
      if (!['confirmed', 'declined', 'over_budget'].includes(status)) throw new Error('Trạng thái phải là confirmed, declined hoặc over_budget.');
      return bsvc(req).resolveCandidate(cid(req), String(req.params.candidateId), status, typeof req.body?.note === 'string' ? req.body.note : undefined);
    })
  );
  // ---------- Danh sách KOC của công ty (nguồn research không cần API key) ----------
  app.get(`${T}/creator-list`, ...tenantRead, route((req) => {
    const repo = creatorListRepo(db, req.fwTenant!.tenantId);
    return { count: repo.count(), creators: repo.list(Math.min(Number(req.query.limit) || 200, 1000)) };
  }));
  app.post(`${T}/creator-list/import`, ...tenantRead, route((req) => {
    assertCan(req.fwTenant!, 'campaign.write');
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) throw new Error('Không có dòng nào để nhập.');
    const r = creatorListRepo(db, req.fwTenant!.tenantId).import(rows);
    req.fwScope!.audit({ actorUserId: req.fwUser!.userId, action: 'creator_list.import', detail: { added: r.added, updated: r.updated, errors: r.errors.length } });
    return r;
  }));
  app.delete(`${T}/creator-list`, ...tenantRead, route((req) => {
    assertCan(req.fwTenant!, 'tenant.manage');
    creatorListRepo(db, req.fwTenant!.tenantId).clear();
    req.fwScope!.audit({ actorUserId: req.fwUser!.userId, action: 'creator_list.clear' });
    return { ok: true };
  }));
  // ---------- Vào công ty: tên (kèm mã mời nếu có), luôn chờ chủ công ty hoặc Admin hệ thống duyệt ----------
  app.post('/api/fw/join', authed, wrap((req) => {
    const userId = req.fwUser!.userId;
    const result = workspace.join(userId, req.body ?? {});
    // Admin hệ thống không cần ai duyệt: vào thẳng với đủ quyền.
    if (!onboarding.isAdmin(userId)) return result;
    const { tenantId, tenantName } = result.request;
    workspace.decide(tenantId, result.request.id, userId, { approve: true, roles: ['owner', 'approver'] });
    return { joined: true, tenant: { tenantId, name: tenantName } };
  }));
  app.post('/api/fw/join-requests/:id/cancel', authed, wrap((req) => (workspace.cancel(req.fwUser!.userId, String(req.params.id)), { ok: true })));
  app.get(`${T}/join-code`, ...tenantRead, route((req) => (assertCan(req.fwTenant!, 'tenant.manage'), workspace.codeInfo(req.fwTenant!.tenantId))));
  // Mã chỉ hiện đúng một lần khi tạo; server chỉ giữ bản băm.
  app.post(`${T}/join-code`, ...tenantRead, route((req) => (assertCan(req.fwTenant!, 'tenant.manage'), { code: workspace.rotateCode(req.fwTenant!.tenantId, req.fwUser!.userId) })));
  app.delete(`${T}/join-code`, ...tenantRead, route((req) => (assertCan(req.fwTenant!, 'tenant.manage'), workspace.revokeCode(req.fwTenant!.tenantId, req.fwUser!.userId), { ok: true })));
  app.get(`${T}/join-requests`, ...tenantRead, route((req) => (assertCan(req.fwTenant!, 'tenant.manage'), workspace.pending(req.fwTenant!.tenantId))));
  app.post(`${T}/join-requests/:id/approve`, ...tenantRead, route((req) => {
    assertCan(req.fwTenant!, 'tenant.manage');
    const roles = Array.isArray(req.body?.roles) ? req.body.roles.filter(isRole) : ['viewer'];
    return workspace.decide(req.fwTenant!.tenantId, String(req.params.id), req.fwUser!.userId, { approve: true, roles });
  }));
  app.post(`${T}/join-requests/:id/reject`, ...tenantRead, route((req) => {
    assertCan(req.fwTenant!, 'tenant.manage');
    return workspace.decide(req.fwTenant!.tenantId, String(req.params.id), req.fwUser!.userId, { approve: false, reason: req.body?.reason });
  }));

  // ---------- Dữ liệu vận hành của app theo công ty: thành viên đọc; owner/approver ghi ----------
  const RECORD_ID_KEY: Record<string, string> = { bookings: 'bookingRecordId', creators: 'id', campaigns: 'id', products: 'id', imports: 'id' };
  const col = (req: FrameworkRequest) => {
    const c = String(req.params.collection);
    if (!isCollection(c)) throw new JoinError('Loại dữ liệu không hợp lệ.');
    return c;
  };
  app.get(`${T}/records/:collection`, ...tenantRead, route((req) => tenantRecords(db, req.fwTenant!.tenantId).list(col(req))));
  app.post(`${T}/records/:collection`, ...tenantRead, route((req) => {
    assertCan(req.fwTenant!, 'campaign.write');
    const c = col(req);
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    return tenantRecords(db, req.fwTenant!.tenantId).put(c, records, RECORD_ID_KEY[c], req.fwUser!.userId, req.body?.replace === true);
  }));
  app.delete(`${T}/records/:collection/:id`, ...tenantRead, route((req) => {
    assertCan(req.fwTenant!, 'campaign.write');
    tenantRecords(db, req.fwTenant!.tenantId).remove(col(req), String(req.params.id));
    return { ok: true };
  }));
  app.get(`${T}/notifications`, ...tenantRead, route((req) => bsvc(req).notifications()));
  app.post(`${T}/notifications/:id/resolve`, ...tenantRead, route((req) => (bsvc(req).resolveNotification(Number(req.params.id)), { ok: true })));

  return { handleLoginCallback, handleChannelOAuthCallback, isChannelOAuthState };
};
