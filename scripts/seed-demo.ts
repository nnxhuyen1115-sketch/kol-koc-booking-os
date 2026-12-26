/**
 * Tạo công ty "Creator Flow Demo" với dữ liệu minh hoạ (toàn bộ là dữ liệu giả) và một tài khoản CHỈ XEM
 * để gửi cho thầy cô / hội đồng. Không đụng tới dữ liệu của công ty thật.
 *
 *   npx tsx scripts/seed-demo.ts            tạo hoặc làm mới dữ liệu Demo (chạy lại bao nhiêu lần cũng được)
 *
 * Biến môi trường (tuỳ chọn):
 *   FRAMEWORK_DB_PATH   đường dẫn DB (mặc định .data/agent.db)
 *   DEMO_OWNER_EMAIL    email được làm chủ công ty Demo để vào xem/sửa (nếu email đó đã có tài khoản)
 *
 * Mật khẩu tài khoản xem được sinh ngẫu nhiên lần đầu và lưu ở .data/demo-account.txt (thư mục này không lên git).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createFrameworkAuth } from '../server/framework/auth';
import { createFrameworkRuntime } from '../server/framework/bootstrap';
import { campaignService } from '../src/framework/app/campaignService';
import { openFrameworkDb } from '../src/framework/storage/db';
import { createPlatformStore, tenantScope } from '../src/framework/storage/tenantStore';
import { tenantRecords } from '../src/framework/storage/workspaceStore';
import type { BookingRecord, BookingStatus } from '../src/types';

const TENANT_ID = 'demo';
const TENANT_NAME = 'Creator Flow Demo';
const VIEWER_EMAIL = 'demo.viewer@creatorflow.demo';
const VIEWER_USERNAME = 'demo';
const OWNER_EMAIL = process.env.DEMO_OWNER_EMAIL?.trim() || 'nnxhuyen1115@gmail.com';

const dataDir = path.join(process.cwd(), '.data');
const dbPath = process.env.FRAMEWORK_DB_PATH || path.join(dataDir, 'agent.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });
const db = openFrameworkDb(dbPath);
const platform = createPlatformStore(db);

// ---------- công ty + người dùng ----------
if (!platform.getTenant(TENANT_ID)) platform.createTenant({ tenantId: TENANT_ID, name: TENANT_NAME, companyId: TENANT_ID });
const scope = tenantScope(db, TENANT_ID);

const credFile = path.join(path.dirname(dbPath), 'demo-account.txt');
let password = '';
try {
  password = /Mật khẩu: (\S+)/.exec(fs.readFileSync(credFile, 'utf8'))?.[1] ?? '';
} catch {
  /* chưa có file */
}
if (password.length < 8) password = crypto.randomBytes(9).toString('base64url');
const viewer = platform.upsertUser(VIEWER_EMAIL, 'Tài khoản xem thử');
createFrameworkAuth(db, {}).setPassword(viewer.userId, password);
platform.setUsername(viewer.userId, VIEWER_USERNAME);
scope.setMember(viewer.userId, ['viewer'], null);
const owner = platform.findUserByEmail(OWNER_EMAIL);
if (owner) scope.setMember(owner.userId, ['owner', 'approver'], null);
const ownerCtx = { tenantId: TENANT_ID, userId: owner?.userId ?? viewer.userId, roles: ['owner', 'approver'] as ('owner' | 'approver')[] };

// ---------- dữ liệu minh hoạ ----------
const today = new Date();
today.setHours(0, 0, 0, 0);
const dmy = (offsetDays: number) => {
  const d = new Date(today.getTime() + offsetDays * 86_400_000);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};
const stamp = (offsetDays: number) => `10:00 ${dmy(offsetDays)}`;

