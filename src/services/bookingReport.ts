import type { BookingRecord } from '../types';
import { tt } from '../i18n';
import { parseDay } from './agentChecks';
import { buildBookingTasks, type BookingTask } from './agentTasks';

/**
 * Báo cáo booking theo tuần (thứ 2 → chủ nhật) hoặc theo tháng, tính từ dữ liệu booking thật.
 * Không gọi mô hình: nhận xét là câu mẫu điền số. Booking không có ngày thì không tính vào kỳ nào.
 */

export type ReportKind = 'week' | 'month';
export interface ReportPeriod { kind: ReportKind; start: Date; end: Date; label: string }

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const pad = (n: number) => String(n).padStart(2, '0');
const dm = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

/** Kỳ chứa ngày `anchor`; `shift` = số kỳ lùi (âm) hoặc tiến (dương). `end` là ngày cuối của kỳ (tính cả ngày đó). */
export const periodOf = (kind: ReportKind, anchor: Date, shift = 0): ReportPeriod => {
  if (kind === 'month') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth() + shift, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    return { kind, start, end, label: tt(`Tháng ${start.getMonth() + 1}/${start.getFullYear()}`, `${pad(start.getMonth() + 1)}/${start.getFullYear()}`) };
  }
  const a = startOfDay(anchor);
  const monday = addDays(a, -((a.getDay() + 6) % 7) + shift * 7);
  const end = addDays(monday, 6);
  return { kind, start: monday, end, label: tt(`Tuần ${dm(monday)} – ${dm(end)}/${end.getFullYear()}`, `Week ${dm(monday)} – ${dm(end)}/${end.getFullYear()}`) };
};

const within = (v: string | undefined, p: ReportPeriod, now: Date) => {
  const d = parseDay(v, now);
  return !!d && d >= p.start && d <= p.end;
};
/** Ngày booking được chốt: ngày báo cast, không có thì ngày bắt đầu trao đổi. */
const castDay = (b: BookingRecord) => b.castingDate?.trim() ? b.castingDate : b.firstContactDate;

export interface PeriodStats {
  created: number;
  shipped: number;
  received: number;
  aired: number;
  /** Số đơn KOC ghi nhận sau 15 ngày, cộng từ các booking đã Air trong kỳ (chỉ tính booking có nhập số). */
  orders: number;
}

export const periodStats = (bookings: BookingRecord[], p: ReportPeriod, now: Date): PeriodStats => ({
  created: bookings.filter((b) => within(castDay(b), p, now)).length,
  shipped: bookings.filter((b) => within(b.shippingDate, p, now)).length,
  received: bookings.filter((b) => within(b.receivedDate, p, now)).length,
  aired: bookings.filter((b) => within(b.actualPostDate, p, now)).length,
  orders: bookings.filter((b) => within(b.actualPostDate, p, now)).reduce((n, b) => n + (Number(b.ordersAfter15Days) > 0 ? Number(b.ordersAfter15Days) : 0), 0)
});

export interface GroupRow { name: string; created: number; shipped: number; aired: number }
const group = (bookings: BookingRecord[], p: ReportPeriod, now: Date, key: (b: BookingRecord) => string): GroupRow[] => {
  const map = new Map<string, GroupRow>();
  const row = (name: string) => map.get(name) ?? (map.set(name, { name, created: 0, shipped: 0, aired: 0 }), map.get(name)!);
  for (const b of bookings) {
    const k = key(b).trim() || tt('(chưa gán)', '(unassigned)');
    if (within(castDay(b), p, now)) row(k).created++;
    if (within(b.shippingDate, p, now)) row(k).shipped++;
    if (within(b.actualPostDate, p, now)) row(k).aired++;
  }
  return [...map.values()].sort((a, c) => c.created + c.aired - (a.created + a.aired) || a.name.localeCompare(c.name));
};

export interface BookingReport {
  period: ReportPeriod;
  previous: ReportPeriod;
  now: PeriodStats;
  before: PeriodStats;
  /** Trong số booking chốt trong kỳ, bao nhiêu % đã gửi hàng / đã Air tính đến hôm nay. */
  cohort: { shippedPct: number; airedPct: number } | null;
  byOwner: GroupRow[];
  byProduct: GroupRow[];
  byCampaign: GroupRow[];
  /** Việc tồn đọng hiện tại (không phụ thuộc kỳ). */
  open: { urgent: number; high: number; normal: number; total: number };
  tasks: BookingTask[];
  insights: string[];
}

const SHIPPED = new Set(['In Transit', 'Delivered', 'Waiting Content', 'Waiting Leader Approval', 'Ready to Air', 'Posted', 'Completed']);
const AIRED = new Set(['Posted', 'Completed']);

