import { BookingRecord } from '../types';

/**
 * Booking có dữ liệu thật của creator (SĐT, địa chỉ) nhập từ Google Sheet chỉ dành cho OWNER/ADMIN.
 * Đặt `accessLevel: 'admin_only'` để gắn cờ thủ công cho bản ghi khác.
 */
export const isAdminOnlyBooking = (b: BookingRecord): boolean =>
  b.accessLevel === 'admin_only' ||
  b.lastUpdatedBy === 'Google Sheet Import' ||
  b.lastUpdatedBy === 'Google Sheet';

export const filterBookingsForUser = (bookings: BookingRecord[], isAdmin: boolean): BookingRecord[] =>
  isAdmin ? bookings : bookings.filter((b) => !isAdminOnlyBooking(b));

/** Khi người không phải admin lưu danh sách đã lọc, giữ nguyên các bản ghi admin-only đang bị ẩn. */
export const mergeHiddenBookings = (
  current: BookingRecord[],
  incoming: BookingRecord[],
  isAdmin: boolean
): BookingRecord[] =>
  isAdmin ? incoming : [...incoming, ...current.filter(isAdminOnlyBooking)];
