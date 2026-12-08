import { Creator } from '../../types';
import { db } from './db';
import { ServerCreatorRepository } from './ServerRepositories';

export interface ICreatorRepository {
  initIfEmpty(defaultData: Creator[]): Promise<void>;
  getAll(companyId?: string): Promise<Creator[]>;
  getById(id: string): Promise<Creator | undefined>;
  findByIdentifier(identifier: string): Promise<Creator | undefined>;
  save(creator: Creator): Promise<Creator>;
  saveBatch(creators: Creator[]): Promise<void>;
  delete(id: string): Promise<void>;
  clearImportedTestData(defaultCreators: Creator[]): Promise<void>;
  resetToDefaults(defaultCreators: Creator[]): Promise<void>;
}

export class IndexedDBCreatorRepository implements ICreatorRepository {
  async initIfEmpty(defaultData: Creator[]): Promise<void> {
    const count = await db.creators.count();
    if (count === 0 && defaultData.length > 0) {
      await db.creators.bulkPut(defaultData);
    }
  }

  async getAll(companyId?: string): Promise<Creator[]> {
    if (companyId) {
      return await db.creators.where('companyId').equals(companyId).toArray();
    }
    return await db.creators.toArray();
  }

  async getById(id: string): Promise<Creator | undefined> {
    return await db.creators.get(id);
  }

  async findByIdentifier(identifier: string): Promise<Creator | undefined> {
    const normalized = identifier.trim().toLowerCase().replace(/^@/, '');
    // Check direct id first
    let creator = await db.creators.get(identifier);
    if (creator) return creator;

    // Check username or collaboration link or custom ID
    const all = await db.creators.toArray();
    return all.find((c) => {
      const u = c.username.toLowerCase().replace(/^@/, '');
      const idMatch = c.id.toLowerCase() === normalized;
      const collIdMatch = (c as any).creatorId && String((c as any).creatorId).toLowerCase().replace(/^@/, '') === normalized;
      return u === normalized || idMatch || collIdMatch;
    });
  }

  async save(creator: Creator): Promise<Creator> {
    await db.creators.put(creator);
    return creator;
  }

  async saveBatch(creators: Creator[]): Promise<void> {
    await db.creators.bulkPut(creators);
  }

  async delete(id: string): Promise<void> {
    await db.creators.delete(id);
  }

  async clearImportedTestData(defaultCreators: Creator[]): Promise<void> {
    // Delete all creators that were imported or reset completely to default
    await db.creators.clear();
    await db.creators.bulkPut(defaultCreators);
  }

  async resetToDefaults(defaultCreators: Creator[]): Promise<void> {
    await db.creators.clear();
    await db.creators.bulkPut(defaultCreators);
  }
}

// Dữ liệu creator lưu trên server theo công ty (xem ServerRepositories); IndexedDB chỉ còn để đọc dữ liệu cũ khi chuyển.
export const creatorRepository: ICreatorRepository = new ServerCreatorRepository();
export const legacyCreatorRepository: ICreatorRepository = new IndexedDBCreatorRepository();
