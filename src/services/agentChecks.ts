import type { BookingRecord, BookingStatus, Creator, NavigationRoute } from '../types';
import { tt } from '../i18n';

/**
 * Các "agent kiểm tra" của trang AI Agents: quy tắc chạy trên dữ liệu THẬT của công ty
 * (creator + booking đã nhập), không gọi mô hình, không tự tạo số liệu.
 * Thiếu dữ liệu để kết luận thì nói thiếu, không đoán.
 */

export type AgentStage = 'find' | 'ship' | 'content' | 'report';
export type FindingTone = 'todo' | 'info' | 'ok';

export interface AgentFinding {
  label: string;
  count: number;
  tone: FindingTone;
}

export interface AgentCheck {
  id: string;
  stage: AgentStage;
  name: string;
  does: string;
  findings: AgentFinding[];
  /** Ghi chú khi dữ liệu chưa đủ để kiểm tra một phần. */
  note?: string;
  action: { label: string; route: NavigationRoute };
}

type StageDef = { id: AgentStage; label: string; hint: string };
const stagesNow = (): StageDef[] => [
  { id: 'find', label: tt('Tìm & tiếp cận KOC', 'Find & reach creators'), hint: tt('Research, nhắn mời, follow-up, đọc phản hồi', 'Research, invite, follow up, read replies') },
  { id: 'ship', label: tt('Gửi hàng', 'Shipping'), hint: tt('Mã vận đơn và tình trạng giao', 'Tracking numbers and delivery status') },
  { id: 'content', label: tt('Nội dung & Air', 'Content & Air'), hint: tt('Video, leader duyệt, link Air, code Ads', 'Video, leader approval, Air link, Ads code') },
  { id: 'report', label: tt('Báo cáo', 'Reports'), hint: tt('Phễu booking và tỷ lệ Air', 'Booking funnel and Air rate') }
];
/** Đọc lại theo ngôn ngữ hiện tại mỗi lần dùng. */
export const STAGES: StageDef[] = new Proxy([] as StageDef[], {
  get: (_t, k) => Reflect.get(stagesNow(), k),
  has: (_t, k) => k in stagesNow(),
  ownKeys: () => Reflect.ownKeys(stagesNow()),
  getOwnPropertyDescriptor: (_t, k) => Reflect.getOwnPropertyDescriptor(stagesNow(), k)
});

const ORDER: BookingStatus[] = ['Accepted', 'Shipping Pending', 'In Transit', 'Delivered', 'Waiting Content', 'Waiting Leader Approval', 'Ready to Air', 'Posted', 'Completed'];
const rank = (s: BookingStatus) => ORDER.indexOf(s);
const has = (v: unknown) => v != null && String(v).trim() !== '';

/** "2026-12-08", "08/12/2026", "8/12" (năm hiện tại) → Date; không đọc được → null. */
export const parseDay = (v: string | undefined | null, now: Date): Date | null => {
  if (!v || !v.trim()) return null;
  const s = v.trim();
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
  if (dmy) {
    const y = dmy[3] ? (dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3])) : now.getFullYear();
    return new Date(y, Number(dmy[2]) - 1, Number(dmy[1]));
  }
  return null;
};

const finding = (label: string, count: number, tone: FindingTone = 'todo'): AgentFinding => ({ label, count, tone: count === 0 && tone === 'todo' ? 'ok' : tone });

