import type { BookingRecord, BookingStatus } from '../types';
import { BOOKING_STATUS_CONFIG } from '../data/mockBookingOperations';
import { parseDay } from '../services/agentChecks';
import { CHART_COLORS, CHART_ROWS, CHART_W, PALETTE, STATUS_COLORS, addBanner, addTable, downloadWorkbook, newWorkbook, placeChart, sectionTitle, type ChartSpec } from './excelKit';

/** Cột của file Excel xuất ra, theo thứ tự hiển thị. */
const COLUMNS: Array<[string, (b: BookingRecord) => string | number]> = [
  ['Mã booking', (b) => b.bookingRecordId],
  ['PIC', (b) => b.ownerPic],
  ['ID nhà sáng tạo', (b) => b.creatorId],
  ['Tên creator', (b) => b.creatorName ?? ''],
  ['Link creator', (b) => b.creatorUrl],
  ['Thông tin creator', (b) => b.creatorInfoRaw],
  ['GMV 30 ngày', (b) => b.gmv],
  ['Nhóm creator', (b) => b.creatorGroup],
  ['Chiến dịch', (b) => b.campaignName ?? ''],
  ['Báo giá', (b) => b.quote],
  ['Ngày báo cast', (b) => b.castingDate],
  ['Ngày bắt đầu trao đổi', (b) => b.firstContactDate],
  ['Số lượng chốt booking', (b) => b.bookingQuantity],
  ['Sản phẩm', (b) => b.productName],
  ['Phân loại', (b) => b.productVariant],
  ['Số lượng gửi', (b) => b.shippingQuantity],
  ['Item', (b) => b.item],
  ['Mã vận đơn', (b) => b.trackingCode],
  ['Ngày gửi hàng', (b) => b.shippingDate],
  ['Ngày nhận hàng', (b) => b.receivedDate],
  ['Ngày Air dự kiến', (b) => b.plannedPostDate],
  ['Video demo', (b) => b.videoDemoUrl],
  ['Link video Air', (b) => b.publishedContentUrl],
  ['Ngày Air thực tế', (b) => b.actualPostDate],
  ['Code Ads', (b) => b.adsCode],
  ['Số đơn sau 15 ngày', (b) => b.ordersAfter15Days ?? ''],
  ['Duyệt từ leader', (b) => b.leaderApproval],
  ['Xác nhận từ leader', (b) => b.leaderConfirmation],
  ['Note leader', (b) => b.leaderNote],
  ['Trạng thái', (b) => BOOKING_STATUS_CONFIG[b.bookingStatus]?.label ?? b.bookingStatus],
  ['Cập nhật lúc', (b) => b.updatedAt],
  ['Cập nhật bởi', (b) => b.lastUpdatedBy ?? '']
];

export const bookingExportRows = (bookings: BookingRecord[]) =>
  bookings.map((b) => Object.fromEntries(COLUMNS.map(([label, get]) => [label, get(b) ?? ''])));

export const bookingExportFileName = (companyName: string, now = new Date()) => {
  const slug = companyName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'cong-ty';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `booking-${slug}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.xlsx`;
};

const STATUS_ORDER = Object.keys(BOOKING_STATUS_CONFIG) as BookingStatus[];
const LABEL_TO_STATUS = new Map(STATUS_ORDER.map((k) => [BOOKING_STATUS_CONFIG[k].label, k]));
const isShipped = (st: BookingStatus) => !['Accepted', 'Shipping Pending'].includes(st);

const countBy = (bookings: BookingRecord[], key: (b: BookingRecord) => string, top = 8) => {
  const m = new Map<string, number>();
  for (const b of bookings) {
    const k = key(b).trim() || '(chưa có)';
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top);
};

const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
const ddmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Số liệu tổng hợp cho phần Tổng quan và biểu đồ của file Excel (thuần, test được). */
export const bookingSummary = (bookings: BookingRecord[], now = new Date()) => {
  const byStatus = STATUS_ORDER.map((st) => ({ status: st, label: BOOKING_STATUS_CONFIG[st].label, count: bookings.filter((b) => b.bookingStatus === st).length }));
  const weeks: Array<{ label: string; start: number; count: number }> = [];
  const thisMonday = mondayOf(now);
  for (let i = 7; i >= 0; i--) {
    const start = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 7 * i);
    weeks.push({ label: ddmm(start), start: start.getTime(), count: 0 });
  }
  for (const b of bookings) {
    const d = parseDay(b.castingDate, now);
    if (!d) continue;
    const w = [...weeks].reverse().find((x) => d.getTime() >= x.start);
    if (w) w.count++;
  }
  const orders = bookings.reduce((n, b) => n + (Number(b.ordersAfter15Days) > 0 ? Number(b.ordersAfter15Days) : 0), 0);
  return {
    total: bookings.length,
    creators: new Set(bookings.map((b) => b.creatorId)).size,
    shipped: bookings.filter((b) => isShipped(b.bookingStatus)).length,
    aired: bookings.filter((b) => b.bookingStatus === 'Posted' || b.bookingStatus === 'Completed').length,
    orders,
    byStatus,
    byOwner: countBy(bookings, (b) => b.ownerPic),
    byProduct: countBy(bookings, (b) => b.productName),
    topOrders: bookings.filter((b) => Number(b.ordersAfter15Days) > 0).sort((a, b) => Number(b.ordersAfter15Days) - Number(a.ordersAfter15Days)).slice(0, 8).map((b) => [b.creatorName || b.creatorId, Number(b.ordersAfter15Days)] as [string, number]),
    weeks
  };
};

