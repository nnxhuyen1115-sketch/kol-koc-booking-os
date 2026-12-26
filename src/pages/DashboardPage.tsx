import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardCheck,
  FileSpreadsheet,
  Package,
  Plus,
  Search,
  Target,
  Truck,
  Users,
  Video
} from 'lucide-react';
import { BookingRecord, Company, NavigationRoute } from '../types';
import { KPICard } from '../components/common/KPICard';
import { hasAssignedProduct } from '../utils/productColorCoding';
import { tt } from '../i18n';

interface DashboardPageProps {
  activeCompany: Company;
  bookings: BookingRecord[];
  onNavigate: (route: NavigationRoute) => void;
}

const hasValue = (value: unknown) => String(value ?? '').trim().length > 0;
const normalized = (value: unknown) => String(value ?? '').trim().toLocaleLowerCase('vi-VN');
const percent = (value: number, total: number) => total ? Math.round((value / total) * 100) : 0;

export const DashboardPage: React.FC<DashboardPageProps> = ({ activeCompany, bookings, onNavigate }) => {
  const data = useMemo(() => {
    const scoped = bookings.filter((record) => !record.companyId || record.companyId === activeCompany.id);
    const creators = new Set(scoped.map((record) => normalized(record.creatorId)).filter(Boolean)).size;
    const tracking = scoped.filter((record) => hasValue(record.trackingCode)).length;
    const aired = scoped.filter((record) => hasValue(record.publishedContentUrl) || hasValue(record.actualPostDate)).length;
    const ads = scoped.filter((record) => hasValue(record.adsCode)).length;
    const products = new Map<string, number>();
    scoped.forEach((record) => {
      const name = String(record.productName || '').trim();
      if (hasAssignedProduct(name)) products.set(name, (products.get(name) || 0) + 1);
    });
    return {
      total: scoped.length,
      creators,
      tracking,
      missingTracking: scoped.length - tracking,
      aired,
      ads,
      products: [...products.entries()].sort((a, b) => b[1] - a[1])
    };
  }, [activeCompany.id, bookings]);

  const health = [
    { label: tt('Hoàn tất vận đơn', 'Shipments completed'), value: percent(data.tracking, data.total), count: `${data.tracking}/${data.total}`, color: 'bg-linear-to-r from-sky-400 to-blue-600', dot: 'bg-sky-500', text: 'text-blue-700', surface: 'bg-sky-50' },
    { label: tt('Tỷ lệ nội dung đã Air', 'Content aired rate'), value: percent(data.aired, data.total), count: `${data.aired}/${data.total}`, color: 'bg-linear-to-r from-emerald-400 to-teal-600', dot: 'bg-emerald-500', text: 'text-emerald-700', surface: 'bg-emerald-50' },
    { label: tt('Sẵn sàng Code Ads', 'Ads code ready'), value: percent(data.ads, data.total), count: `${data.ads}/${data.total}`, color: 'bg-linear-to-r from-violet-400 to-indigo-600', dot: 'bg-violet-500', text: 'text-violet-700', surface: 'bg-violet-50' }
  ];
  const productBars = ['from-rose-400 to-pink-500', 'from-sky-400 to-blue-500', 'from-emerald-400 to-teal-500', 'from-amber-400 to-orange-500', 'from-violet-400 to-purple-500', 'from-cyan-400 to-sky-500'];
  const funnel = [
    { label: tt('Tổng booking', 'Total bookings'), value: data.total, color: 'bg-linear-to-t from-slate-500 to-slate-300' },
    { label: tt('Có vận đơn', 'With tracking'), value: data.tracking, color: 'bg-linear-to-t from-blue-600 to-sky-300' },
    { label: tt('Đã Air', 'Aired'), value: data.aired, color: 'bg-linear-to-t from-emerald-600 to-emerald-300' },
    { label: 'Code Ads', value: data.ads, color: 'bg-linear-to-t from-violet-600 to-fuchsia-300' }
  ];
  const chartMax = Math.max(data.total, 1);

  return (
    <div className="space-y-6 pb-12">
      <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-5 border-b border-slate-100 px-6 py-5">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-rose-500">
              <BriefcaseBusiness className="h-3.5 w-3.5" /> {tt('Tổng quan điều hành', 'Executive overview')}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">{tt('Trung tâm điều hành Booking', 'Booking command center')}</h1>
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">{activeCompany.name}</span>
            </div>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-500">{tt('Theo dõi hiệu suất creator, tiến độ vận hành và mức độ sẵn sàng thương mại trên một màn hình.', 'Track creator performance, operational progress and commercial readiness on one screen.')}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onNavigate('creators')} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"><Search className="h-3.5 w-3.5 text-rose-500" />Creators</button>
            <button onClick={() => onNavigate('booking-operations')} className="flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-rose-200 transition hover:bg-rose-600"><FileSpreadsheet className="h-3.5 w-3.5" />{tt('Quản lý Booking', 'Manage Booking')}</button>
          </div>
        </div>
        <div className="grid grid-cols-1 divide-y divide-slate-100 bg-slate-50/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-3 px-6 py-3.5"><div className="rounded-xl bg-rose-50 p-2 text-rose-500"><Target className="h-4 w-4" /></div><div><div className="text-[10px] uppercase tracking-wider text-slate-400">{tt('Trạng thái hệ thống', 'System status')}</div><div className="text-xs font-bold text-slate-800">{tt('Sẵn sàng vận hành', 'Ready to operate')}</div></div></div>
          <div className="flex items-center gap-3 px-6 py-3.5"><div className="rounded-xl bg-rose-50 p-2 text-rose-600"><Truck className="h-4 w-4" /></div><div><div className="text-[10px] uppercase tracking-wider text-slate-400">{tt('Cần xử lý', 'Needs attention')}</div><div className="text-xs font-bold text-slate-800">{data.missingTracking} {tt('booking thiếu vận đơn', 'bookings missing tracking')}</div></div></div>
          <div className="flex items-center gap-3 px-6 py-3.5"><div className="rounded-xl bg-violet-50 p-2 text-violet-600"><ArrowUpRight className="h-4 w-4" /></div><div><div className="text-[10px] uppercase tracking-wider text-slate-400">{tt('Tiến độ nội dung', 'Content progress')}</div><div className="text-xs font-bold text-slate-800">{percent(data.aired, data.total)}{tt('% đã Air', '% aired')}</div></div></div>
        </div>
      </header>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <div><h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">{tt('Chỉ số kinh doanh cốt lõi', 'Core business metrics')}</h2><p className="mt-1 text-xs text-slate-500">{tt('Dữ liệu được cập nhật trực tiếp từ Booking Operations.', 'Data is updated live from Booking Operations.')}</p></div>
          <button onClick={() => onNavigate('analytics')} className="flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700">{tt('Xem phân tích', 'View analytics')} <ArrowUpRight className="h-3.5 w-3.5" /></button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KPICard title={tt('Tổng booking', 'Total bookings')} value={data.total} comparisonText={tt('Bản ghi đang quản lý', 'Records under management')} icon={ClipboardCheck} iconBgColor="bg-rose-50" iconTextColor="text-rose-600" onClick={() => onNavigate('booking-operations')} />
          <KPICard title={tt('Creator duy nhất', 'Unique creators')} value={data.creators} comparisonText="Theo Creator ID" icon={Users} iconBgColor="bg-pink-50" iconTextColor="text-pink-600" onClick={() => onNavigate('creators')} />
          <KPICard title={tt('Có mã vận đơn', 'With tracking number')} value={data.tracking} comparisonText={tt(`${data.missingTracking} chưa có mã vận đơn`, `${data.missingTracking} without tracking number`)} icon={Truck} iconBgColor="bg-rose-50" iconTextColor="text-rose-600" onClick={() => onNavigate('booking-operations')} />
          <KPICard title={tt('Đã Air', 'Aired')} value={data.aired} comparisonText={tt('Đã xuất bản nội dung', 'Content published')} icon={Video} iconBgColor="bg-rose-50" iconTextColor="text-rose-700" onClick={() => onNavigate('booking-operations')} />
          <KPICard title={tt('Có Code Ads', 'With Ads code')} value={data.ads} comparisonText={tt('Sẵn sàng quảng cáo', 'Ready for ads')} icon={Package} iconBgColor="bg-violet-50" iconTextColor="text-violet-600" onClick={() => onNavigate('booking-operations')} />
          <KPICard title={tt('Chỉ số thương mại', 'Commercial metrics')} value="—" comparisonText={tt('Chờ dữ liệu doanh thu', 'Waiting for revenue data')} icon={Plus} iconBgColor="bg-rose-50" iconTextColor="text-rose-500" isOptional />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">{tt('Phễu vận hành Booking', 'Booking operations funnel')}</h2><p className="mt-1 text-xs text-slate-500">{tt('So sánh số lượng booking qua từng cột mốc thực thi.', 'Compares the number of bookings at each execution milestone.')}</p></div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-right"><div className="text-[10px] uppercase tracking-wider text-slate-400">{tt('Tỷ lệ hoàn tất', 'Completion rate')}</div><div className="text-lg font-black text-emerald-600">{percent(data.aired, data.total)}%</div></div>
        </div>
        <div className="grid grid-cols-[42px_1fr] gap-3">
          <div className="flex h-52 flex-col justify-between py-1 text-right text-[9px] text-slate-400"><span>{chartMax}</span><span>{Math.round(chartMax * .75)}</span><span>{Math.round(chartMax * .5)}</span><span>{Math.round(chartMax * .25)}</span><span>0</span></div>
          <div className="relative h-52 border-b border-l border-slate-200">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between"><span className="border-t border-dashed border-slate-100" /><span className="border-t border-dashed border-slate-100" /><span className="border-t border-dashed border-slate-100" /><span className="border-t border-dashed border-slate-100" /><span /></div>
            <div className="absolute inset-x-5 bottom-0 top-3 flex items-end justify-around gap-5">
              {funnel.map((item) => <div key={item.label} className="flex h-full flex-1 flex-col items-center justify-end"><span className="mb-1.5 text-xs font-bold text-slate-700">{item.value}</span><div className={`w-full max-w-20 rounded-t-lg shadow-sm ${item.color} transition-all duration-700`} style={{ height: `${Math.max(item.value ? 10 : 3, (item.value / chartMax) * 100)}%` }} /></div>)}
            </div>
          </div>
          <div />
          <div className="grid grid-cols-4 gap-5 px-5 text-center">{funnel.map((item) => <div key={item.label} className="text-[10px] font-semibold text-slate-500">{item.label}</div>)}</div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1.05fr_1.95fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-5"><h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">{tt('Sức khỏe vận hành', 'Operational health')}</h2><p className="mt-1 text-xs text-slate-500">{tt('Tỷ lệ hoàn thành theo toàn bộ booking.', 'Completion rate across all bookings.')}</p></div>
          <div className="space-y-5">
            {health.map((item) => <div key={item.label}><div className="mb-2 flex items-center justify-between"><div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} /><span className="text-xs font-semibold text-slate-700">{item.label}</span></div><div className="text-right"><span className={`text-sm font-bold ${item.text}`}>{item.value}%</span><span className="ml-1.5 text-[10px] text-slate-400">{item.count}</span></div></div><div className={`h-2 overflow-hidden rounded-full ${item.surface}`}><div className={`h-full rounded-full ${item.color} transition-all duration-700`} style={{ width: `${item.value}%` }} /></div></div>)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">{tt('Hiệu suất theo sản phẩm', 'Performance by product')}</h2><p className="mt-1 text-xs text-slate-500">{tt('Phân bổ booking trên các sản phẩm đang hoạt động.', 'Booking distribution across active products.')}</p></div><button onClick={() => onNavigate('products')} className="text-xs font-semibold text-rose-600 hover:text-rose-700">{tt('Danh mục sản phẩm', 'Product catalog')}</button></div>
          {data.products.length ? <div className="space-y-4">{data.products.slice(0, 6).map(([name, count], index) => <div key={name}><div className="mb-1.5 flex items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[9px] font-bold text-slate-500">{index + 1}</span><span className="truncate text-xs font-semibold text-slate-700">{name}</span></div><span className="shrink-0 text-xs font-bold text-rose-600">{count} booking</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full bg-linear-to-r ${productBars[index % productBars.length]} transition-all duration-700`} style={{ width: `${Math.max(8, percent(count, data.total))}%` }} /></div></div>)}</div> : <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-center"><div className="mb-3 rounded-2xl bg-white p-3 text-slate-400 shadow-sm"><Package className="h-5 w-5" /></div><div className="text-sm font-semibold text-slate-700">{tt('Chưa có dữ liệu sản phẩm', 'No product data yet')}</div><p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">{tt('Import booking hoặc gán sản phẩm để xem hiệu suất theo danh mục.', 'Import bookings or assign products to see performance by category.')}</p><button onClick={() => onNavigate('data-hub')} className="mt-3 text-xs font-semibold text-rose-600">{tt('Mở Data Hub', 'Open Data Hub')}</button></div>}
        </div>
      </section>
    </div>
  );
};
