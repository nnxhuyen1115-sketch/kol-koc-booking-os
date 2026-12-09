import { parseVndAmount } from '../campaign/brief';
import type { Campaign, CampaignBrief, CollaborationType } from '../campaign/model';
import type { ChannelRateLimit, MessageKind, MessageTemplateConfig, TenantConfig } from '../config/tenantConfig';
import type { Candidate, ReplyIntent } from '../schema';

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * Chọn mẫu tin cụ thể nhất: khớp kênh (2 điểm) + loại campaign (2) + ngôn ngữ (1); '*' khớp mọi giá trị (0 điểm).
 * Mẫu không khớp (giá trị khác, không phải '*') bị loại. Config bắt buộc có mẫu '*' nên luôn tìm được.
 */
export const pickTemplate = (templates: MessageTemplateConfig[], kind: MessageKind, channel: string, campaignType: string, language: string): MessageTemplateConfig => {
  const score = (t: MessageTemplateConfig) => {
    const part = (v: string, want: string, w: number) => (v === want ? w : v === '*' ? 0 : -100);
    return part(t.channel, channel, 2) + part(t.campaignType, campaignType, 2) + part(t.language, language, 1);
  };
  const ranked = templates.filter((t) => t.kind === kind).map((t) => ({ t, s: score(t) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s);
  if (!ranked.length) throw new Error(`Không có mẫu tin ${kind} cho kênh ${channel}.`);
  return ranked[0].t;
};

const COLLAB_TEXT: Record<CollaborationType, string> = { paid: 'có phí booking', commission: 'hoa hồng theo đơn', gifting: 'gửi sản phẩm trải nghiệm' };

const fmtGmv = (n: number | null) => (n == null ? '' : n >= 1e9 ? `${(n / 1e9).toFixed(1)} tỷ` : `${Math.round(n / 1e6)} triệu`);

export interface ComposedMessage {
  templateId: string;
  subject?: string;
  body: string;
}

/**
 * Soạn tin từ mẫu của tenant. Biến thể chọn theo hash(ứng viên, campaign, kênh, lần gửi) nên mỗi người
 * nhận một biến thể ổn định (chạy lại không đổi nội dung) và các người khác nhau ít bị trùng.
 */
export const composeMessage = (
  kind: MessageKind,
  cand: Candidate,
  campaign: Campaign,
  brief: CampaignBrief | null,
  channel: string,
  sequence: number,
  cfg: Pick<TenantConfig, 'messageTemplates' | 'language'>,
  sender: string
): ComposedMessage => {
  const t = pickTemplate(cfg.messageTemplates, kind, channel, campaign.campaignType, cfg.language);
  const variant = t.variants[hash(`${cand.id}:${campaign.id}:${channel}:${sequence}`) % t.variants.length];
  const product = brief?.criteria.extra.products ?? brief?.criteria.category ?? 'sản phẩm bên mình';
  const vars: Record<string, string> = {
    name: cand.creator.displayName,
    sender,
    campaign: campaign.name,
    product,
    collab: brief?.criteria.collaborationTypes.map((x) => COLLAB_TEXT[x]).join(', ') || 'hợp tác linh hoạt',
    gmv: fmtGmv(cand.creator.metrics.gmv)
  };
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m)).replace(/\s{2,}/g, ' ').trim();
  return { templateId: t.id, subject: t.subject ? fill(t.subject) : undefined, body: fill(variant) };
};

/** Phân loại phản hồi tiếng Việt: từ chối > báo giá > đồng ý > còn lại là câu hỏi (cần người xử lý). */
export const classifyReply = (text: string): { intent: ReplyIntent; price: number | null } => {
  const s = text.toLowerCase();
  if (/(không nhận|ko nhận|k nhận|từ chối|không hợp tác|không quan tâm|ko quan tâm|xin phép không|thôi ạ|bận lắm|kín lịch)/.test(s)) {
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

/** Rate limit theo (tenant, kênh): trả về thời điểm sớm nhất được gửi tiếp, hoặc null nếu gửi được ngay. */
export const rateLimitWait = (
  counts: { lastHour: number; lastDay: number; oldestInHour: string | null; oldestInDay: string | null },
  limit: ChannelRateLimit,
  now: Date
): Date | null => {
  if (counts.lastDay >= limit.perDay) return new Date(Date.parse(counts.oldestInDay ?? now.toISOString()) + 24 * 3_600_000 + 1000);
  if (counts.lastHour >= limit.perHour) return new Date(Date.parse(counts.oldestInHour ?? now.toISOString()) + 3_600_000 + 1000);
  return null;
};

export const randomDelayMs = (limit: ChannelRateLimit, rng: () => number = Math.random) =>
  Math.round((limit.minDelaySec + rng() * (limit.maxDelaySec - limit.minDelaySec)) * 1000);

export const DEFAULT_BATCH_PAUSE_SEC = 900;

/**
 * Khoảng chờ trước tin kế tiếp: gửi theo lô nhỏ. Hết một lô (sentToday chia hết cho batchSize) thì nghỉ dài
 * batchPauseSec (± 25% ngẫu nhiên); còn lại là delay ngẫu nhiên giữa hai tin.
 */
export const nextSendDelayMs = (limit: ChannelRateLimit, sentToday: number, rng: () => number = Math.random) => {
  if (sentToday > 0 && sentToday % limit.batchSize === 0) {
    const pause = limit.batchPauseSec ?? DEFAULT_BATCH_PAUSE_SEC;
    return Math.max(randomDelayMs(limit, rng), Math.round(pause * (0.75 + rng() * 0.5) * 1000));
  }
  return randomDelayMs(limit, rng);
};
