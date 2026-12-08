import { ImportSession } from '../../types';
import { db } from './db';
import { ServerImportRepository } from './ServerRepositories';

export interface IImportRepository {
  initIfEmpty(defaultSessions: ImportSession[]): Promise<void>;
  getHistory(): Promise<ImportSession[]>;
  getById(id: string): Promise<ImportSession | undefined>;
  save(session: ImportSession): Promise<ImportSession>;
  delete(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

export class IndexedDBImportRepository implements IImportRepository {
  async initIfEmpty(defaultSessions: ImportSession[]): Promise<void> {
    const count = await db.importSessions.count();
    if (count === 0 && defaultSessions.length > 0) {
      await db.importSessions.bulkPut(defaultSessions);
    }
  }

  async getHistory(): Promise<ImportSession[]> {
    const sessions = await db.importSessions.toArray();
    // Sort newest first
    return sessions.sort((a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime());
  }

  async getById(id: string): Promise<ImportSession | undefined> {
    return await db.importSessions.get(id);
  }

  async save(session: ImportSession): Promise<ImportSession> {
    await db.importSessions.put(session);
    return session;
  }

  async delete(id: string): Promise<void> {
    await db.importSessions.delete(id);
  }

  async clearAll(): Promise<void> {
    await db.importSessions.clear();
  }
}

export const importRepository: IImportRepository = new ServerImportRepository();
export const legacyImportRepository: IImportRepository = new IndexedDBImportRepository();
