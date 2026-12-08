/**
 * Quản trị nền tảng từ dòng lệnh (chưa có UI quản trị đa tenant — ngoài phạm vi).
 *
 *   npx tsx scripts/framework-admin.ts create-tenant <tenantId> "<Tên>" [companyId]
 *   npx tsx scripts/framework-admin.ts add-member <tenantId> <email> <roles: owner,approver,viewer>
 *   npx tsx scripts/framework-admin.ts list
 *   npx tsx scripts/framework-admin.ts suspend|activate <tenantId>
 *   npx tsx scripts/framework-admin.ts grant-admin|revoke-admin <email>   (quản trị nền tảng: duyệt công ty đăng ký)
 *   npx tsx scripts/framework-admin.ts admins
 */
import fs from 'node:fs';
import path from 'node:path';
import { isRole } from '../src/framework/core/tenancy/roles';
import { openFrameworkDb } from '../src/framework/storage/db';
import { createPlatformStore, tenantScope } from '../src/framework/storage/tenantStore';
import { createOnboardingStore } from '../src/framework/storage/onboardingStore';

const dbPath = process.env.FRAMEWORK_DB_PATH || path.join(process.cwd(), '.data', 'agent.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });
const db = openFrameworkDb(dbPath);
const platform = createPlatformStore(db);
const [cmd, ...args] = process.argv.slice(2);

const fail = (msg: string) => {
  console.error(msg);
  process.exit(1);
};

switch (cmd) {
  case 'create-tenant': {
    const [tenantId, name, companyId] = args;
    if (!tenantId || !name) fail('Cách dùng: create-tenant <tenantId> "<Tên>" [companyId]');
    const t = platform.createTenant({ tenantId, name, companyId: companyId ?? null });
    tenantScope(db, t.tenantId).audit({ actorUserId: null, action: 'tenant.create', targetType: 'tenant', targetId: t.tenantId, detail: { name: t.name } });
    console.log(`Đã tạo tenant ${t.tenantId} (${t.name}).`);
    break;
  }
  case 'add-member': {
    const [tenantId, email, rolesRaw] = args;
    const roles = (rolesRaw ?? '').split(',').map((r) => r.trim()).filter(isRole);
    if (!tenantId || !email || !roles.length) fail('Cách dùng: add-member <tenantId> <email> <owner,approver,viewer>');
    if (!platform.getTenant(tenantId)) fail(`Không có tenant ${tenantId}.`);
    const user = platform.upsertUser(email);
    tenantScope(db, tenantId).setMember(user.userId, roles, null);
    console.log(`Đã thêm thành viên vào ${tenantId} với vai trò ${roles.join(', ')}.`);
    break;
  }
  case 'list': {
    for (const t of platform.listTenants()) {
      const members = tenantScope(db, t.tenantId).listMembers();
      console.log(`${t.tenantId}\t${t.name}\t${t.status}\t${members.length} thành viên`);
    }
    break;
  }
  case 'suspend':
  case 'activate': {
    const [tenantId] = args;
    if (!tenantId || !platform.getTenant(tenantId)) fail('Không có tenant này.');
    platform.setTenantStatus(tenantId, cmd === 'suspend' ? 'suspended' : 'active');
    tenantScope(db, tenantId).audit({ actorUserId: null, action: `tenant.${cmd}`, targetType: 'tenant', targetId: tenantId });
    console.log(`Tenant ${tenantId}: ${cmd === 'suspend' ? 'đã tạm khóa' : 'đã mở lại'}.`);
    break;
  }
  case 'grant-admin':
  case 'revoke-admin': {
    const [email] = args;
    if (!email) fail(`Cách dùng: ${cmd} <email>`);
    const ob = createOnboardingStore(db);
    if (cmd === 'grant-admin') ob.grantAdmin(email);
    else ob.revokeAdmin(email);
    console.log(cmd === 'grant-admin' ? 'Đã cấp quyền quản trị nền tảng.' : 'Đã gỡ quyền quản trị nền tảng.');
    break;
  }
  case 'admins': {
    console.log(`${createOnboardingStore(db).listAdmins().length} quản trị nền tảng.`);
    break;
  }
  default:
    fail('Lệnh: create-tenant | add-member | list | suspend | activate | grant-admin | revoke-admin | admins');
}
