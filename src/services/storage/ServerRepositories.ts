import type { Campaign, Creator, ImportSession } from '../../types';
import { getActiveTenantId, records, type RecordCollection } from '../workspace';
import type { ICreatorRepository } from './CreatorRepository';
import type { ICampaignRepository } from './CampaignRepository';
import type { IImportRepository } from './ImportRepository';

/**
 * Kho dữ liệu trên server, khóa theo công ty đang chọn (thay IndexedDB của trình duyệt).
 * Cache trong bộ nhớ theo (công ty, loại dữ liệu); đổi công ty là đọc lại từ server.
 * Chưa chọn công ty: đọc trả rỗng, ghi báo lỗi — không bao giờ ghi lẫn sang công ty khác.
 */
class Collection<T extends { id: string }> {
  private cache = new Map<string, Map<string, T>>();
  constructor(private readonly name: RecordCollection) {}

  private tenant() {
    return getActiveTenantId();
  }
  private async load(): Promise<Map<string, T>> {
    const t = this.tenant();
    if (!t) return new Map();
    const hit = this.cache.get(t);
    if (hit) return hit;
    const list = await records.list<T>(this.name, t);
    const m = new Map(list.map((x) => [x.id, x] as const));
    this.cache.set(t, m);
    return m;
  }
  private needTenant() {
    const t = this.tenant();
    if (!t) throw new Error('Chưa chọn công ty nên chưa lưu được dữ liệu.');
    return t;
  }
  invalidate() {
    this.cache.clear();
  }
  async all() {
    return [...(await this.load()).values()];
  }
  async get(id: string) {
    return (await this.load()).get(id);
  }
  async putMany(items: T[]) {
    const t = this.needTenant();
    if (!items.length) return;
    await records.put(this.name, items, { tenantId: t });
    const m = await this.load();
    for (const x of items) m.set(x.id, x);
  }
  async remove(id: string) {
    this.needTenant();
    await records.remove(this.name, id);
    (await this.load()).delete(id);
  }
  async replaceAll(items: T[]) {
    const t = this.needTenant();
    await records.put(this.name, items, { tenantId: t, replace: true });
    this.cache.set(t, new Map(items.map((x) => [x.id, x] as const)));
  }
}

const creators = new Collection<Creator>('creators');
const campaigns = new Collection<Campaign>('campaigns');
const imports = new Collection<ImportSession>('imports');

/** Gọi khi đổi công ty / đăng xuất. */
export const resetServerRepositories = () => {
  creators.invalidate();
  campaigns.invalidate();
  imports.invalidate();
};

export class ServerCreatorRepository implements ICreatorRepository {
  // Công ty mới bắt đầu trống: không nạp dữ liệu mẫu của công ty khác.
  async initIfEmpty(): Promise<void> {}
  async getAll(companyId?: string) {
    const all = await creators.all();
    return companyId ? all.filter((c) => !c.companyId || c.companyId === companyId) : all;
  }
  getById(id: string) {
    return creators.get(id);
  }
  async findByIdentifier(identifier: string) {
    const normalized = identifier.trim().toLowerCase().replace(/^@/, '');
    const direct = await creators.get(identifier);
    if (direct) return direct;
    return (await creators.all()).find((c) => {
      const u = c.username.toLowerCase().replace(/^@/, '');
      const extra = (c as unknown as { creatorId?: string }).creatorId;
      return u === normalized || c.id.toLowerCase() === normalized || (extra != null && String(extra).toLowerCase().replace(/^@/, '') === normalized);
    });
  }
  async save(creator: Creator) {
    await creators.putMany([creator]);
    return creator;
  }
  saveBatch(list: Creator[]) {
    return creators.putMany(list);
  }
  delete(id: string) {
    return creators.remove(id);
  }
  clearImportedTestData(defaults: Creator[]) {
    return creators.replaceAll(defaults);
  }
  resetToDefaults(defaults: Creator[]) {
    return creators.replaceAll(defaults);
  }
}

export class ServerCampaignRepository implements ICampaignRepository {
  async initIfEmpty(): Promise<void> {}
  async getAll(companyId?: string) {
    const all = await campaigns.all();
    return companyId ? all.filter((c) => !c.companyId || c.companyId === companyId) : all;
  }
  getById(id: string) {
    return campaigns.get(id);
  }
  async save(c: Campaign) {
    await campaigns.putMany([c]);
    return c;
  }
  saveBatch(list: Campaign[]) {
    return campaigns.putMany(list);
  }
  delete(id: string) {
    return campaigns.remove(id);
  }
  resetToDefaults(defaults: Campaign[]) {
    return campaigns.replaceAll(defaults);
  }
}

export class ServerImportRepository implements IImportRepository {
  async initIfEmpty(): Promise<void> {}
  async getHistory() {
    return (await imports.all()).sort((a, b) => String(b.importedAt ?? '').localeCompare(String(a.importedAt ?? '')));
  }
  getById(id: string) {
    return imports.get(id);
  }
  async save(s: ImportSession) {
    await imports.putMany([s]);
    return s;
  }
  delete(id: string) {
    return imports.remove(id);
  }
  clearAll() {
    return imports.replaceAll([]);
  }
}
