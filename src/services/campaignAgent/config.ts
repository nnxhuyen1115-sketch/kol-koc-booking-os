import type { Channel } from './types';

export interface ChannelRateLimit {
  perHour: number;
  perDay: number;
  /** Delay ngẫu nhiên giữa 2 tin (giây). */
  minDelaySec: number;
  maxDelaySec: number;
  batchSize: number;
}

export interface CampaignAgentConfig {
  dropRateMin: number;
  dropRateMax: number;
  maxResearchRounds: number;
  /** Số lần follow-up tối đa (M) trước khi đánh dấu no_response. */
  maxFollowUps: number;
  /** Số ngày chờ giữa các lần liên hệ (N). */
  followUpIntervalDays: number;
  /** Chạy thử: chỉ gửi cho N người đầu trước khi chạy cả danh sách. */
  trialSize: number;
  /** Số campaign đã xong tối thiểu trước khi tin drop rate thực tế hơn config. */
  minSampleForLearnedDropRate: number;
  /** Tự đàm phán khi báo giá vượt ngân sách. Mặc định tắt (ngoài phạm vi). */
  allowNegotiation: boolean;
  channelPriority: Channel[];
  rateLimits: Record<Channel, ChannelRateLimit>;
}

export const DEFAULT_CAMPAIGN_AGENT_CONFIG: CampaignAgentConfig = {
  dropRateMin: 0.7,
  dropRateMax: 0.8,
  maxResearchRounds: 3,
  maxFollowUps: 2,
  followUpIntervalDays: 2,
  trialSize: 15,
  minSampleForLearnedDropRate: 30,
  allowNegotiation: false,
  channelPriority: ['zalo', 'gmail', 'tiktok'],
  rateLimits: {
    zalo: { perHour: 10, perDay: 40, minDelaySec: 60, maxDelaySec: 180, batchSize: 5 },
    tiktok: { perHour: 8, perDay: 30, minDelaySec: 90, maxDelaySec: 240, batchSize: 5 },
    gmail: { perHour: 30, perDay: 150, minDelaySec: 20, maxDelaySec: 60, batchSize: 10 }
  }
};

const isRate = (n: unknown) => typeof n === 'number' && n >= 0 && n < 1;

/** Gộp override vào mặc định và kiểm tra hợp lệ; lỗi thì ném ra với thông báo tiếng Việt. */
export const resolveConfig = (override: Partial<CampaignAgentConfig> = {}): CampaignAgentConfig => {
  const cfg: CampaignAgentConfig = {
    ...DEFAULT_CAMPAIGN_AGENT_CONFIG,
    ...override,
    rateLimits: { ...DEFAULT_CAMPAIGN_AGENT_CONFIG.rateLimits, ...(override.rateLimits ?? {}) }
  };
  if (!isRate(cfg.dropRateMin) || !isRate(cfg.dropRateMax)) throw new Error('drop rate phải nằm trong [0, 1).');
  if (cfg.dropRateMin > cfg.dropRateMax) throw new Error('dropRateMin không được lớn hơn dropRateMax.');
  if (cfg.maxResearchRounds < 1) throw new Error('maxResearchRounds phải ≥ 1.');
  if (cfg.trialSize < 1) throw new Error('trialSize phải ≥ 1.');
  for (const [ch, r] of Object.entries(cfg.rateLimits)) {
    if (r.perHour < 1 || r.perDay < r.perHour || r.minDelaySec > r.maxDelaySec || r.batchSize < 1) {
      throw new Error(`Rate limit kênh ${ch} không hợp lệ.`);
    }
  }
  return cfg;
};
