import {
  AlignmentType, BorderStyle, Document, Footer, ImageRun, Packer, Paragraph, PageNumber, ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun, VerticalAlign, WidthType
} from 'docx';
import type { BookingRecord } from '../types';
import { tt } from '../i18n';
import { CHART_H, CHART_W, renderChartPng } from '../utils/excelKit';
import { reportFileName, type BookingReport } from './bookingReport';
import { reportChartSpecs } from './bookingReportExcel';

/**
 * Báo cáo booking dạng Word (.docx): A4 dọc, lề 2cm, chữ Arial cỡ lớn dễ đọc, bảng có màu, biểu đồ, nhận xét.
 * Dùng cùng số liệu với bản Excel (buildReport), nên hai file luôn khớp nhau.
 */

const BRAND = 'E11D48';
const BRAND_DARK = '9F1239';
const BRAND_SOFT = 'FFF1F2';
const INK = '1E293B';
const CONTENT_W = 9638; // A4 trừ lề 2cm hai bên, đơn vị twip
const FONT = 'Arial';

const PRIORITY: Record<string, { fill: string; color: string }> = {
  urgent: { fill: 'FEE2E2', color: '991B1B' },
  high: { fill: 'FEF3C7', color: '92400E' },
  normal: { fill: 'E2E8F0', color: '334155' }
};

const run = (text: string, o: { size?: number; bold?: boolean; color?: string } = {}) => new TextRun({ text, font: FONT, size: o.size ?? 24, bold: o.bold, color: o.color ?? INK });

const para = (text: string, o: { size?: number; bold?: boolean; color?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; before?: number; after?: number } = {}) =>
  new Paragraph({ alignment: o.align ?? AlignmentType.LEFT, spacing: { before: o.before ?? 0, after: o.after ?? 120, line: 300 }, children: [run(text, o)] });

const heading = (text: string) =>
  new Paragraph({
    spacing: { before: 360, after: 160 },
    keepNext: true,
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BRAND, space: 4 } },
    children: [run(text, { size: 32, bold: true, color: BRAND_DARK })]
  });

const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const LINE = { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' };

interface Col { w: number; center?: boolean }
const cell = (text: string, col: Col, o: { head?: boolean; fill?: string; color?: string; bold?: boolean; zebra?: boolean } = {}) =>
  new TableCell({
    width: { size: col.w, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    borders: { top: LINE, bottom: LINE, left: o.head ? { style: BorderStyle.SINGLE, size: 4, color: BRAND_DARK } : LINE, right: o.head ? { style: BorderStyle.SINGLE, size: 4, color: BRAND_DARK } : LINE },
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: o.head ? BRAND : o.fill ?? (o.zebra ? BRAND_SOFT : 'FFFFFF') },
    children: [new Paragraph({ alignment: col.center || o.head ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { line: 276 }, children: [run(text, { size: o.head ? 24 : 22, bold: o.head || o.bold, color: o.head ? 'FFFFFF' : o.color })] })]
  });

/** Bảng có tiêu đề màu, dòng xen kẽ; `rel` là tỷ lệ độ rộng các cột. */
const table = (headers: string[], rows: string[][], rel: number[], o: { center?: number[]; style?: (v: string, c: number, r: number) => { fill?: string; color?: string; bold?: boolean } | undefined } = {}) => {
  const sum = rel.reduce((a, b) => a + b, 0);
  const cols: Col[] = rel.map((r, i) => ({ w: Math.floor((CONTENT_W * r) / sum), center: o.center?.includes(i) }));
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: cols.map((c) => c.w),
    layout: TableLayoutType.FIXED,
    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: LINE, insideVertical: LINE },
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) => cell(h, cols[i], { head: true })) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((v, ci) => cell(v, cols[ci], { zebra: ri % 2 === 1, ...o.style?.(v, ci, ri) })) }))
    ]
  });
};

const spacer = () => new Paragraph({ spacing: { after: 80 }, children: [] });

