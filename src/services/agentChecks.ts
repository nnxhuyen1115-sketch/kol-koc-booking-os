import type { BookingRecord, BookingStatus, Creator, NavigationRoute } from '../types';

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

export const STAGES: Array<{ id: AgentStage; label: string; hint: string }> = [
  { id: 'find', label: 'Tìm & tiếp cận KOC', hint: 'Research, nhắn mời, follow-up, đọc phản hồi' },
  { id: 'ship', label: 'Gửi hàng', hint: 'Mã vận đơn và tình trạng giao' },
  { id: 'content', label: 'Nội dung & Air', hint: 'Video, leader duyệt, link Air, code Ads' },
  { id: 'report', label: 'Báo cáo', hint: 'Phễu booking và tỷ lệ Air' }
];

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
      name: 'Kiểm tra kho KOC',
      does: 'Tìm KOC thiếu thông tin liên hệ hoặc thiếu số liệu, vì agent không nhắn hay chấm điểm được những người này.',
      findings: [finding('KOC trong kho', creators.length, 'info'), finding('Thiếu Zalo/SĐT/email', noContact), finding('Thiếu GMV và follower', noMetrics)],
      action: { label: 'Mở Creators', route: 'creators' }
    },
    {
      id: 'shipping',
      stage: 'ship',
      name: 'Theo dõi vận đơn',
      does: 'Tìm booking đã đồng ý nhưng chưa gửi hàng, đã gửi mà thiếu mã vận đơn, hoặc giao quá 7 ngày.',
      findings: [finding('Chờ gửi hàng', waitingShip.length), finding('Đã gửi nhưng thiếu mã vận đơn', shippedNoTracking), finding('Giao quá 7 ngày', slowTransit), finding('Đang giao', inTransit.length, 'info')],
      note: transitNoDate ? `${transitNoDate} đơn đang giao chưa có ngày gửi nên chưa kiểm tra được giao chậm.` : undefined,
      action: { label: 'Mở Theo dõi Booking', route: 'booking-operations' }
    },
    {
      id: 'content',
      stage: 'content',
      name: 'Theo dõi video & lịch Air',
      does: 'Tìm KOC đã nhận hàng mà chưa có video, video chờ leader duyệt, và booking trễ ngày Air dự kiến.',
      findings: [finding('Đã nhận hàng, chờ video', waitingVideo.length), finding('Chờ leader duyệt', at('Waiting Leader Approval')), finding('Trễ ngày Air dự kiến', overdueAir)],
      note: noPlanned ? `${noPlanned} booking chưa Air không có ngày Air dự kiến nên chưa kiểm tra được trễ hạn.` : undefined,
      action: { label: 'Mở Kanban', route: 'kanban' }
    },
    {
      id: 'air-data',
      stage: 'content',
      name: 'Đối soát sau Air',
      does: 'Tìm booking đã Air nhưng thiếu link video hoặc code Ads, vì thiếu những thứ này thì không chạy quảng cáo và đo đơn được.',
      findings: [finding('Đã Air', aired.length, 'info'), finding('Thiếu link video Air', airedNoLink), finding('Thiếu code Ads', airedNoAds)],
      action: { label: 'Mở Theo dõi Booking', route: 'booking-operations' }
    },
    {
      id: 'report',
      stage: 'report',
      name: 'Báo cáo phễu',
      does: 'Đếm booking ở từng mốc và tỷ lệ đã Air trên tổng booking.',
      findings: [
        finding('Tổng booking', bookings.length, 'info'),
        finding('Đang giao', inTransit.length, 'info'),
        finding('Đã Air', aired.length, 'info'),
        { label: 'Tỷ lệ Air (%)', count: airRate, tone: 'info' }
      ],
      action: { label: 'Mở Analytics', route: 'analytics' }
    }
  ];
  return checks;
};

/** Việc cần làm: các phát hiện loại "todo" có số > 0, nhiều nhất lên trước. */
export const todoList = (checks: AgentCheck[]) =>
  checks
    .flatMap((c) => c.findings.filter((f) => f.tone === 'todo' && f.count > 0).map((f) => ({ check: c, finding: f })))
    .sort((a, b) => b.finding.count - a.finding.count);
