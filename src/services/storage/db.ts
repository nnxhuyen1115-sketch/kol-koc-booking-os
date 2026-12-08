import Dexie, { Table } from 'dexie';
import { Creator, Campaign, Product, ImportSession } from '../../types';

export class BookingDatabase extends Dexie {
  creators!: Table<Creator, string>;
  campaigns!: Table<Campaign, string>;
  products!: Table<Product, string>;
  importSessions!: Table<ImportSession, string>;

  constructor() {
    super('KolBookingOS_DB');
    this.version(1).stores({
      creators: 'id, username, companyId, status, priority, [companyId+status]',
      campaigns: 'id, companyId, status',
      products: 'id, companyId',
      importSessions: 'id, sourceType, importedAt, status'
    });
  }
}

export const db = new BookingDatabase();