export const runAgentChecks = (creators: Creator[], bookings: BookingRecord[], now = new Date()): AgentCheck[] => {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (s: BookingStatus) => bookings.filter((b) => b.bookingStatus === s).length;

  // --- Kho KOC ---
  const noContact = creators.filter((c) => !has(c.contact?.zalo) && !has(c.contact?.phone) && !has(c.contact?.email)).length;
  // GMV có thể chỉ nằm trong booking (cột GMV dạng chữ "120,5 triệu"), nên tính cả booking của creator đó.
  const handle = (v: string | undefined) => (v ?? '').trim().replace(/^@/, '').toLowerCase();
  const gmvInBooking = new Set(bookings.filter((b) => has(b.gmv) && String(b.gmv).trim() !== '0').flatMap((b) => [handle(b.creatorId), handle(b.creatorProfileId)]).filter(Boolean));
  const noMetrics = creators.filter((c) => !(c.metrics?.gmv30D > 0) && !(c.metrics?.followers > 0) && !gmvInBooking.has(handle(c.username)) && !gmvInBooking.has(handle(c.id))).length;

  // --- Gửi hàng ---
  const waitingShip = bookings.filter((b) => rank(b.bookingStatus) <= rank('Shipping Pending'));
  const shippedNoTracking = bookings.filter((b) => rank(b.bookingStatus) >= rank('In Transit') && rank(b.bookingStatus) < rank('Posted') && !has(b.trackingCode)).length;
  const inTransit = bookings.filter((b) => b.bookingStatus === 'In Transit');
  const slowTransit = inTransit.filter((b) => {
    const d = parseDay(b.shippingDate, now);
    return d && startOfToday.getTime() - d.getTime() > 7 * 86_400_000;
  }).length;
  const transitNoDate = inTransit.filter((b) => !parseDay(b.shippingDate, now)).length;

  // --- Nội dung & Air ---
  const waitingVideo = bookings.filter((b) => b.bookingStatus === 'Delivered' || b.bookingStatus === 'Waiting Content');
  const preAir = bookings.filter((b) => rank(b.bookingStatus) >= rank('In Transit') && rank(b.bookingStatus) < rank('Posted'));
  const overdueAir = preAir.filter((b) => {
    const d = parseDay(b.plannedPostDate, now);
    return d && d < startOfToday;
  }).length;
  const noPlanned = preAir.filter((b) => !parseDay(b.plannedPostDate, now)).length;
  const aired = bookings.filter((b) => rank(b.bookingStatus) >= rank('Posted'));
  const airedNoLink = aired.filter((b) => !has(b.publishedContentUrl)).length;
  const airedNoAds = aired.filter((b) => !has(b.adsCode)).length;

  const airRate = bookings.length ? Math.round((aired.length / bookings.length) * 100) : 0;

  const checks: AgentCheck[] = [
    {
      id: 'creator-data',
      stage: 'find',
      name: tt('Kiểm tra kho KOC', 'Creator database check'),
      does: tt('Tìm KOC thiếu thông tin liên hệ hoặc thiếu số liệu, vì agent không nhắn hay chấm điểm được những người này.', 'Finds creators with no contact details or missing metrics, because the agent cannot message or score them.'),
      findings: [finding('KOC trong kho', creators.length, 'info'), finding(tt('Thiếu Zalo/SĐT/email', 'Missing Zalo/phone/email'), noContact), finding(tt('Thiếu GMV và follower', 'Missing GMV and followers'), noMetrics)],
      action: { label: tt('Mở Creators', 'Open Creators'), route: 'creators' }
    },
    {
      id: 'shipping',
      stage: 'ship',
      name: tt('Theo dõi vận đơn', 'Shipment tracking'),
      does: tt('Tìm booking đã đồng ý nhưng chưa gửi hàng, đã gửi mà thiếu mã vận đơn, hoặc giao quá 7 ngày.', 'Finds bookings that agreed but have not shipped, shipped without a tracking number, or took over 7 days to deliver.'),
      findings: [finding(tt('Chờ gửi hàng', 'Waiting to ship'), waitingShip.length), finding(tt('Đã gửi nhưng thiếu mã vận đơn', 'Shipped but no tracking number'), shippedNoTracking), finding(tt('Giao quá 7 ngày', 'Delivery over 7 days'), slowTransit), finding(tt('Đang giao', 'In delivery'), inTransit.length, 'info')],
      note: transitNoDate ? tt(`${transitNoDate} đơn đang giao chưa có ngày gửi nên chưa kiểm tra được giao chậm.`, `${transitNoDate} shipment(s) in delivery have no ship date, so late delivery cannot be checked.`) : undefined,
      action: { label: tt('Mở Theo dõi Booking', 'Open Booking Tracking'), route: 'booking-operations' }
    },
    {
      id: 'content',
      stage: 'content',
      name: tt('Theo dõi video & lịch Air', 'Video & Air schedule tracking'),
      does: tt('Tìm KOC đã nhận hàng mà chưa có video, video chờ leader duyệt, và booking trễ ngày Air dự kiến.', 'Finds creators who received the product but have no video yet, videos awaiting leader approval, and bookings past their planned Air date.'),
      findings: [finding(tt('Đã nhận hàng, chờ video', 'Received, waiting for video'), waitingVideo.length), finding(tt('Chờ leader duyệt', 'Awaiting leader approval'), at('Waiting Leader Approval')), finding(tt('Trễ ngày Air dự kiến', 'Past planned Air date'), overdueAir)],
      note: noPlanned ? tt(`${noPlanned} booking chưa Air không có ngày Air dự kiến nên chưa kiểm tra được trễ hạn.`, `${noPlanned} un-aired booking(s) have no planned Air date, so lateness cannot be checked.`) : undefined,
      action: { label: tt('Mở Kanban', 'Open Kanban'), route: 'kanban' }
    },
    {
      id: 'air-data',
      stage: 'content',
      name: tt('Đối soát sau Air', 'Post-Air reconciliation'),
      does: tt('Tìm booking đã Air nhưng thiếu link video hoặc code Ads, vì thiếu những thứ này thì không chạy quảng cáo và đo đơn được.', 'Finds bookings that aired but lack a video link or Ads code, since without them ads cannot run and orders cannot be measured.'),
      findings: [finding(tt('Đã Air', 'Aired'), aired.length, 'info'), finding(tt('Thiếu link video Air', 'Missing Air video link'), airedNoLink), finding(tt('Thiếu code Ads', 'Missing Ads code'), airedNoAds)],
      action: { label: tt('Mở Theo dõi Booking', 'Open Booking Tracking'), route: 'booking-operations' }
    },
    {
      id: 'report',
      stage: 'report',
      name: tt('Báo cáo phễu', 'Funnel report'),
      does: tt('Đếm booking ở từng mốc và tỷ lệ đã Air trên tổng booking.', 'Counts bookings at each stage and the share that aired out of all bookings.'),
      findings: [
        finding(tt('Tổng booking', 'Total bookings'), bookings.length, 'info'),
        finding(tt('Đang giao', 'In delivery'), inTransit.length, 'info'),
        finding(tt('Đã Air', 'Aired'), aired.length, 'info'),
        { label: tt('Tỷ lệ Air (%)', 'Air rate (%)'), count: airRate, tone: 'info' }
      ],
      action: { label: tt('Mở Analytics', 'Open Analytics'), route: 'analytics' }
    }
  ];
  return checks;
};

/** Việc cần làm: các phát hiện loại "todo" có số > 0, nhiều nhất lên trước. */
export const todoList = (checks: AgentCheck[]) =>
  checks
    .flatMap((c) => c.findings.filter((f) => f.tone === 'todo' && f.count > 0).map((f) => ({ check: c, finding: f })))
    .sort((a, b) => b.finding.count - a.finding.count);
