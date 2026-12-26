import type { Workbook, Worksheet, Cell, Fill, Borders } from 'exceljs';

/**
 * Bộ công cụ làm file Excel đẹp: bảng có màu, thanh dữ liệu, biểu đồ.
 * Biểu đồ được vẽ bằng canvas của trình duyệt rồi nhúng vào file dưới dạng hình; ngoài trình duyệt (khi chạy test)
 * `renderChartPng` trả null và file vẫn được tạo, chỉ thiếu hình.
 */

export const PALETTE = {
  brand: 'FFE11D48',
  brandDark: 'FF9F1239',
  brandSoft: 'FFFFF1F2',
  ink: 'FF1E293B',
  muted: 'FF64748B',
  line: 'FFFECDD3',
  lineSoft: 'FFE2E8F0',
  white: 'FFFFFFFF',
  good: 'FF16A34A',
  bad: 'FFDC2626'
};

/** Màu nhấn dùng cho biểu đồ, hex dạng #rrggbb. */
export const CHART_COLORS = ['#e11d48', '#7c3aed', '#0284c7', '#059669', '#f59e0b', '#ec4899', '#14b8a6', '#6366f1', '#f97316', '#64748b'];

/** Màu theo trạng thái booking: nền nhạt + chữ đậm (cho ô) và màu đặc (cho biểu đồ). */
export const STATUS_COLORS: Record<string, { bg: string; fg: string; solid: string }> = {
  'Accepted': { bg: 'FFE0E7FF', fg: 'FF3730A3', solid: '#6366f1' },
  'Shipping Pending': { bg: 'FFFEF3C7', fg: 'FF92400E', solid: '#f59e0b' },
  'In Transit': { bg: 'FFE0F2FE', fg: 'FF075985', solid: '#0ea5e9' },
  'Delivered': { bg: 'FFCCFBF1', fg: 'FF115E59', solid: '#14b8a6' },
  'Waiting Content': { bg: 'FFFFEDD5', fg: 'FF9A3412', solid: '#f97316' },
  'Waiting Leader Approval': { bg: 'FFEDE9FE', fg: 'FF5B21B6', solid: '#8b5cf6' },
  'Ready to Air': { bg: 'FFFCE7F3', fg: 'FF9D174D', solid: '#ec4899' },
  'Posted': { bg: 'FFDCFCE7', fg: 'FF166534', solid: '#22c55e' },
  'Completed': { bg: 'FFD1FAE5', fg: 'FF065F46', solid: '#059669' }
};

const solid = (argb: string): Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = (argb: string) => ({ style: 'thin' as const, color: { argb } });
const box = (argb: string): Partial<Borders> => ({ top: thin(argb), left: thin(argb), bottom: thin(argb), right: thin(argb) });

/** Cài trang in: A4 ngang, vừa chiều rộng, lề đều, căn giữa, có số trang ở chân. */
export const setupPage = (ws: Worksheet, opts: { repeatRow?: number } = {}) => {
  ws.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    ...(opts.repeatRow ? { printTitlesRow: `${opts.repeatRow}:${opts.repeatRow}` } : {})
  };
  ws.headerFooter = { oddFooter: '&L&8Creator Flow&C&8Trang &P / &N&R&8&D' };
};

export const newWorkbook = async (): Promise<Workbook> => {
  const ExcelJS = await import('exceljs');
  const wb = new (ExcelJS.default?.Workbook ?? ExcelJS.Workbook)();
  wb.creator = 'Creator Flow';
  wb.created = new Date();
  return wb;
};

/** Dải tiêu đề màu thương hiệu ở đầu sheet. */
export const addBanner = (ws: Worksheet, title: string, subtitle: string, lastCol: number) => {
  ws.mergeCells(1, 1, 1, lastCol);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: 'Arial', size: 26, bold: true, color: { argb: PALETTE.white } };
  t.fill = solid(PALETTE.brand);
  t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 48;
  ws.mergeCells(2, 1, 2, lastCol);
  const s = ws.getCell(2, 1);
  s.value = subtitle;
  s.font = { name: 'Arial', size: 14, color: { argb: PALETTE.brandDark } };
  s.fill = solid(PALETTE.brandSoft);
  s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 28;
  setupPage(ws);
};

