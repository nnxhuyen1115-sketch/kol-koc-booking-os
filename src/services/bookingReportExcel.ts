import type { BookingRecord } from '../types';
import { BOOKING_STATUS_CONFIG } from '../data/mockBookingOperations';
import { tt } from '../i18n';
import { CHART_COLORS, CHART_ROWS, STATUS_COLORS, addBanner, addTable, downloadWorkbook, newWorkbook, placeChart, sectionTitle, type ChartSpec } from '../utils/excelKit';
import { buildReport, reportFileName, reportSheets, type BookingReport } from './bookingReport';

const PRIORITY_COLORS: Record<string, { bg: string; fg: string }> = {
  urgent: { bg: 'FFFEE2E2', fg: 'FF991B1B' },
  high: { bg: 'FFFEF3C7', fg: 'FF92400E' },
  normal: { bg: 'FFE2E8F0', fg: 'FF334155' }
};

/** Các biểu đồ của báo cáo (dùng chung cho Excel và Word). */
export const reportChartSpecs = (report: BookingReport): ChartSpec[] => {
  const grp = (rows: BookingReport['byOwner']) => rows.slice(0, 8);
  const groupChart = (title: string, rows: BookingReport['byOwner']): ChartSpec => ({
    kind: 'bar', horizontal: true, title, labels: grp(rows).map((g) => g.name),
    series: [
      { name: tt('Booking mới', 'New'), color: CHART_COLORS[0], values: grp(rows).map((g) => g.created) },
      { name: tt('Đã gửi hàng', 'Shipped'), color: CHART_COLORS[2], values: grp(rows).map((g) => g.shipped) },
      { name: tt('Đã Air', 'Aired'), color: CHART_COLORS[3], values: grp(rows).map((g) => g.aired) }
    ]
  });
  return [
    {
      kind: 'bar', title: tt('Kỳ này so với kỳ trước', 'This period vs previous'), labels: [tt('Booking mới', 'New'), tt('Đã gửi hàng', 'Shipped'), tt('Đã nhận hàng', 'Received'), tt('Đã Air', 'Aired')],
      series: [
        { name: report.previous.label, color: '#cbd5e1', values: [report.before.created, report.before.shipped, report.before.received, report.before.aired] },
        { name: report.period.label, color: CHART_COLORS[0], values: [report.now.created, report.now.shipped, report.now.received, report.now.aired] }
      ]
    },
    { kind: 'doughnut', title: tt('Việc tồn đọng theo mức ưu tiên', 'Open tasks by priority'), labels: [tt('Gấp', 'Urgent'), tt('Ưu tiên cao', 'High'), tt('Thường', 'Normal')], values: [report.open.urgent, report.open.high, report.open.normal], colors: ['#ef4444', '#f59e0b', '#94a3b8'] },
    groupChart(tt('Theo người phụ trách', 'By owner'), report.byOwner),
    groupChart(tt('Theo sản phẩm', 'By product'), report.byProduct),
    groupChart(tt('Theo campaign', 'By campaign'), report.byCampaign)
  ];
};

