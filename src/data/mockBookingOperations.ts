import { BookingRecord, BookingStatus } from '../types';

export const BOOKING_STATUS_CONFIG: Record<
  BookingStatus,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  'Accepted': {
    label: 'Đã đồng ý',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
    dot: 'bg-indigo-500'
  },
  'Shipping Pending': {
    label: 'Chờ vận đơn',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500'
  },
  'In Transit': {
    label: 'Đang vận chuyển',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    dot: 'bg-blue-500'
  },
  'Delivered': {
    label: 'Đã nhận hàng',
    bg: 'bg-teal-50',
    text: 'text-teal-700',
    border: 'border-teal-200',
    dot: 'bg-teal-500'
  },
  'Waiting Content': {
    label: 'Chờ nội dung',
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
    dot: 'bg-purple-500'
  },
  'Waiting Leader Approval': {
    label: 'Chờ Leader duyệt',
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    dot: 'bg-orange-500'
  },
  'Ready to Air': {
    label: 'Sẵn sàng Air',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500'
  },
  'Posted': {
    label: 'Đã Air',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    dot: 'bg-rose-500'
  },
  'Completed': {
    label: 'Hoàn thành',
    bg: 'bg-emerald-100',
    text: 'text-emerald-800',
    border: 'border-emerald-300',
    dot: 'bg-emerald-600'
  }
};

export const DEFAULT_GOOGLE_SHEET_MAPPINGS: Record<string, { sheetHeader: string; label: string }> = {
  ownerPic: { sheetHeader: 'PIC', label: 'PIC (Người phụ trách)' },
  creatorId: { sheetHeader: 'ID nhà sáng tạo', label: 'ID nhà sáng tạo' },
  creatorUrl: { sheetHeader: 'Link Creator', label: 'Link Creator' },
  creatorInfoRaw: { sheetHeader: 'Thông tin Creator', label: 'Thông tin Creator' },
  gmv: { sheetHeader: 'GMV 30 days', label: 'GMV 30 days' },
  quote: { sheetHeader: 'Báo giá', label: 'Báo giá' },
  castingDate: { sheetHeader: 'Ngày báo cast', label: 'Ngày báo cast' },
  bookingQuantity: { sheetHeader: 'Số lượng chốt Booking', label: 'Số lượng chốt Booking' },
  productName: { sheetHeader: 'Mẫu sản phẩm chọn', label: 'Mẫu sản phẩm chọn' },
  productVariant: { sheetHeader: 'Màu sắc chọn', label: 'Màu sắc chọn' },
  shippingQuantity: { sheetHeader: 'Số lượng gửi', label: 'Số lượng gửi' },
  item: { sheetHeader: 'Item', label: 'Item' },
  creatorGroup: { sheetHeader: 'Nhóm Creator', label: 'Nhóm Creator' },
  firstContactDate: { sheetHeader: 'Ngày bắt đầu trao đổi', label: 'Ngày bắt đầu trao đổi' },
  trackingCode: { sheetHeader: 'Mã vận đơn GHTK', label: 'Mã vận đơn GHTK' },
  shippingDate: { sheetHeader: 'Ngày gửi hàng', label: 'Ngày gửi hàng' },
  receivedDate: { sheetHeader: 'Ngày nhận hàng', label: 'Ngày nhận hàng' },
  plannedPostDate: { sheetHeader: 'Ngày air dự kiến', label: 'Ngày air dự kiến' },
  videoDemoUrl: { sheetHeader: 'Video demo', label: 'Video demo' },
  leaderConfirmation: { sheetHeader: 'Xác nhận từ leader', label: 'Xác nhận từ leader' },
  publishedContentUrl: { sheetHeader: 'Link video Air', label: 'Link video Air' },
  actualPostDate: { sheetHeader: 'Ngày Air Thực tế', label: 'Ngày Air Thực tế' },
  adsCode: { sheetHeader: 'Code Ads', label: 'Code Ads' },
  ordersAfter15Days: { sheetHeader: 'Số đơn KOC (update sau 15 ngày kể từ khi video được air)', label: 'Số đơn KOC sau 15 ngày' },
  leaderApproval: { sheetHeader: 'Duyệt từ leader', label: 'Duyệt từ leader' },
  leaderNote: { sheetHeader: 'Note leader', label: 'Note leader' }
};

export const DEFAULT_GOOGLE_SHEET_CONFIG = {
  sheetUrl: '',
  sheetName: '',
  tabName: '',
  autoSync: true,
  lastSyncTime: '',
  mappingProfileName: 'Standard Operations Mapping v2.1'
};

// REAL DATA ONLY: Initial bookings empty until imported from Google Sheet / Excel (Requirement 1 & 2)
export const INITIAL_BOOKING_RECORDS: BookingRecord[] = [];
