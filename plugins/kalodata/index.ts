import {
  PluginConfigError,
  PluginError,
  TransientPluginError,
  type PluginContext,
  type ResearchProvider,
  type ResearchQuery
} from '../../src/framework/core/plugins/types';
import type { Creator } from '../../src/framework/core/schema';

/**
 * Plugin research Kalodata (Open API, endpoint xếp hạng creator TikTok Shop VN).
 * - API key là secret của TỪNG tenant ("kalodata.apiKey"), gửi qua header secret-key, không bao giờ ghi log.
 * - Tên trường trong phản hồi chưa được đối chiếu với tài liệu chính thức: đọc phòng thủ nhiều tên,
 *   thiếu thì để null (không đoán số liệu).
 * - Kalodata không có Zalo/email: contact chỉ có URL hồ sơ TikTok.
 */

export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface KalodataOptions {
  fetch?: FetchLike;
  /** Khóa dùng chung của server (chỉ khi bật rõ ràng); tenant có khóa riêng thì luôn dùng khóa riêng. */
  sharedApiKey?: string;
  baseUrl?: string;
  pageSize?: number;
  maxPages?: number;
  now?: () => Date;
}

const num = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = typeof v === 'string' ? Number(v.replace(/[^\d.-]/g, '')) : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Kalodata có thể trả % (3.5) hoặc tỷ lệ (0.035); chuẩn hóa về 0–1, giá trị vô lý → null. */
const ratio = (v: unknown): number | null => {
  const n = num(v);
  if (n == null || n < 0) return null;
  if (n <= 1) return n;
  return n <= 100 ? n / 100 : null;
};

export const dateRangeFor = (days: number | null): { range: string; days: number } =>
  days && days <= 7 ? { range: 'last7Day', days: 7 } : days && days > 30 ? { range: 'last90Day', days: 90 } : { range: 'last30Day', days: 30 };

type Raw = Record<string, unknown>;

/** Một dòng kết quả Kalodata → Creator chuẩn. Không có handle thì bỏ (không tạo creator rỗng). */
export const normalizeKalodataRow = (row: Raw, windowDays: number, fetchedAt: string, fallbackCategory: string | null): Creator | null => {
  const c = (row.creator && typeof row.creator === 'object' ? row.creator : row) as Raw;
  const handle = String(c.creator_handle ?? c.handle ?? c.unique_id ?? '').replace(/^@/, '').trim();
  if (!handle) return null;
  const category = (c.category ?? row.category ?? fallbackCategory) as string | null;
  const profileUrl = `https://www.tiktok.com/@${encodeURIComponent(handle)}`;
  return {
    source: 'kalodata',
    externalId: String(c.creator_id ?? c.id ?? handle),
    displayName: String(c.creator_nickname ?? c.nickname ?? handle),
    handle,
    platform: 'tiktok',
    profileUrl,
    categories: category ? [String(category)] : [],
    metrics: {
      followers: num(c.creator_followers ?? row.creator_followers ?? c.followers),
      gmv: num(row.revenue ?? row.gmv ?? c.revenue),
      gmvWindowDays: windowDays,
      engagementRate: ratio(row.engagement_rate ?? c.engagement_rate),
      conversionRate: ratio(row.conversion_rate ?? row.cvr ?? c.conversion_rate ?? c.cvr),
      avgViews: num(row.avg_views ?? c.avg_views ?? row.video_avg_views),
      videoCount: num(row.video_count ?? c.video_count),
      ageRange: null
    },
    contacts: [{ channel: 'tiktok', address: profileUrl, source: 'kalodata' }],
    fetchedAt
  };
};

const listOf = (payload: unknown): Raw[] => {
  const p = payload as { data?: unknown } | null;
  const d = p?.data as Record<string, unknown> | unknown[] | undefined;
  if (Array.isArray(d)) return d as Raw[];
  const list = (d as Record<string, unknown> | undefined)?.list ?? (d as Record<string, unknown> | undefined)?.items ?? (d as Record<string, unknown> | undefined)?.rank_list;
  return Array.isArray(list) ? (list as Raw[]) : [];
};

export const createKalodataProvider = (opts: KalodataOptions = {}): ResearchProvider => {
  const doFetch = opts.fetch ?? (fetch as unknown as FetchLike);
  const baseUrl = opts.baseUrl ?? 'https://www.kalodata.com';
  const pageSize = opts.pageSize ?? 50;
  const maxPages = opts.maxPages ?? 6;
  return {
    id: 'kalodata',
    kind: 'research',
    displayName: 'Kalodata',
    secrets: [{ key: 'apiKey', label: 'Kalodata Open API key (secret-key)', required: !opts.sharedApiKey }],

    async search(ctx: PluginContext, query: ResearchQuery) {
      const apiKey = ctx.secrets.get('apiKey') ?? opts.sharedApiKey;
      if (!apiKey) throw new PluginConfigError('Tenant chưa nhập Kalodata API key.', 'kalodata');
      const { range, days } = dateRangeFor(query.gmvWindowDays);
      const exclude = new Set(query.excludeExternalIds);
      const seen = new Set<string>();
      const fetchedAt = (opts.now ?? ctx.now)().toISOString();
      const creators: Creator[] = [];
      const keyword = query.category ?? query.keywords[0] ?? '';

      for (let page = 1; page <= maxPages && creators.length < query.limit; page++) {
        let res: Awaited<ReturnType<FetchLike>>;
        try {
          res = await doFetch(`${baseUrl}/openapi/v1/tiktok/creator/rank`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'secret-key': apiKey },
            body: JSON.stringify({
              region: 'VN',
              language: 'vi-VN',
              currency: 'VND',
              date_range: range,
              keyword,
              sort_field: { field: 'revenue', order: 'desc' },
              page_size: pageSize,
              page_number: page
            }),
            signal: ctx.signal
          });
        } catch {
          throw new TransientPluginError('Không kết nối được Kalodata.', 'kalodata');
        }
        const payload = (await res.json().catch(() => null)) as { code?: unknown; message?: unknown } | null;
        if (res.status === 401 || res.status === 403) throw new PluginConfigError('Kalodata API key không hợp lệ hoặc hết quyền.', 'kalodata');
        if (res.status === 429 || res.status >= 500) throw new TransientPluginError(`Kalodata tạm thời lỗi (HTTP ${res.status}).`, 'kalodata');
        if (!res.ok || (payload?.code != null && Number(payload.code) !== 0)) {
          const msg = typeof payload?.message === 'string' ? payload.message.slice(0, 200) : `HTTP ${res.status}`;
          throw new PluginError(`Kalodata từ chối yêu cầu: ${msg}`, 'kalodata');
        }
        const rows = listOf(payload);
        ctx.log.info('Kalodata trả trang kết quả', { page, rows: rows.length });
        if (!rows.length) break;
        for (const row of rows) {
          const c = normalizeKalodataRow(row, days, fetchedAt, query.category);
          if (!c || exclude.has(c.externalId) || seen.has(c.externalId)) continue;
          if (query.followersMin != null && (c.metrics.followers ?? 0) < query.followersMin) continue;
          if (query.gmvMin != null && c.metrics.gmv != null && c.metrics.gmv < query.gmvMin) continue;
          seen.add(c.externalId);
          creators.push(c);
          if (creators.length >= query.limit) break;
        }
        if (rows.length < pageSize) break;
      }
      // Kalodata (endpoint rank) không lọc được theo tuổi và tỷ lệ tương tác: core tự lọc/đánh giá lại.
      return { creators, unsupportedFilters: ['ageRange', 'engagementMin'] };
    }
  };
};
