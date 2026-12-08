import type { KolContact, KolMetrics, ResearchFilters } from '../types';

export interface KalodataCreator {
  kolId: string;
  handle: string;
  displayName: string;
  metrics: KolMetrics;
  contact: KolContact;
}

/** Interface chung; server dùng bản API, test dùng bản mock. */
export interface KalodataAdapter {
  searchCreators(filters: ResearchFilters): Promise<KalodataCreator[]>;
}

export class AdapterError extends Error {
  constructor(public source: string, message: string, public retryable = true) {
    super(message);
    this.name = 'AdapterError';
  }
}

/** Mock: lọc trên dữ liệu có sẵn, ghi lại các lần gọi để test kiểm tra. */
export const createMockKalodataAdapter = (dataset: KalodataCreator[], opts: { failTimes?: number } = {}) => {
  let failsLeft = opts.failTimes ?? 0;
  const calls: ResearchFilters[] = [];
  const adapter: KalodataAdapter & { calls: ResearchFilters[] } = {
    calls,
    async searchCreators(filters) {
      calls.push(filters);
      if (failsLeft > 0) {
        failsLeft--;
        throw new AdapterError('kalodata', 'Kalodata tạm thời không phản hồi (mock).');
      }
      const cat = filters.category?.toLowerCase();
      return dataset
        .filter((c) => !cat || (c.metrics.category ?? '').toLowerCase().includes(cat))
        .slice(0, filters.limit * 3);
    }
  };
  return adapter;
};

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<any>;
}>;

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(/[^\d.]/g, '')) : Number(v);
  return v == null || v === '' || !Number.isFinite(n) ? null : n;
};

const toDateRange = (days: number | null) => (days && days <= 7 ? 'last7Day' : days && days > 30 ? 'last90Day' : 'last30Day');

/** Bản gọi Kalodata Open API (endpoint rank). Chỉ chạy ở server; apiKey không bao giờ gửi về trình duyệt. */
export const createKalodataApiAdapter = (apiKey: string, fetchImpl: FetchLike, opts: { pageSize?: number; maxPages?: number } = {}): KalodataAdapter => ({
  async searchCreators(filters) {
    if (!apiKey) throw new AdapterError('kalodata', 'Chưa cấu hình KALODATA_API_KEY trên server.', false);
    const pageSize = opts.pageSize ?? 50;
    const maxPages = opts.maxPages ?? 6;
    const out: KalodataCreator[] = [];
    for (let page = 1; page <= maxPages && out.length < filters.limit * 3; page++) {
      const res = await fetchImpl('https://www.kalodata.com/openapi/v1/tiktok/creator/rank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'secret-key': apiKey },
        body: JSON.stringify({
          region: 'VN', language: 'vi-VN', currency: 'VND',
          date_range: toDateRange(filters.gmvWindowDays),
          keyword: filters.category ?? '',
          sort_field: { field: 'revenue', order: 'desc' },
          page_size: pageSize, page_number: page
        })
      });
      const payload = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) throw new AdapterError('kalodata', 'API key Kalodata không hợp lệ hoặc hết quyền.', false);
      if (!res.ok || (payload?.code && Number(payload.code) !== 0)) {
        throw new AdapterError('kalodata', payload?.message || `Kalodata trả lỗi HTTP ${res.status}.`);
      }
      const list: any[] = payload?.data?.list ?? payload?.data?.items ?? payload?.data?.rank_list ?? (Array.isArray(payload?.data) ? payload.data : []);
      if (!list.length) break;
      for (const raw of list) {
        const c = raw.creator ?? raw;
        const handle = String(c.creator_handle ?? '').replace(/^@/, '');
        if (!handle) continue;
        out.push({
          kolId: String(c.creator_id ?? handle),
          handle,
          displayName: String(c.creator_nickname ?? c.nickname ?? handle),
          metrics: {
            gmv: num(raw.revenue ?? raw.gmv ?? c.revenue),
            followers: num(c.creator_followers ?? raw.creator_followers ?? c.followers),
            conversionRate: num(raw.conversion_rate ?? c.conversion_rate),
            engagementRate: num(raw.engagement_rate ?? c.engagement_rate),
            age: num(c.age),
            category: c.category ?? raw.category ?? filters.category ?? null
          },
          // Kalodata không trả thông tin liên hệ riêng tư; Zalo/email lấy từ dữ liệu booking nội bộ nếu có.
          contact: { tiktokUrl: `https://www.tiktok.com/@${handle}`, zalo: null, email: null }
        });
      }
    }
    return out;
  }
});
