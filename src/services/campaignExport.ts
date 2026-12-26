import type { Candidate } from '../framework/core/schema';

/** File Excel theo dõi booking của một campaign: mỗi dòng một KOL/KOC đã duyệt (thuần, test được). */

export const STATUS_VI: Record<string, string> = {
  pending: 'Chờ liên hệ', contacted: 'Đã liên hệ', replied: 'Đã phản hồi', confirmed: 'Đồng ý',
  no_response: 'Không trả lời', over_budget: 'Vượt ngân sách', declined: 'Từ chối'
};
export const CHANNEL_VI: Record<string, string> = { zalo: 'Zalo', gmail: 'Gmail', tiktok: 'TikTok' };
const DROP_VI: Record<string, string> = { no_response: 'Không trả lời', over_budget: 'Vượt ngân sách', declined: 'Từ chối' };

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

export const CAMPAIGN_EXPORT_COLUMNS = [
  'STT', 'Tên', 'Handle', 'Link TikTok', 'Followers', 'GMV', 'Trạng thái', 'Lý do drop', 'Kênh liên hệ',
  'Zalo/SĐT', 'Email', 'Báo giá (VNĐ)', 'Số lần nhắc', 'Liên hệ lần cuối', 'Phản hồi gần nhất', 'Cần xử lý', 'Cập nhật'
] as const;

export const campaignExportRows = (candidates: Candidate[]): Array<Record<(typeof CAMPAIGN_EXPORT_COLUMNS)[number], string | number>> =>
  candidates.filter((c) => c.approved).map((c, i) => {
    const addr = (ch: string) => c.creator.contacts.find((x) => x.channel === ch)?.address ?? '';
    return {
      'STT': i + 1,
      'Tên': c.creator.displayName,
      'Handle': c.creator.handle ?? c.creator.externalId,
      'Link TikTok': addr('tiktok'),
      'Followers': c.creator.metrics.followers ?? '',
      'GMV': c.creator.metrics.gmv ?? '',
      'Trạng thái': STATUS_VI[c.status] ?? c.status,
      'Lý do drop': c.dropReason ? DROP_VI[c.dropReason] ?? c.dropReason : '',
      'Kênh liên hệ': c.contactChannel ? CHANNEL_VI[c.contactChannel] ?? c.contactChannel : '',
      'Zalo/SĐT': addr('zalo'),
      'Email': addr('gmail'),
      'Báo giá (VNĐ)': c.quotedPriceVnd ?? '',
      'Số lần nhắc': c.followUpCount,
      'Liên hệ lần cuối': day(c.lastContactedAt),
      'Phản hồi gần nhất': c.lastReply ?? '',
      'Cần xử lý': c.needsHuman ? 'Có' : '',
      'Cập nhật': day(c.updatedAt)
    };
  });

export const campaignExportFileName = (campaignName: string, now = new Date()) => {
  const slug = campaignName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 50) || 'campaign';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `booking-${slug}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.xlsx`;
};