export const sectionTitle = (ws: Worksheet, row: number, text: string, lastCol: number) => {
  ws.mergeCells(row, 1, row, lastCol);
  const c = ws.getCell(row, 1);
  c.value = text;
  c.font = { name: 'Arial', size: 17, bold: true, color: { argb: PALETTE.brandDark } };
  c.border = { bottom: { style: 'medium', color: { argb: PALETTE.brand } } };
  c.alignment = { vertical: 'middle' };
  ws.getRow(row).height = 32;
};

export interface TableOptions {
  /** Hàng bắt đầu của dòng tiêu đề (mặc định 1). */
  top?: number;
  /** Cột bắt đầu (mặc định 1). */
  left?: number;
  /** Định dạng số theo chỉ số cột (0-based), ví dụ { 2: '#,##0' }. */
  formats?: Record<number, string>;
  /** Cột (0-based) hiện thanh dữ liệu màu. */
  dataBars?: Record<number, string>;
  /** Tuỳ chỉnh từng ô: trả về kiểu muốn ghi đè. */
  cellStyle?: (value: string | number, col: number, row: number) => { bg?: string; fg?: string; bold?: boolean; center?: boolean } | undefined;
  /** Cột căn giữa (0-based). */
  center?: number[];
  maxWidth?: number;
  freeze?: boolean;
  filter?: boolean;
}

/** Ghi một bảng có tiêu đề màu, kẻ ô, dòng xen kẽ. Trả về hàng cuối cùng của bảng. */
export const addTable = (ws: Worksheet, headers: string[], rows: Array<Array<string | number>>, o: TableOptions = {}): number => {
  const top = o.top ?? 1;
  const left = o.left ?? 1;
  const head = ws.getRow(top);
  headers.forEach((h, i) => {
    const c = head.getCell(left + i);
    c.value = h;
    c.font = { name: 'Arial', size: 14, bold: true, color: { argb: PALETTE.white } };
    c.fill = solid(PALETTE.brand);
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = box(PALETTE.brandDark);
  });
  head.height = 38;
  rows.forEach((r, ri) => {
    const row = ws.getRow(top + 1 + ri);
    r.forEach((v, ci) => {
      const c: Cell = row.getCell(left + ci);
      c.value = v === '' ? null : v;
      const extra = o.cellStyle?.(v, ci, ri);
      c.font = { name: 'Arial', size: 13, color: { argb: extra?.fg ?? PALETTE.ink }, bold: extra?.bold };
      c.fill = solid(extra?.bg ?? (ri % 2 ? PALETTE.brandSoft : PALETTE.white));
      c.border = box(PALETTE.lineSoft);
      const mid = extra?.center || o.center?.includes(ci) || typeof v === 'number';
      c.alignment = { vertical: 'middle', horizontal: mid ? 'center' : 'left', indent: mid ? 0 : 1, wrapText: false };
      if (o.formats?.[ci]) c.numFmt = o.formats[ci];
    });
    row.height = 28;
  });
  const widths = headers.map((h, i) => {
    let w = Math.ceil(String(h).length * 1.45) + 5;
    for (const r of rows) w = Math.max(w, Math.min(o.maxWidth ?? 52, Math.ceil(String(r[i] ?? '').length * 1.3) + 5));
    return Math.max(w, 13);
  });
  widths.forEach((w, i) => {
    const col = ws.getColumn(left + i);
    col.width = Math.max(col.width ?? 0, w);
  });
  const last = top + rows.length;
  for (const [ci, color] of Object.entries(o.dataBars ?? {})) {
    if (!rows.length) continue;
    const letter = ws.getColumn(left + Number(ci)).letter;
    ws.addConditionalFormatting({
      ref: `${letter}${top + 1}:${letter}${last}`,
      rules: [{ type: 'dataBar', priority: 1, gradient: true, showValue: true, minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: color } } as never]
    });
  }
  setupPage(ws, { repeatRow: top });
  if (o.freeze) ws.views = [{ state: 'frozen', ySplit: top, xSplit: 0, showGridLines: false }];
  if (o.filter && rows.length) ws.autoFilter = { from: { row: top, column: left }, to: { row: last, column: left + headers.length - 1 } };
  return last;
};

// ---------------------------------------------------------------- biểu đồ

export interface ChartSeries { name: string; color: string; values: number[] }
export type ChartSpec =
  | { kind: 'bar'; title: string; labels: string[]; series: ChartSeries[]; horizontal?: boolean }
  | { kind: 'doughnut'; title: string; labels: string[]; values: number[]; colors: string[] }
  | { kind: 'line'; title: string; labels: string[]; series: ChartSeries[] };