export const buildReport = (bookings: BookingRecord[], kind: ReportKind, anchor: Date, shift = 0, now = new Date()): BookingReport => {
  const period = periodOf(kind, anchor, shift);
  const previous = periodOf(kind, anchor, shift - 1);
  const cur = periodStats(bookings, period, now);
  const before = periodStats(bookings, previous, now);
  const cohortBookings = bookings.filter((b) => within(castDay(b), period, now));
  const pct = (n: number) => (cohortBookings.length ? Math.round((n / cohortBookings.length) * 100) : 0);
  const tasks = buildBookingTasks(bookings, now);
  const open = {
    urgent: tasks.filter((t) => t.priority === 'urgent').length,
    high: tasks.filter((t) => t.priority === 'high').length,
    normal: tasks.filter((t) => t.priority === 'normal').length,
    total: tasks.length
  };

  const unit = kind === 'week' ? tt('tuần', 'week') : tt('tháng', 'month');
  const delta = (a: number, b: number) => (a === b ? tt('bằng kỳ trước', 'same as before') : tt(`${a > b ? '+' : ''}${a - b} so với ${unit} trước`, `${a > b ? '+' : ''}${a - b} vs last ${unit}`));
  const insights: string[] = [];
  if (!cur.created && !cur.shipped && !cur.aired) {
    insights.push(tt(`Kỳ này chưa ghi nhận booking nào có ngày trong ${unit}. Kiểm tra ngày báo cast, ngày gửi hàng và ngày Air đã nhập chưa.`, `No booking has a date in this ${unit} yet. Check that cast, shipping and Air dates are filled in.`));
  } else {
    insights.push(tt(`Chốt ${cur.created} booking mới (${delta(cur.created, before.created)}).`, `${cur.created} new bookings (${delta(cur.created, before.created)}).`));
    insights.push(tt(`Gửi hàng ${cur.shipped}, KOC nhận hàng ${cur.received}, đã Air ${cur.aired} (${delta(cur.aired, before.aired)}).`, `${cur.shipped} shipped, ${cur.received} received, ${cur.aired} aired (${delta(cur.aired, before.aired)}).`));
    if (cohortBookings.length) insights.push(tt(`Trong ${cohortBookings.length} booking chốt kỳ này, ${pct(cohortBookings.filter((b) => SHIPPED.has(b.bookingStatus)).length)}% đã gửi hàng và ${pct(cohortBookings.filter((b) => AIRED.has(b.bookingStatus)).length)}% đã Air tính đến hôm nay.`, `Of ${cohortBookings.length} bookings made this ${unit}, ${pct(cohortBookings.filter((b) => SHIPPED.has(b.bookingStatus)).length)}% have shipped and ${pct(cohortBookings.filter((b) => AIRED.has(b.bookingStatus)).length)}% have aired so far.`));
  }
  const airedNoDate = bookings.filter((b) => AIRED.has(b.bookingStatus) && !parseDay(b.actualPostDate, now)).length;
  const shippedNoDate = bookings.filter((b) => SHIPPED.has(b.bookingStatus) && !parseDay(b.shippingDate, now)).length;
  if (airedNoDate || shippedNoDate) {
    insights.push(tt(`Lưu ý: ${airedNoDate} booking đã Air chưa có ngày Air thực tế và ${shippedNoDate} booking đã gửi hàng chưa có ngày gửi, nên các booking này không được tính vào báo cáo theo kỳ. Bổ sung ngày để số liệu đầy đủ.`, `Note: ${airedNoDate} aired booking(s) have no actual Air date and ${shippedNoDate} shipped booking(s) have no ship date, so they are left out of period reports. Fill in the dates to complete the numbers.`));
  }
  if (open.urgent) insights.push(tt(`Đang có ${open.urgent} việc gấp về booking chưa xong, nên xử lý trước.`, `${open.urgent} urgent booking task(s) are still open and should be handled first.`));
  else if (open.total) insights.push(tt(`Không có việc gấp về booking; còn ${open.total} việc đang chờ.`, `Nothing urgent on bookings; ${open.total} task(s) waiting.`));
  else insights.push(tt('Không có việc booking tồn đọng.', 'No outstanding booking tasks.'));

  return {
    period, previous, now: cur, before,
    cohort: cohortBookings.length ? { shippedPct: pct(cohortBookings.filter((b) => SHIPPED.has(b.bookingStatus)).length), airedPct: pct(cohortBookings.filter((b) => AIRED.has(b.bookingStatus)).length) } : null,
    byOwner: group(bookings, period, now, (b) => b.ownerPic),
    byProduct: group(bookings, period, now, (b) => b.productName),
    byCampaign: group(bookings, period, now, (b) => b.campaignName ?? ''),
    open, tasks, insights
  };
};

