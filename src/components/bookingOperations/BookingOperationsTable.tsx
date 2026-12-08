import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { BookingRecord } from '../../types';
import { CreatorAvatar } from '../common/CreatorAvatar';
import { ProductBadge } from '../common/ProductBadge';
import { getOrRegisterProductColor, hasAssignedProduct } from '../../utils/productColorCoding';

interface BookingOperationsTableProps {
  bookings: BookingRecord[];
  selectedBookingId?: string | null;
  onSelectBooking: (booking: BookingRecord) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

const badgeClass = 'inline-block max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium align-middle';
const neutral = 'bg-slate-100 text-slate-600';
const success = 'bg-emerald-50 text-emerald-700';
const pending = 'bg-amber-50 text-amber-700';

export function getDisplayedShippingStatus(record: Pick<BookingRecord, 'publishedContentUrl'>) {
  // Booking Operations business rule: an Air video confirms delivery. Code Ads,
  // tracking, shipping date, and received date do not affect this table badge.
  if (record.publishedContentUrl?.trim()) return { label: 'Đã nhận hàng', color: success };
  return { label: 'Đang vận chuyển', color: 'bg-blue-50 text-blue-700' };
}

function displayProductName(name: string) {
  return name.replace(/\s+/g, ' ').trim();
}

function splitProductNames(name: string): string[] {
  const parts = String(name || '')
    .split(/[\n;|,]+/)
    .map(displayProductName)
    .filter(Boolean);
  return Array.from(new Set(parts));
}

export const BookingOperationsTable: React.FC<BookingOperationsTableProps> = ({
  bookings, selectedBookingId, onSelectBooking, onShowToast
}) => {
  const [compact, setCompact] = useState(true);
  const cellClass = `px-3 ${compact ? 'py-2' : 'py-3.5'} align-middle`;
  const creatorProductSummary = useMemo(() => {
    const summary = new Map<string, { products: Set<string>; totalUnits: number; rows: number; orders: number }>();
    bookings.forEach((booking) => {
      const key = String(booking.creatorId || booking.creatorName || '').trim().toLowerCase().replace(/^@/, '');
      if (!key) return;
      const current = summary.get(key) || { products: new Set<string>(), totalUnits: 0, rows: 0, orders: 0 };
      splitProductNames(booking.productName || '').forEach((product) => current.products.add(product));
      current.totalUnits += Math.max(booking.shippingQuantity || booking.bookingQuantity || 1, splitProductNames(booking.productName || '').length, 1);
      current.rows += 1;
      current.orders += Math.max(Number(booking.ordersAfter15Days) || 0, 0);
      summary.set(key, current);
    });
    return summary;
  }, [bookings]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2">
        <span className="text-xs text-slate-500">{bookings.length.toLocaleString('vi-VN')} booking</span>
        <div className="flex items-center gap-1 text-[11px]" role="group" aria-label="Mật độ bảng">
          {[{ label: 'Compact', value: true }, { label: 'Tiêu chuẩn', value: false }].map(({ label, value }) => (
            <button key={label} type="button" aria-pressed={compact === value} onClick={() => setCompact(value)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${compact === value ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1020px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <colgroup>
            <col style={{ width: '21%' }} /><col style={{ width: '9%' }} /><col style={{ width: '17%' }} />
            <col style={{ width: '10%' }} /><col style={{ width: '15%' }} /><col style={{ width: '10%' }} /><col style={{ width: '11%' }} />
            <col style={{ width: '7%' }} />
          </colgroup>
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
            <tr>{['Creator', 'PIC', 'Product', 'Báo giá', 'Vận đơn', 'Link Video', 'Code Ads', 'Leader'].map(label => (
              <th key={label} scope="col" className="border-b border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold">{label}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bookings.map(record => {
              const creatorId = record.creatorId?.trim() || 'Chưa có ID';
              const name = record.creatorName?.trim();
              const secondary = name && name.replace(/^@/, '') !== creatorId.replace(/^@/, '') ? name : '';
              const creatorKey = creatorId.toLowerCase().replace(/^@/, '');
              const productSummary = creatorProductSummary.get(creatorKey);
              const rowQuantity = Math.max(record.shippingQuantity || record.bookingQuantity || 1, splitProductNames(record.productName || '').length, 1);
              const shipping = getDisplayedShippingStatus(record);
              const productNames = splitProductNames(record.productName || '').filter(hasAssignedProduct);
              const hasProduct = productNames.length > 0;
              const recommendRepeat = Boolean(productSummary && productSummary.orders > 0);
              const leaderValue = record.leaderApproval?.trim() || record.leaderConfirmation?.trim() || '—';
              return (
                <tr key={record.bookingRecordId} onClick={() => onSelectBooking(record)}
                  className={`cursor-pointer transition-colors hover:bg-slate-50 ${compact ? 'h-14' : 'h-[72px]'} ${selectedBookingId === record.bookingRecordId ? 'bg-rose-50/60' : ''}`}>
                  <td className={cellClass}>
                    <div className="flex min-w-0 items-center gap-2">
                      <CreatorAvatar avatarUrl={record.avatar_url ?? record.creatorAvatar} avatarSource={record.avatar_source}
                        name={record.creatorName} username={record.creatorId} size="sm" shape="circle" className="shrink-0" />
                      <div className="min-w-0 leading-4">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="truncate text-[13px] font-bold text-slate-900" title={creatorId}>{creatorId}</div>
                          {productSummary && (productSummary.products.size > 1 || productSummary.totalUnits > 1) && (
                            <span
                              title={`${productSummary.products.size} mẫu sản phẩm • ${productSummary.totalUnits} sản phẩm gửi • ${productSummary.rows} dòng booking`}
                              className="shrink-0 rounded-full border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[9px] font-black text-violet-700"
                            >
                              {productSummary.totalUnits} SP
                            </span>
                          )}
                        </div>
                        {secondary && <div className="truncate text-[11px] text-slate-500" title={secondary}>{secondary}</div>}
                        {recommendRepeat && (
                          <div
                            title={`${productSummary?.orders || 0} đơn ghi nhận sau Air. Nên cân nhắc booking lần 2.`}
                            className="mt-1 inline-flex rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                          >
                            Có đơn · nên booking lần 2
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={cellClass}>
                    {record.ownerPic && <div className="flex items-center gap-1.5" title={record.ownerPic}>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">{record.ownerPic.trim().charAt(0)}</span>
                      <span className="truncate text-[11px] text-slate-600">{record.ownerPic}</span>
                    </div>}
                  </td>
                  <td className={cellClass}>
                    {hasProduct ? (
                      <div className="flex items-start gap-1.5">
                        <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                          {productNames.map((productName) => {
                            const product = getOrRegisterProductColor(productName, undefined, record.companyId || 'travel-gear');
                            return (
                              <ProductBadge
                                key={productName}
                                name={productName}
                                colorKey={product.colorKey}
                                variant={productNames.length === 1 ? record.productVariant : undefined}
                                size="sm"
                                showDot
                                className="min-w-0 !gap-0.5"
                              />
                            );
                          })}
                        </div>
                        {rowQuantity > 1 && (
                          <span
                            title={`Số lượng gửi/chốt: ${rowQuantity}`}
                            className="shrink-0 rounded-lg border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800 shadow-2xs"
                          >
                            ×{rowQuantity}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="leading-4">
                        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">Chưa có sản phẩm</span>
                        <div className="mt-0.5 text-[10px] text-slate-400">Chưa tạo booking</div>
                      </div>
                    )}
                  </td>
                  <td className={cellClass}>
                    {record.quote && record.quote !== '—' ? (
                      <span className="block truncate text-[11px] font-semibold text-slate-700" title={String(record.quote)}>{record.quote}</span>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </td>
                  <td className={cellClass}>
                    {record.trackingCode ? (
                      <>
                        <div className="text-[10px] font-medium text-slate-400">GHTK</div>
                        <div className="truncate font-mono text-[11px] font-medium text-slate-800" title={record.trackingCode}>{record.trackingCode}</div>
                        <span className={`${badgeClass} ${shipping.color}`}>{shipping.label}</span>
                      </>
                    ) : (
                      <>
                        <div className="text-[10px] font-medium text-slate-400">GHTK</div>
                        <div className="whitespace-nowrap text-[11px] font-medium text-amber-700">Chưa có mã vận đơn</div>
                        {record.publishedContentUrl && record.adsCode && (
                          <span className={`${badgeClass} ${success}`}>Đã nhận hàng</span>
                        )}
                      </>
                    )}
                  </td>
                  <td className={cellClass} onClick={(event) => event.stopPropagation()}>
                    {record.publishedContentUrl ? (
                      <a href={record.publishedContentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-800 hover:underline">
                        Xem video <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : '—'}
                  </td>
                  <td className={cellClass} onClick={(event) => event.stopPropagation()}>
                    {record.adsCode ? (
                      <div className="flex min-w-0 items-center gap-1">
                        <span className="truncate font-mono text-[11px] text-slate-700" title={record.adsCode}>{record.adsCode}</span>
                        <button type="button" title="Sao chép Code Ads" aria-label="Sao chép Code Ads" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          onClick={async () => {
                            await navigator.clipboard.writeText(record.adsCode);
                            onShowToast('Đã sao chép Code Ads', undefined, 'success');
                          }}><Copy className="h-3 w-3" /></button>
                      </div>
                    ) : '—'}
                  </td>
                  <td className={cellClass}><span className={`${badgeClass} ${leaderValue === '—' ? neutral : success}`} title={leaderValue}>{leaderValue}</span></td>
                </tr>
              );
            })}
            {bookings.length === 0 && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">Không có booking phù hợp với bộ lọc.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