// Ảnh minh hoạ 3D nằm ở public/demo-products/ (được serve tĩnh).
const PRODUCTS = [
  { id: 'demo-balo-urban', name: 'Balo laptop chống sốc Urban Go', brand: 'URBAN GO', category: 'Balo', price: 590_000, color: '#e11d48', img: '/demo-products/balo-urban-go.svg', rate: 10 },
  { id: 'demo-tui-mini', name: 'Túi đeo chéo Mini Daily', brand: 'DAILY', category: 'Túi', price: 320_000, color: '#7c3aed', img: '/demo-products/tui-mini-daily.svg', rate: 12 },
  { id: 'demo-vali-cabin', name: 'Vali kéo Cabin Air 20"', brand: 'AIRLINE', category: 'Vali', price: 1_250_000, color: '#0284c7', img: '/demo-products/vali-cabin-air.svg', rate: 8 },
  { id: 'demo-vi-slim', name: 'Ví da Slim Wallet', brand: 'SLIM', category: 'Ví', price: 450_000, color: '#059669', img: '/demo-products/vi-slim-wallet.svg', rate: 15 }
];
const products = PRODUCTS.map((p) => ({
  id: p.id, companyId: TENANT_ID, name: p.name, productName: p.name, displayName: p.name, brand: p.brand, category: p.category,
  price: p.price, priceDisplay: `${p.price.toLocaleString('vi-VN')}đ`, tiktokOrganicCommissionRate: p.rate, tiktokAdsCommissionRate: 2,
  tiktokShopUrl: '', briefUrl: '', image: p.img, coverImageUrl: p.img, coverImageStatus: 'external',
  galleryImages: [], activeCampaigns: [], aiKnowledgeStatus: 'pending', description: 'Sản phẩm minh hoạ.', usp: '', targetCustomer: '', samplePolicy: '', keyFeatures: [],
  source: 'Dữ liệu minh hoạ'
}));

const CREATORS = [
  ['Mai Anh Review', '@maianh.review', '320 triệu'], ['Khoa Đồ Xinh', '@khoa.doxinh', '185 triệu'], ['Thảo Lifestyle', '@thao.lifestyle', '540 triệu'],
  ['Bảo Travel', '@bao.travelvn', '96 triệu'], ['Linh Chi Daily', '@linhchi.daily', '410 triệu'], ['Nam Unbox', '@nam.unbox', '230 triệu'],
  ['Hà My Fashion', '@hamy.fashion', '275 triệu'], ['Quân Săn Sale', '@quan.sansale', '150 triệu'], ['Trang Minimal', '@trang.minimal', '88 triệu'],
  ['Phúc Review Tech', '@phuc.reviewtech', '360 triệu'], ['Ngọc Vlog', '@ngoc.vlog', '205 triệu'], ['Tuấn Du Lịch', '@tuan.dulich', '120 triệu'],
  ['Yến Nhi OOTD', '@yennhi.ootd', '470 triệu'], ['Đức Gear', '@duc.gear', '310 triệu'], ['Hương Sinh Viên', '@huong.sinhvien', '64 triệu'],
  ['Vy Chill', '@vy.chill', '175 triệu'], ['Long Phượt', '@long.phuot', '140 triệu'], ['Chi Pu Mini', '@chipu.mini', '255 triệu'],
  ['Sơn Đời Sống', '@son.doisong', '98 triệu'], ['Thu Hằng Haul', '@thuhang.haul', '390 triệu']
] as const;

const CAMPAIGNS = [
  { id: 'demo-cp-1212', name: 'Săn sale 12.12', start: -20, end: 10, status: 'active' as const },
  { id: 'demo-cp-tet', name: 'Tết Nguyên Đán 2027', start: -5, end: 55, status: 'active' as const },
  { id: 'demo-cp-btsc', name: 'Back to school', start: -70, end: -25, status: 'completed' as const }
];

// [trạng thái, số ngày kể từ lúc báo cast, ngày gửi hàng (âm = trước), ngày nhận, ngày air dự kiến, ngày air thật, có mã vận đơn, số đơn]
type Row = [BookingStatus, number, number | null, number | null, number | null, number | null, boolean, number | null];
const ROWS: Row[] = [
  ['Accepted', -1, null, null, null, null, false, null], ['Accepted', -2, null, null, null, null, false, null], ['Accepted', -1, null, null, null, null, false, null],
  ['Shipping Pending', -3, null, null, null, null, false, null], ['Shipping Pending', -4, null, null, null, null, false, null], ['Shipping Pending', -6, null, null, null, null, false, null],
  ['Shipping Pending', -9, null, null, null, null, false, null], ['Shipping Pending', -2, null, null, null, null, false, null],
  ['In Transit', -6, -4, null, null, null, true, null], ['In Transit', -7, -5, null, null, null, true, null], ['In Transit', -9, -3, null, null, null, true, null],
  ['In Transit', -15, -11, null, null, null, true, null], ['In Transit', -8, -4, null, null, null, false, null], ['In Transit', -5, -2, null, null, null, true, null],
  ['Delivered', -10, -8, -5, null, null, true, null], ['Delivered', -9, -7, -4, null, null, true, null], ['Delivered', -8, -6, -3, null, null, true, null], ['Delivered', -7, -5, -2, null, null, true, null],
  ['Waiting Content', -16, -13, -10, 3, null, true, null], ['Waiting Content', -18, -15, -12, 5, null, true, null], ['Waiting Content', -20, -16, -13, -2, null, true, null],
  ['Waiting Content', -14, -11, -8, 6, null, true, null], ['Waiting Content', -22, -18, -14, -4, null, true, null],
  ['Waiting Leader Approval', -19, -16, -12, 4, null, true, null], ['Waiting Leader Approval', -21, -17, -13, 2, null, true, null], ['Waiting Leader Approval', -17, -14, -10, 3, null, true, null],
  ['Ready to Air', -23, -19, -15, 1, null, true, null], ['Ready to Air', -24, -20, -16, -1, null, true, null],
  ['Posted', -30, -26, -22, -12, -11, true, 34], ['Posted', -28, -24, -20, -9, -8, true, 21], ['Posted', -27, -23, -19, -7, -6, true, 58], ['Posted', -26, -22, -18, -5, -4, true, 12], ['Posted', -25, -21, -17, -3, -2, true, null],
  ['Completed', -60, -56, -52, -42, -41, true, 96], ['Completed', -55, -51, -47, -36, -35, true, 143], ['Completed', -52, -48, -44, -33, -32, true, 77]
];

