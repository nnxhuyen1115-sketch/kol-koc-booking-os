import type { Candidate } from '../framework/core/schema';
import { CHART_COLORS, CHART_ROWS, addBanner, addTable, downloadWorkbook, newWorkbook, placeChart, sectionTitle, type ChartSpec } from '../utils/excelKit';
import { CAMPAIGN_EXPORT_COLUMNS, CHANNEL_VI, STATUS_VI, campaignExportFileName, campaignExportRows } from './campaignExport';

/** Màu ô và màu biểu đồ theo trạng thái ứng viên của campaign. */
const CAND_COLORS: Record<string, { bg: string; fg: string; solid: string }> = {
  pending: { bg: 'FFE2E8F0', fg: 'FF334155', solid: '#94a3b8' },
  contacted: { bg: 'FFE0F2FE', fg: 'FF075985', solid: '#0ea5e9' },
  replied: { bg: 'FFEDE9FE', fg: 'FF5B21B6', solid: '#8b5cf6' },
  confirmed: { bg: 'FFDCFCE7', fg: 'FF166534', solid: '#22c55e' },
  no_response: { bg: 'FFFEF3C7', fg: 'FF92400E', solid: '#f59e0b' },
  over_budget: { bg: 'FFFFEDD5', fg: 'FF9A3412', solid: '#f97316' },
  declined: { bg: 'FFFEE2E2', fg: 'FF991B1B', solid: '#ef4444' }
};
const ORDER = ['pending', 'contacted', 'replied', 'confirmed', 'no_response', 'over_budget', 'declined'];

export const campaignSummary = (candidates: Candidate[]) => {
  const list = candidates.filter((c) => c.approved);
  const byStatus = ORDER.map((k) => ({ key: k, label: STATUS_VI[k] ?? k, count: list.filter((c) => c.status === k).length }));
  const channels = ['zalo', 'gmail', 'tiktok'].map((k) => ({ label: CHANNEL_VI[k], count: list.filter((c) => c.contactChannel === k).length }));
  return {
    total: list.length,
    contacted: list.filter((c) => c.status !== 'pending').length,
    replied: list.filter((c) => ['replied', 'confirmed', 'over_budget', 'declined'].includes(c.status)).length,
    confirmed: list.filter((c) => c.status === 'confirmed').length,
    needHuman: list.filter((c) => c.needsHuman).length,
    byStatus,
    channels,
    quotes: list.filter((c) => (c.quotedPriceVnd ?? 0) > 0).sort((a, b) => (b.quotedPriceVnd ?? 0) - (a.quotedPriceVnd ?? 0)).slice(0, 8).map((c) => [c.creator.displayName, Math.round((c.quotedPriceVnd ?? 0) / 1000)] as [string, number])
  };
};

