import type { BookingRecord, BookingStatus, NavigationRoute } from '../types';
import { tt } from '../i18n';
import { parseDay, type AgentStage } from './agentChecks';

/**
 * Việc cụ thể theo TỪNG booking cho trang AI Agents, rút ra từ dữ liệu thật (không gọi mô hình, không đoán).
 * Mỗi booking có tối đa một việc: việc gấp nhất của nó; các vấn đề còn lại ghi ở `extra`.
 * Thiếu ngày thì không suy ra độ trễ, việc đó xếp mức "thường" và ghi rõ chưa có ngày.
 */

export type Priority = 'urgent' | 'high' | 'normal';
export type TaskKind = 'overdue-air' | 'slow-delivery' | 'ship' | 'tracking' | 'leader' | 'video' | 'schedule' | 'air-data';

export interface BookingTask {
  id: string;
  bookingId: string;
  kind: TaskKind;
  stage: AgentStage;
  priority: Priority;
  title: string;
  creator: string;
  product: string;
  campaign: string;
  owner: string;
  /** Số ngày trễ hoặc đã chờ; null khi chưa có ngày để tính. */
  days: number | null;
  /** Chữ ngắn hiện ở thẻ, ví dụ "Trễ 3 ngày". */
  meta: string;
  extra: string[];
  action: { label: string; route: NavigationRoute };
  /** Việc đã được đánh dấu xong hoặc đang hoãn (chỉ có khi includeHidden). */
  hidden?: 'done' | 'snoozed';
}

export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2 };

const DAY = 86_400_000;
const has = (v: unknown) => v != null && String(v).trim() !== '';
const daysSince = (d: Date | null, today: Date) => (d ? Math.floor((today.getTime() - d.getTime()) / DAY) : null);

// Ngưỡng ưu tiên (ngày): chờ gửi hàng từ 5 ngày là gấp, từ 2 ngày là cao; giao quá 7 ngày là gấp; chờ video từ 7 ngày là cao.
const SHIP_URGENT = 5;
const SHIP_HIGH = 2;
const SLOW_DELIVERY = 7;
const VIDEO_HIGH = 7;

const ROUTES = {
  tracking: { label: () => tt('Mở Theo dõi Booking', 'Open Booking Tracking'), route: 'booking-operations' as NavigationRoute },
  kanban: { label: () => tt('Mở Kanban', 'Open Kanban'), route: 'kanban' as NavigationRoute }
};