const bookings: BookingRecord[] = ROWS.map(([status, cast, ship, recv, plan, air, track, orders], i) => {
  const c = CREATORS[i % CREATORS.length];
  const p = PRODUCTS[i % PRODUCTS.length];
  const camp = CAMPAIGNS[status === 'Completed' ? 2 : i % 2];
  const posted = status === 'Posted' || status === 'Completed';
  return {
    bookingRecordId: `DEMO-${String(i + 1).padStart(3, '0')}`, companyId: TENANT_ID, campaignId: camp.id, campaignName: camp.name,
    productId: p.id, colorKey: ['rose', 'violet', 'sky', 'emerald'][i % 4], ownerPic: ['Huyền', 'Minh', 'Trang'][i % 3],
    creatorId: c[1], creatorName: c[0], avatar_url: null, avatar_source: 'placeholder', avatar_updated_at: null,
    creatorUrl: `https://www.tiktok.com/${c[1]}`, creatorInfoRaw: `${c[0]} · ${c[1]}`, gmv: c[2], quote: `${(2 + (i % 6)) * 500_000}`,
    castingDate: dmy(cast), bookingQuantity: 1, productName: p.name, productVariant: ['Đen', 'Xám', 'Be', 'Xanh navy'][i % 4], shippingQuantity: 1, item: '',
    creatorGroup: ['KOC', 'Micro KOL', 'KOL'][i % 3], firstContactDate: dmy(cast - 2), trackingCode: track ? `VN${8_800_000_000 + i * 137}` : '',
    shippingDate: ship == null ? '' : dmy(ship), receivedDate: recv == null ? '' : dmy(recv), plannedPostDate: plan == null ? '' : dmy(plan),
    videoDemoUrl: status === 'Waiting Leader Approval' || status === 'Ready to Air' || posted ? 'https://www.tiktok.com/demo-video' : '', leaderConfirmation: '',
    publishedContentUrl: posted ? `https://www.tiktok.com/${c[1]}/video/${7_000_000_000_000 + i}` : '', actualPostDate: air == null ? '' : dmy(air), adsCode: posted ? `ADS${1000 + i}` : '',
    ordersAfter15Days: orders, leaderApproval: ['Ready to Air', 'Posted', 'Completed'].includes(status) ? 'Đã duyệt' : '', leaderNote: '',
    createdAt: stamp(cast), updatedAt: stamp(Math.min(0, cast + 3)), lastSyncedAt: stamp(0), lastUpdatedBy: 'Dữ liệu minh hoạ', bookingStatus: status,
    shippingStatus: recv != null ? 'delivered' : ship != null ? 'shipped' : 'pending',
    contentStatus: posted ? 'posted' : status === 'Ready to Air' ? 'leader_approved' : status === 'Waiting Leader Approval' ? 'draft_submitted' : 'not_started',
    leaderStatus: ['Ready to Air', 'Posted', 'Completed'].includes(status) ? 'approved' : status === 'Waiting Leader Approval' ? 'pending' : 'pending', syncStatus: 'synced'
  } as BookingRecord;
});

