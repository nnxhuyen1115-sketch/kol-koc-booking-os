import type { Product } from '../types';

/** Chuẩn hóa link người dùng dán: thêm https:// nếu thiếu; trả '' nếu không phải link hợp lệ. */
export function normalizeProductLink(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(url);
    return u.hostname.includes('.') ? u.toString() : '';
  } catch { return ''; }
}

/** Gán link vào đúng trường theo sàn: Shopee, TikTok Shop, còn lại là website. */
export function productLinkFields(link: string): Pick<Product, 'tiktokShopUrl' | 'shopeeUrl' | 'websiteUrl'> {
  if (!link) return {};
  const host = new URL(link).hostname.toLowerCase();
  if (host.includes('shopee')) return { shopeeUrl: link };
  if (host.includes('tiktok')) return { tiktokShopUrl: link };
  return { websiteUrl: link };
}