export const buildBookingTasks = (bookings: BookingRecord[], now = new Date(), includeHidden = false): BookingTask[] => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tasks: BookingTask[] = [];

  for (const b of bookings) {
    const st: BookingStatus = b.bookingStatus;
    if (st === 'Completed') continue;
    const candidates: Array<Omit<BookingTask, 'id' | 'bookingId' | 'creator' | 'product' | 'campaign' | 'owner' | 'extra'>> = [];
    const add = (c: (typeof candidates)[number]) => candidates.push(c);

    const preAir = st !== 'Accepted' && st !== 'Shipping Pending' && st !== 'Posted';
    const planned = parseDay(b.plannedPostDate, now);
    const lateAir = preAir && planned && planned < today ? daysSince(planned, today)! : 0;
    if (lateAir > 0) {
      add({ kind: 'overdue-air', stage: 'content', priority: 'urgent', days: lateAir, title: tt('Trễ ngày Air dự kiến, chốt lại lịch đăng', 'Past the planned Air date, confirm a new posting date'), meta: tt(`Trễ ${lateAir} ngày`, `${lateAir} days late`), action: { label: ROUTES.kanban.label(), route: ROUTES.kanban.route } });
    }

    if (st === 'Accepted' || st === 'Shipping Pending') {
      const since = daysSince(parseDay(b.castingDate, now) ?? parseDay(b.firstContactDate, now), today);
      const priority: Priority = since != null && since >= SHIP_URGENT ? 'urgent' : since != null && since >= SHIP_HIGH ? 'high' : 'normal';
      add({ kind: 'ship', stage: 'ship', priority, days: since, title: tt('Gửi hàng cho KOC', 'Ship the product to the creator'), meta: since != null ? tt(`Chờ ${since} ngày`, `Waiting ${since} days`) : tt('Chưa có ngày chốt', 'No agreed date'), action: { label: ROUTES.tracking.label(), route: ROUTES.tracking.route } });
    }

    if (st === 'In Transit') {
      const sent = daysSince(parseDay(b.shippingDate, now), today);
      if (sent != null && sent > SLOW_DELIVERY) {
        add({ kind: 'slow-delivery', stage: 'ship', priority: 'urgent', days: sent, title: tt('Giao chậm, kiểm tra với đơn vị vận chuyển', 'Delivery is slow, check with the carrier'), meta: tt(`Đã gửi ${sent} ngày`, `Sent ${sent} days ago`), action: { label: ROUTES.tracking.label(), route: ROUTES.tracking.route } });
      }
    }
    if (st === 'In Transit' && !has(b.trackingCode)) {
      add({ kind: 'tracking', stage: 'ship', priority: 'high', days: null, title: tt('Đã gửi hàng, bổ sung mã vận đơn', 'Shipped, add the tracking number'), meta: tt('Thiếu mã vận đơn', 'No tracking number'), action: { label: ROUTES.tracking.label(), route: ROUTES.tracking.route } });
    }

    if (st === 'Waiting Leader Approval') {
      add({ kind: 'leader', stage: 'content', priority: 'high', days: null, title: tt('Video chờ leader duyệt', 'Video awaiting leader approval'), meta: tt('Chờ leader', 'Waiting for leader'), action: { label: ROUTES.kanban.label(), route: ROUTES.kanban.route } });
    }

    if (st === 'Delivered' || st === 'Waiting Content') {
      const got = daysSince(parseDay(b.receivedDate, now), today);
      add({ kind: 'video', stage: 'content', priority: got != null && got >= VIDEO_HIGH ? 'high' : 'normal', days: got, title: tt('Đã nhận hàng, nhắc KOC gửi video', 'Product received, remind the creator to send the video'), meta: got != null ? tt(`Nhận hàng ${got} ngày`, `Received ${got} days ago`) : tt('Chưa có ngày nhận', 'No received date'), action: { label: ROUTES.kanban.label(), route: ROUTES.kanban.route } });
    }

    if (st === 'Ready to Air' && !planned) {
      add({ kind: 'schedule', stage: 'content', priority: 'normal', days: null, title: tt('Sẵn sàng Air, chưa có ngày đăng dự kiến', 'Ready to Air, no planned date yet'), meta: tt('Chưa có ngày Air', 'No Air date'), action: { label: ROUTES.kanban.label(), route: ROUTES.kanban.route } });
    }

    if (st === 'Posted') {
      const missing = [!has(b.publishedContentUrl) && tt('link video Air', 'Air video link'), !has(b.adsCode) && tt('code Ads', 'Ads code')].filter(Boolean) as string[];
      if (missing.length) {
        add({ kind: 'air-data', stage: 'content', priority: has(b.publishedContentUrl) ? 'normal' : 'high', days: null, title: tt(`Đã Air, bổ sung ${missing.join(' và ')}`, `Aired, add the ${missing.join(' and ')}`), meta: tt('Thiếu dữ liệu sau Air', 'Missing post-Air data'), action: { label: ROUTES.tracking.label(), route: ROUTES.tracking.route } });
      }
    }

    if (!candidates.length) continue;
    candidates.sort((a, c) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[c.priority]);
    const [top, ...rest] = candidates;
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const hidden: BookingTask['hidden'] = b.agentTask?.doneKind === top.kind ? 'done' : b.agentTask?.snoozeUntil && b.agentTask.snoozeUntil > todayKey ? 'snoozed' : undefined;
    if (hidden && !includeHidden) continue;
    tasks.push({
      ...top,
      hidden,
      id: `${b.bookingRecordId}:${top.kind}`,
      bookingId: b.bookingRecordId,
      creator: (b.creatorName || b.creatorId || '').trim() || tt('(chưa có tên)', '(no name)'),
      product: (b.productName || '').trim(),
      campaign: (b.campaignName || '').trim(),
      owner: (b.ownerPic || '').trim(),
      extra: rest.map((r) => r.meta)
    });
  }

  return tasks.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (b.days ?? -1) - (a.days ?? -1) || a.creator.localeCompare(b.creator));
};

/** Đếm booking theo từng giai đoạn để vẽ thanh tiến độ. */
export const pipelineCounts = (bookings: BookingRecord[]) => {
  const n = (...s: BookingStatus[]) => bookings.filter((b) => s.includes(b.bookingStatus)).length;
  return [
    { id: 'agree', label: tt('Đã đồng ý', 'Agreed'), count: n('Accepted', 'Shipping Pending'), color: 'bg-slate-300' },
    { id: 'ship', label: tt('Đang giao', 'In delivery'), count: n('In Transit'), color: 'bg-sky-400' },
    { id: 'content', label: tt('Làm nội dung', 'Content'), count: n('Delivered', 'Waiting Content', 'Waiting Leader Approval', 'Ready to Air'), color: 'bg-violet-400' },
    { id: 'aired', label: tt('Đã Air', 'Aired'), count: n('Posted'), color: 'bg-amber-400' },
    { id: 'done', label: tt('Hoàn thành', 'Completed'), count: n('Completed'), color: 'bg-emerald-500' }
  ];
};
