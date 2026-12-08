import * as XLSX from 'xlsx';
import type { BookingRecord } from '../types';
import { BOOKING_STATUS_CONFIG } from '../data/mockBookingOperations';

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

/** Tạo file .xlsx trong trình duyệt và tải về; không gửi dữ liệu đi đâu. */
export const exportBookingsToExcel = (bookings: BookingRecord[], companyName: string) => {
  const sheet = XLSX.utils.json_to_sheet(bookingExportRows(bookings), { header: COLUMNS.map(([label]) => label) });
  sheet['!cols'] = COLUMNS.map(([label]) => ({ wch: Math.max(12, label.length + 2) }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Booking');
  XLSX.writeFile(book, bookingExportFileName(companyName));
};