export const CHART_W = 640;
export const CHART_H = 360;

/** Giá trị lớn nhất của trục sao cho 4 vạch chia đều ra số nguyên đẹp (0, 3, 6, 9, 12…). */
const niceMax = (v: number) => {
  const step = Math.max(1, Math.ceil(v / 4));
  const p = 10 ** Math.floor(Math.log10(step));
  const n = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((x) => x >= step && Number.isInteger(x)) ?? step;
  return n * 4;
};

const ellipsize = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
  if (ctx.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
};

/** Vẽ biểu đồ ra PNG (base64, không kèm tiền tố). Trả null nếu môi trường không có canvas. */
export const renderChartPng = (spec: ChartSpec): string | null => {
  if (typeof document === 'undefined') return null;
  const scale = 2;
  const cv = document.createElement('canvas');
  cv.width = CHART_W * scale;
  cv.height = CHART_H * scale;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  const W = CHART_W;
  const H = CHART_H;
  const font = (size: number, weight = 400) => `${weight} ${size}px Arial, Helvetica, sans-serif`;

  // nền + khung bo góc
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff7f8';
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 16);
  ctx.fill();
  ctx.strokeStyle = '#fecdd3';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#9f1239';
  ctx.font = font(21, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ellipsize(ctx, spec.title, W - 48), 24, 38);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(24, 47, 52, 4);

  const empty = (spec.kind === 'doughnut' ? spec.values : spec.series.flatMap((s) => s.values)).every((v) => !v);
  if (empty) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = font(17);
    ctx.textAlign = 'center';
    ctx.fillText('Chưa có dữ liệu', W / 2, H / 2 + 24);
    return cv.toDataURL('image/png').split(',')[1];
  }

  if (spec.kind === 'doughnut') {
    const total = spec.values.reduce((a, b) => a + b, 0);
    const cx = 170;
    const cy = 200;
    const R = 100;
    const r = 60;
    let a0 = -Math.PI / 2;
    spec.values.forEach((v, i) => {
      if (!v) return;
      const a1 = a0 + (v / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, a0, a1);
      ctx.arc(cx, cy, r, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = spec.colors[i % spec.colors.length];
      ctx.fill();
      ctx.strokeStyle = '#fff7f8';
      ctx.lineWidth = 3;
      ctx.stroke();
      a0 = a1;
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1e293b';
    ctx.font = font(38, 700);
    ctx.fillText(String(total), cx, cy + 8);
    ctx.fillStyle = '#64748b';
    ctx.font = font(15);
    ctx.fillText('tổng', cx, cy + 30);
    ctx.textAlign = 'left';
    const rows = spec.labels.map((l, i) => ({ l, v: spec.values[i], c: spec.colors[i % spec.colors.length] })).filter((x) => x.v > 0);
    const step = Math.min(32, 244 / Math.max(rows.length, 1));
    const y0 = 76 + (244 - step * rows.length) / 2;
    rows.forEach((x, i) => {
      const y = y0 + i * step + step / 2;
      ctx.fillStyle = x.c;
      ctx.beginPath();
      ctx.roundRect(304, y - 9, 18, 18, 4);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.font = font(16);
      ctx.fillText(ellipsize(ctx, x.l, 156), 332, y + 5.5);
      ctx.textAlign = 'right';
      ctx.font = font(16, 700);
      ctx.fillText(`${x.v} · ${Math.round((x.v / total) * 100)}%`, W - 24, y + 5.5);
      ctx.textAlign = 'left';
    });
    return cv.toDataURL('image/png').split(',')[1];
  }

  const series = spec.series;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values), 1));
  const legendY = 72;
  if (series.length > 1) {
    let lx = 24;
    ctx.font = font(15);
    series.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.roundRect(lx, legendY - 11, 14, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.fillText(ellipsize(ctx, s.name, 230), lx + 20, legendY + 1);
      lx += 34 + Math.min(230, ctx.measureText(s.name).width);
    });
  }

  if (spec.kind === 'bar' && spec.horizontal) {
    const left = 172;
    const right = W - 60;
    const top = series.length > 1 ? 90 : 72;
    const bottom = H - 30;
    const n = spec.labels.length;
    const slot = (bottom - top) / Math.max(n, 1);
    const bh = Math.min(28, (slot * 0.74) / series.length);
    ctx.font = font(14);
    for (let g = 0; g <= 4; g++) {
      const x = left + ((right - left) * g) / 4;
      ctx.strokeStyle = '#fde2e6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, top - 4);
      ctx.lineTo(x, bottom);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.round((max * g) / 4)), x, H - 10);
    }
    spec.labels.forEach((label, i) => {
      const cy = top + slot * i + slot / 2;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = font(15);
      ctx.fillText(ellipsize(ctx, label, 150), left - 10, cy + 5);
      series.forEach((s, si) => {
        const w = ((right - left) * s.values[i]) / max;
        const y = cy - (bh * series.length) / 2 + si * bh;
        const grad = ctx.createLinearGradient(left, 0, left + Math.max(w, 1), 0);
        grad.addColorStop(0, s.color + 'aa');
        grad.addColorStop(1, s.color);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(left, y, Math.max(w, 2), bh - 3, [0, 6, 6, 0]);
        ctx.fill();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#1e293b';
        ctx.font = font(15, 700);
        ctx.fillText(String(s.values[i]), left + w + 8, y + bh / 2 + 3);
      });
    });
    return cv.toDataURL('image/png').split(',')[1];
  }

  // cột đứng + đường dùng chung khung toạ độ
  const left = 54;
  const right = W - 24;
  const top = series.length > 1 ? 96 : 76;
  const bottom = H - 50;
  ctx.font = font(14);
  for (let g = 0; g <= 4; g++) {
    const y = bottom - ((bottom - top) * g) / 4;
    ctx.strokeStyle = g === 0 ? '#cbd5e1' : '#fde2e6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round((max * g) / 4)), left - 10, y + 5);
  }
  const n = spec.labels.length;
  const slot = (right - left) / Math.max(n, 1);
  const labelEvery = Math.ceil(n / 8);
  spec.labels.forEach((label, i) => {
    if (i % labelEvery) return;
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.font = font(14);
    ctx.fillText(ellipsize(ctx, label, slot * labelEvery - 6), left + slot * i + slot / 2, bottom + 24);
  });

  if (spec.kind === 'bar') {
    const bw = Math.min(46, (slot * 0.72) / series.length);
    series.forEach((s, si) => {
      s.values.forEach((v, i) => {
        const h = ((bottom - top) * v) / max;
        const x = left + slot * i + slot / 2 - (bw * series.length) / 2 + si * bw;
        const grad = ctx.createLinearGradient(0, bottom - h, 0, bottom);
        grad.addColorStop(0, s.color);
        grad.addColorStop(1, s.color + '99');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + 1, bottom - h, bw - 2, Math.max(h, 2), [6, 6, 0, 0]);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'center';
        ctx.font = font(15, 700);
        ctx.fillText(String(v), x + bw / 2, bottom - h - 7);
      });
    });
  } else {
    series.forEach((s, si) => {
      const pts = s.values.map((v, i) => [left + slot * i + slot / 2, bottom - ((bottom - top) * v) / max] as const);
      if (si === 0 && pts.length > 1) {
        const area = ctx.createLinearGradient(0, top, 0, bottom);
        area.addColorStop(0, s.color + '44');
        area.addColorStop(1, s.color + '00');
        ctx.beginPath();
        ctx.moveTo(pts[0][0], bottom);
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.lineTo(pts[pts.length - 1][0], bottom);
        ctx.closePath();
        ctx.fillStyle = area;
        ctx.fill();
      }
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.stroke();
      pts.forEach(([x, y], i) => {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (s.values[i] > 0 && n <= 14) {
          ctx.fillStyle = '#1e293b';
          ctx.font = font(14, 700);
          ctx.textAlign = 'center';
          ctx.fillText(String(s.values[i]), x, y - 11);
        }
      });
    });
  }
  return cv.toDataURL('image/png').split(',')[1];
};

/** Nhúng biểu đồ vào sheet tại ô (col, row) 0-based; bỏ qua nếu không vẽ được hình. */
export const placeChart = (wb: Workbook, ws: Worksheet, spec: ChartSpec, col: number, row: number): boolean => {
  const png = renderChartPng(spec);
  if (!png) return false;
  const id = wb.addImage({ base64: png, extension: 'png' });
  ws.addImage(id, { tl: { col, row }, ext: { width: CHART_W, height: CHART_H } });
  return true;
};

/** Số hàng sheet mà một biểu đồ chiếm (mỗi hàng ~21px). */
export const CHART_ROWS = Math.ceil(CHART_H / 20) + 2;

export const downloadWorkbook = async (wb: Workbook, fileName: string) => {
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