/** Tạo file .xlsx (có màu, bảng tổng quan, biểu đồ) trong trình duyệt và tải về; không gửi dữ liệu đi đâu. */
export const buildBookingWorkbook = async (bookings: BookingRecord[], companyName: string, now = new Date()) => {
  const sum = bookingSummary(bookings, now);
  const wb = await newWorkbook();
  const stamp = `${ddmm(now)}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // ---- Tổng quan
  const ov = wb.addWorksheet('Tổng quan', { views: [{ showGridLines: false }] });
  addBanner(ov, `Báo cáo booking · ${companyName}`, `Xuất lúc ${stamp} · ${sum.total} booking`, 6);
  ov.getColumn(1).width = 44;
  [2, 3, 4, 5, 6].forEach((c) => (ov.getColumn(c).width = 20));
  sectionTitle(ov, 4, 'Chỉ số chính', 6);
  const kpiEnd = addTable(ov, ['Chỉ số', 'Giá trị'], [
    ['Tổng booking', sum.total], ['Creator duy nhất', sum.creators], ['Đã gửi hàng trở đi', sum.shipped], ['Đã Air', sum.aired], ['Tổng đơn KOC (sau 15 ngày)', sum.orders]
  ], { top: 5, formats: { 1: '#,##0' }, dataBars: { 1: 'FFFB7185' } });
  sectionTitle(ov, kpiEnd + 2, 'Theo trạng thái', 6);
  addTable(ov, ['Trạng thái', 'Số booking', 'Tỷ lệ'], sum.byStatus.map((x) => [x.label, x.count, sum.total ? x.count / sum.total : 0]), {
    top: kpiEnd + 3,
    formats: { 2: '0%' },
    dataBars: { 1: 'FF7C3AED' },
    cellStyle: (_v, col, r) => (col === 0 ? { bg: STATUS_COLORS[sum.byStatus[r].status].bg, fg: STATUS_COLORS[sum.byStatus[r].status].fg, bold: true } : undefined)
  });

  // ---- Biểu đồ
  const ch = wb.addWorksheet('Biểu đồ', { views: [{ showGridLines: false }] });
  for (let c = 1; c <= 16; c++) ch.getColumn(c).width = 13;
  addBanner(ch, 'Biểu đồ minh hoạ', `${companyName} · ${stamp}`, 15);
  const specs: ChartSpec[] = [
    { kind: 'doughnut', title: 'Booking theo trạng thái', labels: sum.byStatus.map((x) => x.label), values: sum.byStatus.map((x) => x.count), colors: sum.byStatus.map((x) => STATUS_COLORS[x.status].solid) },
    { kind: 'line', title: 'Booking chốt theo tuần (8 tuần gần nhất)', labels: sum.weeks.map((w) => w.label), series: [{ name: 'Booking', color: CHART_COLORS[0], values: sum.weeks.map((w) => w.count) }] },
    { kind: 'bar', horizontal: true, title: 'Booking theo người phụ trách', labels: sum.byOwner.map((x) => x[0]), series: [{ name: 'Booking', color: CHART_COLORS[1], values: sum.byOwner.map((x) => x[1]) }] },
    { kind: 'bar', horizontal: true, title: 'Booking theo sản phẩm', labels: sum.byProduct.map((x) => x[0]), series: [{ name: 'Booking', color: CHART_COLORS[2], values: sum.byProduct.map((x) => x[1]) }] },
    { kind: 'bar', title: 'Creator có nhiều đơn nhất (sau 15 ngày)', labels: sum.topOrders.map((x) => x[0]), series: [{ name: 'Đơn', color: CHART_COLORS[3], values: sum.topOrders.map((x) => x[1]) }] }
  ];
  specs.forEach((spec, i) => placeChart(wb, ch, spec, (i % 2) * 7, 3 + Math.floor(i / 2) * CHART_ROWS));

  // ---- Danh sách booking
  const ws = wb.addWorksheet('Booking', { views: [{ state: 'frozen', ySplit: 1, xSplit: 2, showGridLines: false }] });
  const rows = bookingExportRows(bookings).map((r) => COLUMNS.map(([label]) => r[label] as string | number));
  const statusCol = COLUMNS.findIndex(([label]) => label === 'Trạng thái');
  const ordersCol = COLUMNS.findIndex(([label]) => label === 'Số đơn sau 15 ngày');
  addTable(ws, COLUMNS.map(([l]) => l), rows, {
    filter: true,
    dataBars: { [ordersCol]: 'FF34D399' },
    center: [0, 1, 6, 7, 10, 11, 12, 15, 18, 19, 20, 23],
    cellStyle: (v, col) => {
      if (col === statusCol) {
        const st = LABEL_TO_STATUS.get(String(v));
        return st ? { bg: STATUS_COLORS[st].bg, fg: STATUS_COLORS[st].fg, bold: true, center: true } : undefined;
      }
      if (typeof v === 'string' && /^https?:\/\//.test(v)) return { fg: 'FF2563EB' };
      return undefined;
    }
  });
  ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 2, showGridLines: false }];
  ws.getColumn(1).width = 20;
  return wb;
};

export const exportBookingsToExcel = async (bookings: BookingRecord[], companyName: string) => {
  const wb = await buildBookingWorkbook(bookings, companyName);
  await downloadWorkbook(wb, bookingExportFileName(companyName));
};
