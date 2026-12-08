import { Campaign } from '../../types';
import { db } from './db';
import { ServerCampaignRepository } from './ServerRepositories';

export interface ICampaignRepository {
  initIfEmpty(defaultCampaigns: Campaign[]): Promise<void>;
  getAll(companyId?: string): Promise<Campaign[]>;
  getById(id: string): Promise<Campaign | undefined>;
  save(campaign: Campaign): Promise<Campaign>;
  saveBatch(campaigns: Campaign[]): Promise<void>;
  delete(id: string): Promise<void>;
  resetToDefaults(defaultCampaigns: Campaign[]): Promise<void>;
}

export class IndexedDBCampaignRepository implements ICampaignRepository {
  async initIfEmpty(defaultCampaigns: Campaign[]): Promise<void> {
    const count = await db.campaigns.count();
    if (count === 0 && defaultCampaigns.length > 0) {
      await db.campaigns.bulkPut(defaultCampaigns);
    }
  }

  async getAll(companyId?: string): Promise<Campaign[]> {
    if (companyId) {
      return await db.campaigns.where('companyId').equals(companyId).toArray();
    }
    return await db.campaigns.toArray();
  }

  async getById(id: string): Promise<Campaign | undefined> {
    return await db.campaigns.get(id);
  }

  async save(campaign: Campaign): Promise<Campaign> {
    await db.campaigns.put(campaign);
    return campaign;
  }

  async saveBatch(campaigns: Campaign[]): Promise<void> {
    await db.campaigns.bulkPut(campaigns);
  }

  async delete(id: string): Promise<void> {
    await db.campaigns.delete(id);
  }

  async resetToDefaults(defaultCampaigns: Campaign[]): Promise<void> {
    await db.campaigns.clear();
    await db.campaigns.bulkPut(defaultCampaigns);
  }
}

export const campaignRepository: ICampaignRepository = new ServerCampaignRepository();
export const legacyCampaignRepository: ICampaignRepository = new IndexedDBCampaignRepository();