const pngBytes = (b64: string) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export const buildReportDoc = (report: BookingReport, bookings: BookingRecord[], companyName: string, now = new Date()): Document => {
  void bookings;
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  const kind = report.period.kind === 'week' ? tt('TUẦN', 'WEEKLY') : tt('THÁNG', 'MONTHLY');
  const body: Array<Paragraph | Table> = [];

  // ---- đầu trang báo cáo
  body.push(
    new Paragraph({ spacing: { after: 60 }, children: [run('CREATOR FLOW', { size: 22, bold: true, color: BRAND })] }),
    new Paragraph({ spacing: { after: 80 }, children: [run(`${tt('BÁO CÁO BOOKING', 'BOOKING REPORT')} ${kind}`, { size: 52, bold: true, color: BRAND_DARK })] }),
    new Paragraph({ spacing: { after: 40 }, children: [run(report.period.label, { size: 30, bold: true })] }),
    new Paragraph({ spacing: { after: 240 }, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: BRAND, space: 8 } }, children: [run(`${companyName}  ·  ${tt('Xuất ngày', 'Exported')} ${stamp}`, { size: 22, color: '64748B' })] })
  );

  // ---- 1. kết quả
  body.push(heading(tt('1. Kết quả trong kỳ', '1. Results this period')));
  const kpi: Array<[string, number, number]> = [
    [tt('Booking mới', 'New bookings'), report.now.created, report.before.created],
    [tt('Đã gửi hàng', 'Shipped'), report.now.shipped, report.before.shipped],
    [tt('KOC đã nhận hàng', 'Received'), report.now.received, report.before.received],
    [tt('Đã Air', 'Aired'), report.now.aired, report.before.aired],
    [tt('Đơn KOC sau 15 ngày', 'Creator orders (15 days)'), report.now.orders, report.before.orders]
  ];
  body.push(
    table([tt('Chỉ số', 'Metric'), report.period.label, report.previous.label, tt('Chênh lệch', 'Change')], kpi.map(([n, a, b]) => [n, String(a), String(b), signed(a - b)]), [4.2, 2.4, 2.4, 1.8], {
      center: [1, 2, 3],
      style: (v, c) => (c === 3 ? { bold: true, color: v.startsWith('+') ? '15803D' : v.startsWith('-') ? 'B91C1C' : '475569' } : undefined)
    }),
    spacer()
  );

  // ---- 2. nhận xét
  body.push(heading(tt('2. Nhận xét', '2. Notes')));
  for (const s of report.insights) {
    body.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 100, line: 312 }, children: [run(s, { size: 24 })] }));
  }

  // ---- 3. việc tồn đọng
  body.push(heading(tt('3. Việc tồn đọng hiện tại', '3. Open tasks')));
  body.push(
    table([tt('Mức ưu tiên', 'Priority'), tt('Số việc', 'Tasks')], [[tt('Gấp', 'Urgent'), String(report.open.urgent)], [tt('Ưu tiên cao', 'High'), String(report.open.high)], [tt('Thường', 'Normal'), String(report.open.normal)], [tt('Tổng', 'Total'), String(report.open.total)]], [6, 3], {
      center: [1],
      style: (_v, c, r) => (c === 0 ? { ...([PRIORITY.urgent, PRIORITY.high, PRIORITY.normal][r] ?? { fill: BRAND_SOFT, color: BRAND_DARK }), bold: true } : undefined)
    }),
    spacer()
  );
  const top = report.tasks.slice(0, 12);
  if (top.length) {
    body.push(para(tt(`Các việc cần xử lý trước (${top.length}/${report.tasks.length}):`, `Top tasks (${top.length}/${report.tasks.length}):`), { bold: true, after: 100 }));
    const label = (p: string) => (p === 'urgent' ? tt('Gấp', 'Urgent') : p === 'high' ? tt('Cao', 'High') : tt('Thường', 'Normal'));
    body.push(
      table([tt('Ưu tiên', 'Priority'), 'Creator', tt('Việc cần làm', 'Task'), tt('Tình trạng', 'Status'), 'PIC'], top.map((t) => [label(t.priority), t.creator, t.title, t.meta, t.owner]), [1.4, 2.6, 3.2, 2, 1.4], {
        center: [0],
        style: (v, c) => {
          if (c !== 0) return undefined;
          const k = ['urgent', 'high', 'normal'].find((x) => label(x) === v);
          return k ? { ...PRIORITY[k], bold: true } : undefined;
        }
      }),
      spacer()
    );
  }

  // ---- 4. biểu đồ
  const imgs = reportChartSpecs(report).map((spec) => renderChartPng(spec)).filter((x): x is string => Boolean(x));
  if (imgs.length) {
    body.push(heading(tt('4. Biểu đồ minh hoạ', '4. Charts')));
    const w = 600;
    const h = Math.round((w * CHART_H) / CHART_W);
    imgs.forEach((b64) => {
      body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 160 }, keepNext: false, children: [new ImageRun({ type: 'png', data: pngBytes(b64), transformation: { width: w, height: h }, altText: { name: 'Biểu đồ', title: 'Biểu đồ', description: 'Biểu đồ báo cáo booking' } })] }));
    });
  }

  // ---- 5. chi tiết theo nhóm
  body.push(heading(imgs.length ? tt('5. Chi tiết theo nhóm', '5. Breakdown') : tt('4. Chi tiết theo nhóm', '4. Breakdown')));
  const groups: Array<[string, string, BookingReport['byOwner']]> = [
    [tt('Theo người phụ trách', 'By owner'), tt('Người phụ trách', 'Owner'), report.byOwner],
    [tt('Theo sản phẩm', 'By product'), tt('Sản phẩm', 'Product'), report.byProduct],
    [tt('Theo campaign', 'By campaign'), 'Campaign', report.byCampaign]
  ];
  for (const [title, head, rows] of groups) {
    body.push(para(title, { bold: true, size: 26, color: BRAND_DARK, before: 160, after: 100 }));
    body.push(
      rows.length
        ? table([head, tt('Booking mới', 'New'), tt('Đã gửi hàng', 'Shipped'), tt('Đã Air', 'Aired')], rows.map((g) => [g.name, String(g.created), String(g.shipped), String(g.aired)]), [4.6, 1.8, 1.8, 1.8], { center: [1, 2, 3] })
        : para(tt('Chưa có dữ liệu trong kỳ này.', 'No data in this period.'), { color: '64748B' }),
      spacer()
    );
  }

  return new Document({
    creator: 'Creator Flow',
    title: `${tt('Báo cáo booking', 'Booking report')} ${report.period.label}`,
    styles: { default: { document: { run: { font: FONT, size: 24, color: INK } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134, header: 567, footer: 567 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [run(`Creator Flow · ${companyName} · ${tt('Trang', 'Page')} `, { size: 18, color: '94A3B8' }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18, color: '94A3B8' }), run(' / ', { size: 18, color: '94A3B8' }), new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 18, color: '94A3B8' })]
              })
            ]
          })
        },
        children: body
      }
    ]
  });
};

export const reportDocFileName = (r: BookingReport) => reportFileName(r.period).replace(/\.xlsx$/, '.docx');

export const reportDocBlob = (report: BookingReport, bookings: BookingRecord[], companyName: string, now = new Date()) => Packer.toBlob(buildReportDoc(report, bookings, companyName, now));

export const exportReportDoc = async (report: BookingReport, bookings: BookingRecord[], companyName: string) => {
  const blob = await reportDocBlob(report, bookings, companyName);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = reportDocFileName(report);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return reportDocFileName(report);
};