const campaigns = CAMPAIGNS.map((c, i) => ({
  id: c.id, companyId: TENANT_ID, name: c.name, productCategory: ['Balo', 'Túi', 'Vali'][i], status: c.status, startDate: dmy(c.start), endDate: dmy(c.end),
  targetCreators: [30, 40, 25][i], acceptedCount: [14, 9, 25][i], qualifiedCount: [22, 15, 30][i], repliedCount: [18, 12, 28][i], bookingStatus: i === 2 ? 'Đã đủ booking' : 'Đang booking',
  contactedCount: [60, 45, 70][i], replyRate: [30, 27, 40][i], acceptedRate: [23, 20, 36][i], shippingUpdatedCount: [10, 6, 25][i], sampleSentCount: [12, 7, 25][i], postedCount: [8, 2, 25][i],
  completedCount: [3, 0, 25][i], gmvGenerated: [185_000_000, 40_000_000, 620_000_000][i], gmvDisplay: ['185 triệu', '40 triệu', '620 triệu'][i], hasSalesData: true,
  description: ['Đẩy doanh số đợt sale lớn cuối năm.', 'Chuẩn bị quà Tết, nhắm nhóm KOC gia đình và du lịch.', 'Mùa tựu trường, nhắm sinh viên và học sinh.'][i],
  productsAssigned: [PRODUCTS[0].id, PRODUCTS[1].id, PRODUCTS[0].id].slice(0, 1 + (i % 2))
}));

const rec = tenantRecords(db, TENANT_ID);
const by = owner?.userId ?? viewer.userId;
rec.put('products', products, 'id', by, true);
rec.put('campaigns', campaigns, 'id', by, true);
rec.put('bookings', bookings, 'bookingRecordId', by, true);

// Creator đang trong quy trình tiếp cận (chưa có booking) để bảng Kanban có đủ các cột.
const PIPE: [string, string, string, string, string][] = [
  ['Yến Nhi Beauty', 'yennhi.beauty', 'new', 'KOC', '45 triệu'], ['Đạt Review', 'dat.review', 'new', 'Micro KOL', '60 triệu'], ['Mi Mi Daily', 'mimi.daily', 'new', 'KOC', '30 triệu'],
  ['Hậu Du Ký', 'hau.duky', 'qualified', 'KOL', '210 triệu'], ['Lan Anh Style', 'lananh.style', 'qualified', 'Micro KOL', '95 triệu'], ['Sơn Đồ Công Nghệ', 'son.docongnghe', 'qualified', 'KOC', '70 triệu'],
  ['Ánh Mom & Baby', 'anh.mombaby', 'ready_to_contact', 'KOC', '55 triệu'], ['Bình Phượt', 'binh.phuot', 'ready_to_contact', 'Micro KOL', '120 triệu'],
  ['Cúc Tidy Home', 'cuc.tidyhome', 'contacted', 'KOC', '80 triệu'], ['Duy Unbox Plus', 'duy.unboxplus', 'contacted', 'Micro KOL', '140 triệu'], ['Giang Closet', 'giang.closet', 'contacted', 'KOL', '260 triệu'],
  ['Hân Cute Review', 'han.cutereview', 'replied', 'KOC', '65 triệu'], ['Khải Travel Tips', 'khai.traveltips', 'replied', 'Micro KOL', '110 triệu'],
  ['Lộc Săn Deal', 'loc.sandeal', 'interested', 'KOC', '90 triệu'], ['My Ngọc Office', 'myngoc.office', 'interested', 'Micro KOL', '75 triệu'],
  ['Nhi Bag Lover', 'nhi.baglover', 'posted', 'KOL', '330 triệu'], ['Phát Daily Gear', 'phat.dailygear', 'posted', 'Micro KOL', '125 triệu'],
  ['Quỳnh Vali Xinh', 'quynh.valixinh', 'completed', 'KOL', '480 triệu'], ['Rin Student Life', 'rin.studentlife', 'completed', 'KOC', '100 triệu']
];
const prospects = PIPE.map(([name, handle, status, group, gmv], i) => ({
  id: `demo-pipe-${i + 1}`, username: handle, fullName: name, avatar: '', avatar_url: null, avatar_source: 'placeholder', avatar_updated_at: null,
  bio: '', niche: '', category: group, location: '', tags: [], platforms: ['TikTok'],
  metrics: { followers: 0, followersDisplay: '—', gmv30D: 0, gmv30DDisplay: gmv, engagementRate: 0, avgViews: 0, avgViewsDisplay: '—', postsCount: 0 },
  contact: { tiktok: `https://www.tiktok.com/@${handle}`, hasFullContact: false },
  status, companyId: TENANT_ID, campaignId: CAMPAIGNS[i % 2].id, campaignName: CAMPAIGNS[i % 2].name, priority: ['High', 'Medium', 'Low'][i % 3],
  aiAnalysis: { productFitScore: 0, brandFitScore: 0, overallScore: 0, riskLevel: 'Trung bình', summary: '', strengths: [], cautions: [], suggestedAngles: '', collaborationProposal: '', bestOutreachTime: '' },
  recentVideos: [], notes: '', sourceType: 'sheets', importType: 'creator_discovery'
}));
rec.put('creators', prospects, 'id', by, true);