export const buildCampaignWorkbook = async (candidates: Candidate[], campaignName: string, targetConfirmed: number | null, now = new Date()) => {
  const sum = campaignSummary(candidates);
  const wb = await newWorkbook();
  const stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

  const ov = wb.addWorksheet('Tổng quan', { views: [{ showGridLines: false }] });
  addBanner(ov, `Booking campaign · ${campaignName}`, `Xuất ngày ${stamp} · ${sum.total} KOL/KOC đã duyệt`, 5);
  ov.getColumn(1).width = 42;
  [2, 3, 4, 5].forEach((c) => (ov.getColumn(c).width = 20));
  sectionTitle(ov, 4, 'Tiến độ booking', 5);
  const end = addTable(ov, ['Chỉ số', 'Giá trị'], [
    ['Đã duyệt', sum.total], ['Đã liên hệ', sum.contacted], ['Đã phản hồi', sum.replied], ['Đã đồng ý', sum.confirmed], ...(targetConfirmed ? [['Mục tiêu đồng ý', targetConfirmed] as [string, number]] : []), ['Cần người xử lý', sum.needHuman]
  ], { top: 5, dataBars: { 1: 'FF34D399' } });
  sectionTitle(ov, end + 2, 'Theo trạng thái', 5);
  addTable(ov, ['Trạng thái', 'Số người', 'Tỷ lệ'], sum.byStatus.map((x) => [x.label, x.count, sum.total ? x.count / sum.total : 0]), {
    top: end + 3,
    formats: { 2: '0%' },
    dataBars: { 1: 'FF7C3AED' },
    cellStyle: (_v, col, r) => (col === 0 ? { bg: CAND_COLORS[sum.byStatus[r].key].bg, fg: CAND_COLORS[sum.byStatus[r].key].fg, bold: true } : undefined)
  });

  const ch = wb.addWorksheet('Biểu đồ', { views: [{ showGridLines: false }] });
  for (let c = 1; c <= 16; c++) ch.getColumn(c).width = 13;
  addBanner(ch, 'Biểu đồ minh hoạ', `${campaignName} · ${stamp}`, 15);
  const funnel = [['Đã duyệt', sum.total], ['Đã liên hệ', sum.contacted], ['Đã phản hồi', sum.replied], ['Đồng ý', sum.confirmed]] as Array<[string, number]>;
  const specs: ChartSpec[] = [
    { kind: 'doughnut', title: 'Ứng viên theo trạng thái', labels: sum.byStatus.map((x) => x.label), values: sum.byStatus.map((x) => x.count), colors: sum.byStatus.map((x) => CAND_COLORS[x.key].solid) },
    { kind: 'bar', title: 'Phễu booking', labels: funnel.map((x) => x[0]), series: [{ name: 'Người', color: CHART_COLORS[0], values: funnel.map((x) => x[1]) }] },
    { kind: 'bar', title: 'Kênh liên hệ đã dùng', labels: sum.channels.map((x) => x.label), series: [{ name: 'Người', color: CHART_COLORS[2], values: sum.channels.map((x) => x.count) }] },
    { kind: 'bar', horizontal: true, title: 'Báo giá cao nhất (nghìn đồng)', labels: sum.quotes.map((x) => x[0]), series: [{ name: 'Nghìn đồng', color: CHART_COLORS[3], values: sum.quotes.map((x) => x[1]) }] }
  ];
  specs.forEach((spec, i) => placeChart(wb, ch, spec, (i % 2) * 7, 3 + Math.floor(i / 2) * CHART_ROWS));

  const ws = wb.addWorksheet('Booking', { views: [{ state: 'frozen', ySplit: 1, xSplit: 2, showGridLines: false }] });
  const rows = campaignExportRows(candidates).map((r) => CAMPAIGN_EXPORT_COLUMNS.map((c) => r[c]));
  const col = (name: (typeof CAMPAIGN_EXPORT_COLUMNS)[number]) => CAMPAIGN_EXPORT_COLUMNS.indexOf(name);
  const labelToKey = new Map(Object.entries(STATUS_VI).map(([k, v]) => [v, k]));
  addTable(ws, [...CAMPAIGN_EXPORT_COLUMNS], rows, {
    filter: true,
    formats: { [col('Followers')]: '#,##0', [col('Báo giá (VNĐ)')]: '#,##0' },
    dataBars: { [col('Báo giá (VNĐ)')]: 'FF34D399' },
    center: [0, col('Kênh liên hệ'), col('Số lần nhắc'), col('Cần xử lý')],
    cellStyle: (v, c) => {
      if (c === col('Trạng thái')) {
        const k = labelToKey.get(String(v));
        return k && CAND_COLORS[k] ? { bg: CAND_COLORS[k].bg, fg: CAND_COLORS[k].fg, bold: true, center: true } : undefined;
      }
      if (c === col('Cần xử lý') && v) return { bg: 'FFFEE2E2', fg: 'FF991B1B', bold: true, center: true };
      if (typeof v === 'string' && /^https?:\/\//.test(v)) return { fg: 'FF2563EB' };
      return undefined;
    }
  });
  ws.getColumn(col('Phản hồi gần nhất') + 1).width = 56;
  return wb;
};

export const exportCampaignExcel = async (candidates: Candidate[], campaignName: string, targetConfirmed: number | null) => {
  const wb = await buildCampaignWorkbook(candidates, campaignName, targetConfirmed);
  await downloadWorkbook(wb, campaignExportFileName(campaignName));
};
