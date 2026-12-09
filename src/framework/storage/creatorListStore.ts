import type { Creator } from '../core/schema';
import { nowIso, tx, type Db } from './db';

/**
 * Danh sách KOC riêng của MỘT công ty (nhập từ file/bảng tính). Là nguồn research không cần API key.
 * Không đoán số liệu: ô trống → null.
 */

export const INTERNAL_LIST_SOURCE = 'internal-list';

export interface CreatorRow {
  name?: unknown;
  handle?: unknown;
  platform?: unknown;
  profileUrl?: unknown;
  category?: unknown;
  followers?: unknown;
  gmv?: unknown;
  gmvWindowDays?: unknown;
  engagementRate?: unknown;
  conversionRate?: unknown;
  avgViews?: unknown;
  ageRange?: unknown;
  phone?: unknown;
  email?: unknown;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** "12,5k", "1.2tr", "150000", "2 tỷ" → số; không đọc được → null. */
export const parseAmount = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const t = str(v).toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  const m = t.match(/^(\d+(?:[.,]\d+)*)(k|n|nghìn|ngàn|tr|triệu|m|tỷ|ty|b)?$/);
  if (!m) return null;
  let raw = m[1];
  // "1.200.000" / "1,200,000" là phân cách nghìn; "1.5" / "1,5" là thập phân.
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) raw = raw.replace(/[.,]/g, '');
  else raw = raw.replace(',', '.');
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  const mult: Record<string, number> = { k: 1e3, n: 1e3, nghìn: 1e3, ngàn: 1e3, tr: 1e6, triệu: 1e6, m: 1e6, tỷ: 1e9, ty: 1e9, b: 1e9 };
  return Math.round(n * (m[2] ? mult[m[2]] : 1));
};

/** "3.5%" hoặc "3,5" → 0.035; "0.035" → 0.035; vô lý → null. */
export const parseRate = (v: unknown): number | null => {
  const t = str(v).replace('%', '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  const r = n > 1 || str(v).includes('%') ? n / 100 : n;
  return r <= 1 ? r : null;
};

const normalizePhone = (v: string) => {
  const d = v.replace(/[^\d+]/g, '');
  if (!d) return '';
  return d.startsWith('+84') ? `0${d.slice(3)}` : d.startsWith('84') && d.length >= 11 ? `0${d.slice(2)}` : d;
};

const slug = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Một dòng bảng tính → Creator chuẩn; trả lỗi nếu thiếu tên hoặc không có cách nhận diện. */
export const rowToCreator = (row: CreatorRow, fetchedAt: string): { ok: true; creator: Creator } | { ok: false; error: string } => {
  const name = str(row.name);
  const handle = str(row.handle).replace(/^@/, '') || null;
  const profileUrl = str(row.profileUrl) || (handle ? `https://www.tiktok.com/@${handle}` : null);
  if (!name && !handle) return { ok: false, error: 'thiếu tên hoặc handle' };
  const phone = normalizePhone(str(row.phone));
  const email = str(row.email).toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: `email không hợp lệ` };
  const externalId = handle ? handle.toLowerCase() : `${slug(name)}${phone ? `-${phone.slice(-4)}` : ''}`;
  if (!externalId) return { ok: false, error: 'không tạo được mã nhận diện' };
  const contacts: Creator['contacts'] = [];
  if (phone) contacts.push({ channel: 'zalo', address: phone, source: INTERNAL_LIST_SOURCE });
  if (email) contacts.push({ channel: 'gmail', address: email, source: INTERNAL_LIST_SOURCE });
  if (profileUrl && /tiktok\.com/i.test(profileUrl)) contacts.push({ channel: 'tiktok', address: profileUrl, source: INTERNAL_LIST_SOURCE });
  const categories = str(row.category).split(/[,;|/]/).map((x) => x.trim()).filter(Boolean);
  const gmv = parseAmount(row.gmv);
  return {
    ok: true,
    creator: {
      source: INTERNAL_LIST_SOURCE,
      externalId,
      displayName: name || `@${handle}`,
      handle,
      platform: str(row.platform).toLowerCase() || 'tiktok',
      profileUrl,
      categories,
      metrics: {
        followers: parseAmount(row.followers),
        gmv,
        gmvWindowDays: gmv == null ? null : parseAmount(row.gmvWindowDays) ?? 30,
        engagementRate: parseRate(row.engagementRate),
        conversionRate: parseRate(row.conversionRate),
        avgViews: parseAmount(row.avgViews),
        videoCount: null,
        ageRange: str(row.ageRange) || null
      },
      contacts,
      fetchedAt
    }
  };
};

/** Repository theo tenant (tenantId khóa trong closure). */
export const creatorListRepo = (db: Db, tenantId: string) => {
  if (!tenantId) throw new Error('Thiếu tenantId.');
  return {
    import(rows: CreatorRow[]): { added: number; updated: number; errors: Array<{ row: number; error: string }> } {
      if (rows.length > 5000) throw new Error('Mỗi lần nhập tối đa 5000 dòng.');
      const at = nowIso();
      let added = 0;
      let updated = 0;
      const errors: Array<{ row: number; error: string }> = [];
      tx(db, () => {
        rows.forEach((row, i) => {
          const r = rowToCreator(row ?? {}, at);
          if (!r.ok) return errors.push({ row: i + 1, error: r.error });
          const exists = db.prepare('SELECT 1 FROM tenant_creators WHERE tenant_id = ? AND external_id = ?').get(tenantId, r.creator.externalId);
          db.prepare(
            `INSERT INTO tenant_creators (tenant_id, external_id, data, updated_at) VALUES (?, ?, ?, ?)
             ON CONFLICT (tenant_id, external_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
          ).run(tenantId, r.creator.externalId, JSON.stringify(r.creator), at);
          if (exists) updated++;
          else added++;
        });
      });
      return { added, updated, errors };
    },
    list(limit = 10_000): Creator[] {
      return (db.prepare('SELECT data FROM tenant_creators WHERE tenant_id = ? ORDER BY updated_at DESC, external_id LIMIT ?').all(tenantId, limit) as Array<{ data: string }>).map((r) => JSON.parse(r.data));
    },
    count(): number {
      return Number((db.prepare('SELECT COUNT(*) AS n FROM tenant_creators WHERE tenant_id = ?').get(tenantId) as { n: number }).n);
    },
    clear() {
      db.prepare('DELETE FROM tenant_creators WHERE tenant_id = ?').run(tenantId);
    }
  };
};