// ---------- liên kết / QR xem thử (quét là vào, chỉ xem) ----------
const qrTokenFile = path.join(path.dirname(dbPath), 'demo-qr-token.txt');
let qrToken = process.env.DEMO_QR_TOKEN?.trim() ?? '';
if (!qrToken) {
  try {
    qrToken = fs.readFileSync(qrTokenFile, 'utf8').trim();
  } catch {
    /* chưa có */
  }
}
if (qrToken.length < 20) qrToken = crypto.randomBytes(24).toString('base64url');
fs.writeFileSync(qrTokenFile, qrToken + '\n', { mode: 0o600 });
const qrHash = crypto.createHash('sha256').update(qrToken).digest('hex');
if (process.argv.includes('--revoke-qr')) {
  db.prepare('UPDATE demo_links SET revoked_at = ? WHERE revoked_at IS NULL').run(new Date().toISOString());
  console.log('Đã thu hồi mọi liên kết/QR xem thử.');
} else {
  db.prepare('INSERT INTO demo_links (token_hash, user_id, created_at) VALUES (?, ?, ?) ON CONFLICT(token_hash) DO UPDATE SET user_id = excluded.user_id, revoked_at = NULL').run(qrHash, viewer.userId, new Date().toISOString());
  const baseUrl = (process.env.DEMO_BASE_URL?.trim() || 'https://creator-flow.ipn.asia').replace(/\/+$/, '');
  const link = `${baseUrl}/api/fw/demo/enter?t=${qrToken}`;
  const { default: QRCode } = await import('qrcode');
  const out = process.env.DEMO_QR_OUT || path.join(path.dirname(dbPath), 'demo-qr.png');
  await QRCode.toFile(out, link, { width: 900, margin: 3, errorCorrectionLevel: 'M', color: { dark: '#9f1239', light: '#ffffff' } });
  fs.writeFileSync(path.join(path.dirname(dbPath), 'demo-qr-link.txt'), link + '\n', { mode: 0o600 });
  console.log(`QR xem thử: ${out}`);
}

// ---------- campaign của Booking AI (chỉ tạo khi chưa có) ----------
const rt = createFrameworkRuntime(db, { FRAMEWORK_MASTER_KEY: 'a'.repeat(64) } as NodeJS.ProcessEnv);
const svc = campaignService(rt.app, ownerCtx);
let created = 0;
if (svc.listCampaigns().length === 0) {
  const month = (offset: number) => {
    const d = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    return { start: d.toISOString().slice(0, 10), end: new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10) };
  };
  const mk = (name: string, p: (typeof PRODUCTS)[number], target: number, offset: number) =>
    svc.createCampaign({ name: `${name} · ${p.name}`, campaignType: 'general', period: month(offset), goal: 'Tăng độ phủ và đơn hàng qua KOC TikTok.', targetConfirmed: target, product: { id: p.id, name: p.name, category: p.category, price: p.price } });
  const a = mk('Tết Nguyên Đán', PRODUCTS[1], 20, 1);
  mk('Valentine', PRODUCTS[3], 15, 2);
  mk('Back to school', PRODUCTS[0], 25, 8);
  try {
    svc.approveSuggestion(a.id);
  } catch {
    /* giữ ở trạng thái gợi ý nếu không duyệt được */
  }
  created = 3;
}

console.log(`Đã tạo/làm mới công ty "${TENANT_NAME}": ${products.length} sản phẩm, ${campaigns.length} chiến dịch, ${bookings.length} booking, ${created} chiến dịch Booking AI.`);
fs.writeFileSync(
  credFile,
  `Tài khoản xem thử Creator Flow (chỉ xem, dữ liệu minh hoạ)\nTên tài khoản: ${VIEWER_USERNAME}  (hoặc email: ${VIEWER_EMAIL})\nMật khẩu: ${password}\nĐăng nhập: gõ tên tài khoản hoặc email, kèm mật khẩu, ở trang đăng nhập.\n${owner ? `Chủ công ty Demo (xem và sửa): ${OWNER_EMAIL}\n` : `Chưa gán chủ cho Demo: ${OWNER_EMAIL} chưa có tài khoản. Đăng nhập Google một lần rồi chạy lại script.\n`}`,
  { mode: 0o600 }
);
console.log(`Thông tin đăng nhập đã lưu ở ${credFile} (mode 600).`);
