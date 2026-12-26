import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, ClipboardCheck, DollarSign, PackageCheck, Percent, ShoppingCart, Truck, Users, Video } from 'lucide-react';
import { BookingRecord, Company } from '../types';
import { KPICard } from '../components/common/KPICard';
import { getCanonicalProductName } from '../utils/productColorCoding';

interface AnalyticsPageProps { activeCompany: Company; bookings: BookingRecord[]; }
type Range = '7D' | '30D' | '90D' | 'Năm nay';

const hasValue = (value: unknown) => String(value ?? '').trim().length > 0;
const normalize = (value: unknown) => String(value ?? '').trim().toLocaleLowerCase('vi-VN');
const dateFromValue = (value: unknown): Date | null => {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const vn = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (vn) { const year = vn[3].length === 2 ? `20${vn[3]}` : vn[3]; const result = new Date(Number(year), Number(vn[2]) - 1, Number(vn[1])); return Number.isNaN(result.getTime()) ? null : result; }
  const result = new Date(raw); return Number.isNaN(result.getTime()) ? null : result;
};
const recordDate = (record: BookingRecord) => dateFromValue(record.firstContactDate) || dateFromValue(record.castingDate) || dateFromValue(record.createdAt);
const isAir = (record: BookingRecord) => hasValue(record.publishedContentUrl) || hasValue(record.actualPostDate);
const isApproved = (record: BookingRecord) => ['đã duyệt', 'duyệt', 'approved', 'approve'].some((status) => normalize(record.leaderApproval || record.leaderConfirmation || record.leaderStatus).includes(status));
const BAR = ['from-slate-500 to-slate-300', 'from-blue-600 to-sky-400', 'from-emerald-600 to-emerald-400', 'from-violet-600 to-fuchsia-400', 'from-amber-500 to-orange-400', 'from-rose-600 to-pink-400'];
const percent = (value: number, total: number) => total ? `${Math.round((value / total) * 100)}%` : '0%';

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ activeCompany, bookings }) => {
  const [timeRange, setTimeRange] = useState<Range>('30D');
  const { filteredBookings, rangeLabel } = useMemo(() => {
    const now = new Date(); const start = new Date(now);
    if (timeRange === 'Năm nay') start.setMonth(0, 1); else start.setDate(now.getDate() - Number(timeRange.replace('D', '')));
    start.setHours(0, 0, 0, 0);
    if (!bookings.some(recordDate)) return { filteredBookings: bookings, rangeLabel: 'Toàn bộ dữ liệu (chưa có ngày hợp lệ để lọc)' };
    return { filteredBookings: bookings.filter((record) => { const date = recordDate(record); return !!date && date >= start && date <= now; }), rangeLabel: `Theo ${timeRange === 'Năm nay' ? 'năm hiện tại' : timeRange}` };
  }, [bookings, timeRange]);
  const data = useMemo(() => {
    const total = filteredBookings.length;
    const creators = new Set(filteredBookings.map((record) => normalize(record.creatorId)).filter(Boolean)).size;
    const tracking = filteredBookings.filter((record) => hasValue(record.trackingCode)).length;
    const aired = filteredBookings.filter(isAir).length;
    const ads = filteredBookings.filter((record) => hasValue(record.adsCode)).length;
    const approved = filteredBookings.filter(isApproved).length;
    const group = (key: (record: BookingRecord) => string) => filteredBookings.reduce((map, record) => { const name = key(record); map.set(name, [...(map.get(name) || []), record]); return map; }, new Map<string, BookingRecord[]>());
    const weekly = filteredBookings.reduce<Record<string, number>>((result, record) => { const date = dateFromValue(record.actualPostDate); if (!date) return result; const monday = new Date(date); monday.setDate(date.getDate() - ((date.getDay() + 6) % 7)); const key = monday.toISOString().slice(0, 10); result[key] = (result[key] || 0) + 1; return result; }, {});
    return { total, creators, tracking, aired, ads, approved, byProduct: group((record) => getCanonicalProductName(record.productName) || 'Chưa có sản phẩm'), byPic: group((record) => String(record.ownerPic || '').trim() || 'Chưa gán PIC'), weekly };
  }, [filteredBookings]);
  useEffect(() => { if (import.meta.env.DEV) console.info('[Analytics real booking data]', { range: timeRange, records: data.total, creators: data.creators, tracking: data.tracking, aired: data.aired, adsCode: data.ads, leaderApproved: data.approved }); }, [data, timeRange]);
  const funnel = [['Tổng booking', data.total], ['Có mã vận đơn', data.tracking], ['Đã Air', data.aired], ['Có Code Ads', data.ads], ['Leader đã duyệt', data.approved]];
  const weeks = Object.entries(data.weekly).sort(([a], [b]) => a.localeCompare(b)); const maxWeek = Math.max(...weeks.map(([, value]) => value), 1);
  const rows = (groups: Map<string, BookingRecord[]>) => [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  return <div className="space-y-6 pb-12">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><div className="flex items-center gap-2"><h1 className="text-xl font-bold text-slate-900 tracking-tight">Báo cáo Booking</h1><span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600 border border-slate-200">{activeCompany.name}</span></div><p className="text-xs text-slate-500 mt-1">Chỉ sử dụng dữ liệu booking đã import. {rangeLabel}</p></div><div className="flex items-center p-1 bg-white border border-rose-100/90 rounded-xl shadow-xs text-xs">{(['7D', '30D', '90D', 'Năm nay'] as Range[]).map((range) => <button key={range} onClick={() => setTimeRange(range)} className={`px-3 py-1.5 rounded-lg font-medium transition-all ${timeRange === range ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs' : 'text-slate-600 hover:text-rose-700'}`}>{range}</button>)}</div></div>
    <section><div className="mb-3"><h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Tiến độ booking</h2><p className="text-xs text-slate-500 mt-0.5">Tính từ {data.total} bản ghi trong phạm vi đang chọn.</p></div><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"><KPICard title="Tổng booking" value={data.total} comparisonText="Bản ghi đã import" icon={ClipboardCheck} /><KPICard title="Creator duy nhất" value={data.creators} comparisonText="Theo Creator ID" icon={Users} iconBgColor="bg-rose-50" iconTextColor="text-rose-600" /><KPICard title="Có mã vận đơn" value={data.tracking} comparisonText={percent(data.tracking, data.total)} icon={Truck} iconBgColor="bg-blue-50" iconTextColor="text-blue-600" /><KPICard title="Đã Air" value={data.aired} comparisonText={percent(data.aired, data.total)} icon={Video} iconBgColor="bg-emerald-50" iconTextColor="text-emerald-700" /><KPICard title="Có Code Ads" value={data.ads} comparisonText={percent(data.ads, data.total)} icon={CheckCircle2} iconBgColor="bg-purple-50" iconTextColor="text-purple-600" /><KPICard title="Leader đã duyệt" value={data.approved} comparisonText={percent(data.approved, data.total)} icon={PackageCheck} iconBgColor="bg-teal-50" iconTextColor="text-teal-700" /><KPICard title="Tỷ lệ Air" value={percent(data.aired, data.total)} comparisonText="Đã Air / tổng booking" icon={Percent} iconBgColor="bg-pink-50" iconTextColor="text-pink-600" /></div></section>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6"><section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"><h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Phễu trạng thái thực tế</h3><div className="mt-5 space-y-4">{funnel.map(([label, value], i) => <div key={String(label)}><div className="flex justify-between text-xs mb-1.5"><span className="font-medium text-slate-700">{label}</span><span className="font-bold text-slate-900">{value} <span className="font-normal text-slate-400">({percent(Number(value), data.total)})</span></span></div><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full bg-linear-to-r ${BAR[i % BAR.length]} transition-all duration-700`} style={{ width: percent(Number(value), data.total) }} /></div></div>)}</div></section><section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"><h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Video Air theo tuần</h3>{weeks.length ? <div className="mt-5 flex items-end gap-3 h-40">{weeks.map(([week, value], i) => <div className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-2" key={week}><span className="text-xs font-bold text-slate-700">{value}</span><div className={`w-full max-w-12 rounded-t-md shadow-sm bg-linear-to-t ${["from-emerald-600 to-emerald-300","from-blue-600 to-sky-300","from-violet-600 to-fuchsia-300","from-amber-500 to-orange-300"][i % 4]}`} style={{ height: `${Math.max((value / maxWeek) * 100, 8)}%` }} /><span className="text-[10px] text-slate-400">{week.slice(5)}</span></div>)}</div> : <Empty text="Chưa có ngày Air thực tế hợp lệ để tổng hợp theo tuần." />}</section></div>
    <section><div className="mb-3"><h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Hiệu suất theo booking</h2><p className="text-xs text-slate-500 mt-0.5">Tổng hợp trực tiếp theo Sản phẩm và PIC từ các bản ghi đã import.</p></div><div className="grid grid-cols-1 lg:grid-cols-2 gap-6"><GroupTable title="Theo sản phẩm" groups={rows(data.byProduct)} total={data.total} /><GroupTable title="Theo PIC" groups={rows(data.byPic)} total={data.total} /></div></section>
    <section><div className="mb-3"><h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Hiệu quả kinh doanh</h2><p className="text-xs text-slate-500 mt-0.5">Chỉ hiển thị khi có nguồn GMV, đơn hàng hoặc doanh thu được đồng bộ.</p></div><div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"><KPICard title="GMV" value="—" comparisonText="Chưa có dữ liệu" icon={DollarSign} isOptional /><KPICard title="Đơn hàng" value="—" comparisonText="Chưa có dữ liệu" icon={ShoppingCart} isOptional /><KPICard title="Doanh thu" value="—" comparisonText="Chưa có dữ liệu" icon={DollarSign} isOptional /><KPICard title="ROI" value="—" comparisonText="Chưa có dữ liệu" icon={BarChart3} isOptional /><KPICard title="Chuyển đổi" value="—" comparisonText="Chưa có dữ liệu" icon={Percent} isOptional /></div></section>
  </div>;
};

const Empty = ({ text }: { text: string }) => <div className="min-h-36 flex flex-col items-center justify-center text-center"><BarChart3 className="w-7 h-7 text-slate-300 mb-2" /><p className="text-xs text-slate-500">{text}</p></div>;
const PILL = [['#ffe4e6', '#be123c'], ['#e0f2fe', '#0369a1'], ['#d1fae5', '#047857'], ['#fef3c7', '#b45309'], ['#ede9fe', '#6d28d9'], ['#cffafe', '#0e7490']];
const GroupTable = ({ title, groups, total }: { title: string; groups: [string, BookingRecord[]][]; total: number }) => <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"><div className="px-5 py-4 border-b border-slate-100"><h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">{title}</h3></div>{groups.length ? <div className="divide-y divide-slate-100">{groups.map(([name, records], i) => { const air = records.filter(isAir).length; return <div className="px-5 py-3 flex items-center justify-between gap-4" key={name}><div className="min-w-0"><p className="text-sm font-semibold text-slate-800 truncate">{name}</p><p className="text-[11px] text-slate-400">{records.length} booking · {air} đã Air</p></div><span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: PILL[i % PILL.length][0], color: PILL[i % PILL.length][1] }}>{percent(records.length, total)}</span></div>; })}</div> : <Empty text="Chưa có bản ghi booking trong phạm vi này." />}</div>;
