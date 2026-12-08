import { parseVndAmount } from './brief';
import type { ChannelRateLimit } from './config';
import type { BookingAttempt, Campaign, CampaignBrief, Candidate, Channel, CollaborationType } from './types';

const HOUR = 3_600_000;

export interface RateLimitCheck {
  allowed: boolean;
  hourCount: number;
  dayCount: number;
  reason?: string;
}

/** Đếm tin đã gửi trên kênh trong 1 giờ / 24 giờ qua (tính trên mọi campaign). */
export const checkRateLimit = (attempts: BookingAttempt[], channel: Channel, now: Date, limit: ChannelRateLimit): RateLimitCheck => {
  const t = now.getTime();
  const sentTimes = attempts
    .filter((a) => a.channel === channel && a.sentAt && (a.status === 'sent' || a.status === 'replied'))
    .map((a) => new Date(a.sentAt as string).getTime());
  const hourCount = sentTimes.filter((x) => t - x < HOUR).length;
  const dayCount = sentTimes.filter((x) => t - x < 24 * HOUR).length;
  if (dayCount >= limit.perDay) return { allowed: false, hourCount, dayCount, reason: `đủ ${limit.perDay} tin/ngày` };
  if (hourCount >= limit.perHour) return { allowed: false, hourCount, dayCount, reason: `đủ ${limit.perHour} tin/giờ` };
  return { allowed: true, hourCount, dayCount };
};

/** Delay ngẫu nhiên giữa 2 tin, trong [minDelaySec, maxDelaySec]. */
export const randomDelayMs = (limit: ChannelRateLimit, rng: () => number = Math.random) =>
  Math.round((limit.minDelaySec + rng() * (limit.maxDelaySec - limit.minDelaySec)) * 1000);

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const pick = <T>(list: T[], seed: string) => list[hash(seed) % list.length];

const COLLAB_TEXT: Record<CollaborationType, string> = {
  paid: 'có phí booking',
  commission: 'hoa hồng theo đơn',
  gifting: 'gửi sản phẩm trải nghiệm'
};

const fmtGmv = (n: number | null) => (n == null ? null : n >= 1e9 ? `${(n / 1e9).toFixed(1)} tỷ` : `${Math.round(n / 1e6)} triệu`);

/**
 * Lời mời cá nhân hóa theo brief và từng người. Mỗi người nhận một biến thể (mở đầu, lời khen, CTA)
 * chọn theo hash, cộng tên + chỉ số riêng, nên không có 2 tin giống hệt nhau.
 */
export const composeInvitation = (c: Candidate, campaign: Campaign, brief: CampaignBrief, channel: Channel, sender = 'team booking') => {
  const seed = `${c.kolId}:${campaign.id}:${channel}`;
  const name = c.displayName;
  const product = Object.entries(brief.extraAnswers).find(([q]) => /sản phẩm/i.test(q))?.[1] ?? brief.category ?? 'sản phẩm bên mình';
  const collab = brief.collaborationTypes.map((t) => COLLAB_TEXT[t]).join(', ') || 'hợp tác linh hoạt';
  const gmv = fmtGmv(c.metrics.gmv);
  const opener = pick([`Chào ${name}`, `Hi ${name}`, `Xin chào ${name}`, `${name} ơi, chào bạn`], `${seed}:o`);
  const compliment = pick(
    [
      gmv ? `Bên mình thấy kênh của bạn bán rất tốt (khoảng ${gmv} GMV gần đây)` : 'Bên mình rất thích cách bạn làm nội dung',
      `Video ${brief.category ?? 'review'} của bạn rất có duyên và thuyết phục`,
      'Kênh của bạn có tệp người xem rất hợp với sản phẩm bên mình'
    ],
    `${seed}:c`
  );
  const cta = pick(
    ['Bạn có hứng thú trao đổi thêm không ạ?', 'Nếu bạn quan tâm, cho mình xin báo giá hoặc lịch trống nhé!', 'Bạn phản hồi giúp mình nếu muốn nhận thông tin chi tiết nha.'],
    `${seed}:t`
  );
  const body = `${opener}! Mình là ${sender}. ${compliment}. Bên mình đang chạy campaign "${campaign.name}" cho ${product}, hình thức ${collab}. ${cta}`;
  return { subject: channel === 'gmail' ? `[Hợp tác] ${campaign.name} – mời ${name}` : undefined, body };
};

export const composeFollowUp = (c: Candidate, campaign: Campaign, channel: Channel, n: number) => {
  const seed = `${c.kolId}:${campaign.id}:${channel}:f${n}`;
  const body = pick(
    [
      `Chào ${c.displayName}, mình nhắn lại về lời mời hợp tác "${campaign.name}" hôm trước. Bạn xem giúp mình khi rảnh nhé!`,
      `${c.displayName} ơi, không biết bạn đã xem tin của mình về campaign "${campaign.name}" chưa ạ? Mình vẫn rất mong được hợp tác.`,
      `Hi ${c.displayName}, mình follow-up lời mời campaign "${campaign.name}". Nếu chưa tiện thì bạn báo mình một tiếng nha.`
    ],
    seed
  );
  return { subject: channel === 'gmail' ? `Re: [Hợp tác] ${campaign.name} – mời ${c.displayName}` : undefined, body };
};

export type ReplyIntent = 'agree' | 'quote' | 'decline' | 'question';

/** Phân loại phản hồi tiếng Việt: từ chối > báo giá > đồng ý > hỏi thêm. */
export const classifyReply = (text: string): { intent: ReplyIntent; price: number | null } => {
  const s = text.toLowerCase();
  if (/(không nhận|ko nhận|k nhận|từ chối|không hợp tác|không quan tâm|ko quan tâm|chưa nhận được|xin phép không|thôi ạ|bận lắm|kín lịch)/.test(s)) {
    return { intent: 'decline', price: null };
  }
  const priceMatch = s.match(/(\d+(?:[.,]\d+)*\s*(?:k|tr|triệu|m|tỷ|đ|vnd|vnđ)\b|\d{1,3}(?:[.,]\d{3}){2,})/);
  const price = priceMatch ? parseVndAmount(priceMatch[1]) : null;
  if (price != null && price >= 50_000 && /(giá|báo giá|phí|booking|rate|cát xê|cast|tr\b|triệu|k\b|\d{1,3}(?:[.,]\d{3}){2,})/.test(s)) {
    return { intent: 'quote', price };
  }
  if (/(^|\s)(ok|oke|okela|đồng ý|nhận nha|nhận ạ|em nhận|mình nhận|chốt|deal|được ạ|được nha|hợp tác nha)(\s|$|[!.,])/.test(s)) {
    return { intent: 'agree', price: null };
  }
  return { intent: 'question', price: null };
};