/** Tên file xuất: bao-cao-booking-tuan-20261214.xlsx / bao-cao-booking-thang-202612.xlsx */
export const reportFileName = (p: ReportPeriod) =>
  p.kind === 'month' ? `bao-cao-booking-thang-${p.start.getFullYear()}${pad(p.start.getMonth() + 1)}.xlsx` : `bao-cao-booking-tuan-${p.start.getFullYear()}${pad(p.start.getMonth() + 1)}${pad(p.start.getDate())}.xlsx`;

/** Các bảng của file Excel dưới dạng mảng hàng (thuần, test được); phần ghi file nằm ở trang. */
export const reportSheets = (r: BookingReport, bookings: BookingRecord[], now = new Date()): Array<{ name: string; rows: Array<Array<string | number>> }> => {
  const d = (v: string | undefined) => (v ?? '').trim();
  const detail = bookings.filter((b) => [castDay(b), b.shippingDate, b.receivedDate, b.actualPostDate].some((v) => within(v, r.period, now)));
  return [
    {
      name: tt('Tổng quan', 'Overview'),
      rows: [
        [tt('Báo cáo booking', 'Booking report'), r.period.label],
        [tt('Xuất lúc', 'Exported at'), `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`],
        [],
        [tt('Chỉ số', 'Metric'), r.period.label, r.previous.label, tt('Chênh lệch', 'Change')],
        ...([
          [tt('Booking mới', 'New bookings'), r.now.created, r.before.created],
          [tt('Đã gửi hàng', 'Shipped'), r.now.shipped, r.before.shipped],
          [tt('KOC đã nhận hàng', 'Received'), r.now.received, r.before.received],
          [tt('Đã Air', 'Aired'), r.now.aired, r.before.aired],
          [tt('Đơn KOC sau 15 ngày (booking đã Air trong kỳ)', 'Creator orders after 15 days (aired in period)'), r.now.orders, r.before.orders]
        ] as Array<[string, number, number]>).map(([name, a, b]) => [name, a, b, a - b]),
        [],
        [tt('Việc tồn đọng hiện tại', 'Open tasks now'), r.open.total],
        [tt('  Gấp', '  Urgent'), r.open.urgent],
        [tt('  Ưu tiên cao', '  High'), r.open.high],
        [tt('  Thường', '  Normal'), r.open.normal],
        [],
        [tt('Nhận xét', 'Notes')],
        ...r.insights.map((s) => [s])
      ]
    },
    ...([
      [tt('Theo người phụ trách', 'By owner'), tt('Người phụ trách', 'Owner'), r.byOwner],
      [tt('Theo sản phẩm', 'By product'), tt('Sản phẩm', 'Product'), r.byProduct],
      [tt('Theo campaign', 'By campaign'), 'Campaign', r.byCampaign]
    ] as Array<[string, string, GroupRow[]]>).map(([name, head, rows]) => ({
      name,
      rows: [[head, tt('Booking mới', 'New'), tt('Đã gửi hàng', 'Shipped'), tt('Đã Air', 'Aired')], ...rows.map((g) => [g.name, g.created, g.shipped, g.aired])]
    })),
    {
      name: tt('Chi tiết booking', 'Booking details'),
      rows: [
        ['Mã', 'Creator', tt('Sản phẩm', 'Product'), 'Campaign', 'PIC', tt('Trạng thái', 'Status'), tt('Ngày báo cast', 'Cast date'), tt('Ngày gửi', 'Shipped'), tt('Ngày nhận', 'Received'), tt('Air dự kiến', 'Planned Air'), tt('Air thực tế', 'Actual Air'), tt('Mã vận đơn', 'Tracking'), tt('Link video Air', 'Air video'), 'Code Ads'],
        ...detail.map((b) => [b.bookingRecordId, d(b.creatorName) || d(b.creatorId), d(b.productName), d(b.campaignName), d(b.ownerPic), b.bookingStatus, d(castDay(b)), d(b.shippingDate), d(b.receivedDate), d(b.plannedPostDate), d(b.actualPostDate), d(b.trackingCode), d(b.publishedContentUrl), d(b.adsCode)])
      ]
    },
    {
      name: tt('Việc tồn đọng', 'Open tasks'),
      rows: [
        [tt('Ưu tiên', 'Priority'), 'Creator', tt('Việc cần làm', 'Task'), tt('Tình trạng', 'Status'), tt('Sản phẩm', 'Product'), 'Campaign', 'PIC', tt('Vấn đề khác', 'Other issues')],
        ...r.tasks.map((t) => [t.priority === 'urgent' ? tt('Gấp', 'Urgent') : t.priority === 'high' ? tt('Cao', 'High') : tt('Thường', 'Normal'), t.creator, t.title, t.meta, t.product, t.campaign, t.owner, t.extra.join('; ')])
      ]
    }
  ];
};
