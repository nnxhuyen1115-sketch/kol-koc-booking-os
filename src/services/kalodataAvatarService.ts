import { Creator, BookingRecord, AvatarSource } from '../types';

export interface KalodataProfileResponse {
  code?: number;
  message?: string;
  data?: {
    id?: string;
    username?: string;
    nickname?: string;
    avatar_url?: string;
    profile_image_url?: string;
    avatar?: string;
    head_image?: string;
  };
}

export interface KalodataCreatorDetailResponse extends KalodataProfileResponse {
  data?: KalodataProfileResponse['data'] & Record<string, unknown>;
}

export interface NormalizedKalodataMetrics {
  kalodataCreatorId: string;
  creatorHandle?: string;
  creatorName?: string;
  region?: string;
  bio?: string;
  followers?: number | string;
  engagement?: number | string;
  revenue30d?: number | string;
  salesVolume30d?: number | string;
  avgOrderValue30d?: number | string;
  videoRevenue30d?: number | string;
  liveRevenue30d?: number | string;
  videoViews30d?: number | string;
  liveViews30d?: number | string;
  videoGpm30d?: number | string;
  liveGpm30d?: number | string;
  newFollowers30d?: number | string;
  videos30d?: number | string;
  lives30d?: number | string;
  shops30d?: number | string;
  products30d?: number | string;
  revenueTrend?: unknown;
  topProductIds?: string[];
}

export interface KalodataCreatorResolution {
  inputHandle: string;
  normalizedHandle: string;
  syncStatus: 'synced' | 'unresolved' | 'ambiguous' | 'mismatch';
  matchedCreatorId?: string;
  detailCreatorHandle?: string;
  detail?: KalodataCreatorDetailResponse;
  candidates?: Array<{ creator_id?: string; creator_handle?: string; creator_nickname?: string }>;
}

export function normalizeTikTokHandle(value: string): string {
  const raw = String(value || '').trim().toLowerCase();
  const fromUrl = raw.match(/tiktok\.com\/@([^/?#]+)/)?.[1];
  return (fromUrl || raw.replace(/^@/, '').split(/[/?#]/)[0]).trim();
}

/** Keep provider field names in the raw response and normalize only explicitly
 * documented fields for CreatorFlow consumers. No engagement is inferred. */
export function normalizeKalodataCreatorDetail(response: KalodataCreatorDetailResponse): NormalizedKalodataMetrics | null {
  // Kalodata has returned both a flat `data` object and a wrapped
  // `data.creator` object across API versions. Accept either shape while
  // keeping the provider's raw response untouched.
  const container = response?.data as any;
  const raw = container?.creator || container?.creator_detail || container;
  if (!raw || !raw.creator_id) return null;
  return {
    kalodataCreatorId: String(raw.creator_id), creatorHandle: raw.creator_handle as string | undefined,
    creatorName: raw.creator_nickname as string | undefined, region: raw.creator_region as string | undefined,
    bio: raw.creator_bio as string | undefined, followers: raw.creator_followers as number | string | undefined,
    engagement: (raw.engagement ?? raw.engagement_rate) as number | string | undefined,
    revenue30d: raw.revenue as number | string | undefined, salesVolume30d: raw.sales_volumn as number | string | undefined,
    avgOrderValue30d: raw.unit_price as number | string | undefined, videoRevenue30d: raw.video_revenue as number | string | undefined,
    liveRevenue30d: raw.live_revenue as number | string | undefined, videoViews30d: raw.video_views as number | string | undefined,
    liveViews30d: raw.live_views as number | string | undefined, videoGpm30d: raw.video_gpm as number | string | undefined,
    liveGpm30d: raw.live_gpm as number | string | undefined, newFollowers30d: raw.new_followers as number | string | undefined,
    videos30d: raw.video_number as number | string | undefined, lives30d: raw.live_number as number | string | undefined,
    shops30d: raw.shop_number as number | string | undefined, products30d: raw.product_number as number | string | undefined,
    revenueTrend: raw.revenue_trend, topProductIds: Array.isArray(raw.top3_product_ids) ? raw.top3_product_ids.map(String) : undefined
  };
}

export class KalodataAvatarService {
  /**
   * Applies Kalodata API profile image response to a Creator object.
   * If response has a profile image/avatar URL:
   *  -> updates avatar_url
   *  -> avatar_source = "kalodata"
   *  -> avatar_updated_at = current timestamp
   * If API has no avatar:
   *  -> preserves fallback placeholder.
   *  -> NO mock URLs, NO fake image generation!
   */
  public updateCreatorFromKalodataResponse(
    creator: Creator,
    apiResponse?: KalodataProfileResponse | null
  ): Creator {
    const profile = (apiResponse?.data as any)?.creator || (apiResponse?.data as any)?.creator_detail || apiResponse?.data;
    const rawUrl =
      profile?.avatar_url ||
      profile?.profile_image_url ||
      profile?.avatar ||
      profile?.head_image ||
      profile?.creator_avatar;

    if (rawUrl && typeof rawUrl === 'string' && rawUrl.trim() !== '') {
      const timestamp = new Date().toISOString();
      return {
        ...creator,
        avatar: rawUrl,
        avatar_url: rawUrl,
        avatar_source: 'kalodata',
        avatar_updated_at: timestamp
      };
    }

    // If API response does not contain an avatar, keep clean fallback placeholder
    return {
      ...creator,
      avatar_url: null,
      avatar_source: 'placeholder',
      avatar_updated_at: null
    };
  }

  /**
   * Syncs avatar from a Creator profile to corresponding BookingRecord
   * Ensures Creator List, Booking Operations and Creator Detail all share the same avatar_url
   */
  public syncAvatarToBooking(booking: BookingRecord, creator?: Creator | null): BookingRecord {
    if (!creator) return booking;

    const effectiveAvatarUrl = creator.avatar_url ?? (creator.avatar || null);
    const effectiveSource = creator.avatar_source || (effectiveAvatarUrl ? 'kalodata' : 'placeholder');

    return {
      ...booking,
      creatorAvatar: effectiveAvatarUrl || undefined,
      avatar_url: effectiveAvatarUrl,
      avatar_source: effectiveSource,
      avatar_updated_at: creator.avatar_updated_at || booking.avatar_updated_at
    };
  }

  /**
   * Future-ready method to fetch creator detail from real Kalodata API.
   * Strictly avoids mock calls or fake image generation when API is unconfigured.
   */
  public async fetchCreatorDetailFromKalodata(
    creatorId: string
  ): Promise<KalodataCreatorDetailResponse | null> {
    if (!creatorId.trim()) return null;

    try {
      const response = await fetch(`/api/kalodata/creator-detail?creator_id=${encodeURIComponent(creatorId.trim())}`, {
        headers: { 'Accept': 'application/json' }
      });

      if (!response.ok) return null;
      return await response.json();
    } catch (e) {
      console.warn('Kalodata API error:', e);
      return null;
    }
  }

  public async resolveCreatorFromKalodata(handleOrUrl: string): Promise<KalodataCreatorResolution | null> {
    if (!normalizeTikTokHandle(handleOrUrl)) return null;
    try {
      const response = await fetch('/api/kalodata/resolve-creator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ handle: handleOrUrl })
      });
      const payload = await response.json();
      if (!response.ok && !payload?.syncStatus) return null;
      return payload as KalodataCreatorResolution;
    } catch (e) {
      console.warn('Kalodata creator resolver error:', e);
      return null;
    }
  }
}

export const kalodataAvatarService = new KalodataAvatarService();