/** File Excel báo cáo booking: nội dung lấy từ reportSheets (đã test), thêm màu, thanh dữ liệu và biểu đồ. */
export const buildReportWorkbook = async (report: BookingReport, bookings: BookingRecord[], now = new Date()) => {
  const sheets = reportSheets(report, bookings, now);
  const [overview, owner, product, campaign, detail, tasks] = sheets;
  const wb = await newWorkbook();
  const stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

  // ---- Tổng quan
  const ov = wb.addWorksheet(overview.name.slice(0, 31), { views: [{ showGridLines: false }] });
  addBanner(ov, tt('Báo cáo booking', 'Booking report'), `${report.period.label} · ${tt('xuất ngày', 'exported')} ${stamp}`, 5);
  ov.getColumn(1).width = 60;
  [2, 3, 4, 5].forEach((c) => (ov.getColumn(c).width = 26));
  sectionTitle(ov, 4, tt('Kết quả trong kỳ', 'Results this period'), 5);
  const kpiRows = overview.rows.slice(4, 9) as Array<[string, number, number, number]>;
  const kpiEnd = addTable(ov, [tt('Chỉ số', 'Metric'), report.period.label, report.previous.label, tt('Chênh lệch', 'Change')], kpiRows, {
    top: 5,
    formats: { 1: '#,##0', 2: '#,##0', 3: '+#,##0;-#,##0;0' },
    dataBars: { 1: 'FFFB7185' },
    center: [1, 2, 3],
    cellStyle: (_v, col) => (col === 3 ? { bold: true } : undefined)
  });
  ov.addConditionalFormatting({
    ref: `D6:D${kpiEnd}`,
    rules: [
      { type: 'cellIs', operator: 'greaterThan', formulae: [0], priority: 2, style: { font: { bold: true, color: { argb: 'FF15803D' } } } },
      { type: 'cellIs', operator: 'lessThan', formulae: [0], priority: 3, style: { font: { bold: true, color: { argb: 'FFB91C1C' } } } }
    ]
  });
  const openTop = kpiEnd + 2;
  sectionTitle(ov, openTop, tt('Việc tồn đọng hiện tại', 'Open tasks now'), 5);
  const openEnd = addTable(ov, [tt('Mức ưu tiên', 'Priority'), tt('Số việc', 'Tasks')], [
    [tt('Gấp', 'Urgent'), report.open.urgent], [tt('Ưu tiên cao', 'High'), report.open.high], [tt('Thường', 'Normal'), report.open.normal], [tt('Tổng', 'Total'), report.open.total]
  ], {
    top: openTop + 1,
    dataBars: { 1: 'FFF59E0B' },
    cellStyle: (_v, col, r) => (col === 0 ? { ...([PRIORITY_COLORS.urgent, PRIORITY_COLORS.high, PRIORITY_COLORS.normal][r] ?? { bg: 'FFFFE4E6', fg: 'FF9F1239' }), bold: true } : undefined)
  });
  const noteTop = openEnd + 2;
  sectionTitle(ov, noteTop, tt('Nhận xét', 'Notes'), 5);
  report.insights.forEach((s, i) => {
    ov.mergeCells(noteTop + 1 + i, 1, noteTop + 1 + i, 5);
    const c = ov.getCell(noteTop + 1 + i, 1);
    c.value = `•  ${s}`;
    c.alignment = { wrapText: true, vertical: 'top', indent: 1 };
    c.font = { name: 'Arial', size: 13, color: { argb: 'FF1E293B' } };
    ov.getRow(noteTop + 1 + i).height = Math.max(30, Math.ceil(s.length / 85) * 24);
  });

  // ---- Biểu đồ
  const ch = wb.addWorksheet(tt('Biểu đồ', 'Charts'), { views: [{ showGridLines: false }] });
  for (let c = 1; c <= 16; c++) ch.getColumn(c).width = 13;
  addBanner(ch, tt('Biểu đồ minh hoạ', 'Charts'), `${report.period.label} · ${tt('xuất ngày', 'exported')} ${stamp}`, 15);
  const specs = reportChartSpecs(report);
  specs.forEach((spec, i) => placeChart(wb, ch, spec, (i % 2) * 7, 3 + Math.floor(i / 2) * CHART_ROWS));

  // ---- Theo người phụ trách / sản phẩm / campaign
  for (const sh of [owner, product, campaign]) {
    const ws = wb.addWorksheet(sh.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1, showGridLines: false }] });
    addTable(ws, sh.rows[0].map(String), sh.rows.slice(1), { dataBars: { 1: 'FFFB7185', 2: 'FF38BDF8', 3: 'FF34D399' }, center: [1, 2, 3], filter: true });
    ws.getColumn(1).width = Math.max(ws.getColumn(1).width ?? 0, 34);
  }

  // ---- Chi tiết booking
  const labelOf = (k: unknown) => BOOKING_STATUS_CONFIG[k as keyof typeof BOOKING_STATUS_CONFIG]?.label ?? String(k);
  const statusKeys = new Map(Object.entries(BOOKING_STATUS_CONFIG).map(([k, v]) => [v.label, k]));
  const dw = wb.addWorksheet(detail.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1, xSplit: 2, showGridLines: false }] });
  addTable(dw, detail.rows[0].map(String), detail.rows.slice(1).map((r) => r.map((v, i) => (i === 5 ? labelOf(v) : v))), {
    filter: true,
    center: [0, 6, 7, 8, 9, 10],
    cellStyle: (v, col) => {
      if (col === 5) {
        const k = statusKeys.get(String(v));
        return k ? { bg: STATUS_COLORS[k].bg, fg: STATUS_COLORS[k].fg, bold: true, center: true } : undefined;
      }
      return typeof v === 'string' && /^https?:\/\//.test(v) ? { fg: 'FF2563EB' } : undefined;
    }
  });

  // ---- Việc tồn đọng
  const tw = wb.addWorksheet(tasks.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1, showGridLines: false }] });
  const prio = [tt('Gấp', 'Urgent'), tt('Cao', 'High'), tt('Thường', 'Normal')];
  addTable(tw, tasks.rows[0].map(String), tasks.rows.slice(1), {
    filter: true,
    center: [0],
    cellStyle: (v, col) => {
      if (col !== 0) return undefined;
      const k = (['urgent', 'high', 'normal'] as const)[prio.indexOf(String(v))];
      return k ? { ...PRIORITY_COLORS[k], bold: true, center: true } : undefined;
    }
  });
  return wb;
};

export const exportReportExcel = async (report: BookingReport, bookings: BookingRecord[]) => {
  const wb = await buildReportWorkbook(report, bookings, new Date());
  await downloadWorkbook(wb, reportFileName(report.period));
  return reportFileName(report.period);
};

export { buildReport };
