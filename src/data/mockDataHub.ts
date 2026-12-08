import { DataSource, SyncHistoryItem, ColumnMappingItem, KalodataCreator } from '../types';

export type { ColumnMappingItem, KalodataCreator };

export const MOCK_DATA_SOURCES: DataSource[] = [
  {
    id: 'sheets',
    name: 'Google Sheet',
    status: 'Connected',
    lastSync: '24/09/2026 10:30',
    recordsCount: 326,
    description: 'Bảng tính Google Sheets tổng hợp booking KOC/KOL trực tiếp từ team Vận hành & Sales.',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  {
    id: 'kalodata',
    name: 'Kalodata',
    status: 'Not connected',
    lastSync: '23/09/2026 18:45',
    recordsCount: 48,
    description: 'Kho dữ liệu e-commerce TikTok Shop phân tích GMV, tỷ lệ chuyển đổi và doanh số affiliate.',
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-200'
  },
  {
    id: 'excel',
    name: 'Excel / CSV',
    status: 'Manual import',
    lastSync: '24/09/2026 09:15',
    recordsCount: 142,
    description: 'Nhập thủ công tệp .xlsx / .csv từ danh sách casting ngoài hoặc đối tác MCN.',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200'
  }
];

export const MOCK_COLUMN_MAPPINGS: ColumnMappingItem[] = [
  { fileField: 'STT', systemField: 'Ignore', sampleValue: '1', required: false, status: 'ignored' },
  { fileField: 'PIC', systemField: 'Owner', sampleValue: 'Xuân Huyền', required: true, status: 'matched' },
  { fileField: 'ID nhà sáng tạo', systemField: 'Creator ID', sampleValue: 'tiktok_linhchau_99', required: true, status: 'matched' },
  { fileField: 'Link Creator', systemField: 'Creator URL', sampleValue: 'https://tiktok.com/@linh.chaau', required: true, status: 'matched' },
  { fileField: 'Thông tin Creator', systemField: 'Creator Info', sampleValue: 'Linh Châu - 182K followers - Lifestyle & Travel', required: true, status: 'matched' },
  { fileField: 'GMV 30 days', systemField: 'GMV', sampleValue: '145.000.000 ₫', required: false, status: 'matched' },
  { fileField: 'Báo giá', systemField: 'Quote', sampleValue: '2.500.000 ₫ / video', required: false, status: 'matched' },
  { fileField: 'Ngày báo cast', systemField: 'Casting Date', sampleValue: '10/09/2026', required: false, status: 'matched' },
  { fileField: 'Số lượng chốt Booking', systemField: 'Booking Quantity', sampleValue: '1 video + 1 story', required: false, status: 'matched' },
  { fileField: 'Mẫu sản phẩm chọn', systemField: 'Product', sampleValue: 'STARGO GARDIS (M)', required: true, status: 'matched' },
  { fileField: 'Màu sắc chọn', systemField: 'Variant', sampleValue: 'Rose Gold', required: false, status: 'matched' },
  { fileField: 'Mã vận đơn', systemField: 'Tracking Code', sampleValue: 'GHN-88392104-VN', required: false, status: 'matched' },
  { fileField: 'Ngày gửi hàng', systemField: 'Shipping Date', sampleValue: '15/09/2026', required: false, status: 'matched' },
  { fileField: 'Ngày nhận hàng', systemField: 'Received Date', sampleValue: '17/09/2026', required: false, status: 'matched' },
  { fileField: 'Ngày Air dự kiến', systemField: 'Planned Post Date', sampleValue: '22/09/2026', required: false, status: 'matched' },
  { fileField: 'Ngày Air thực tế', systemField: 'Actual Post Date', sampleValue: '23/09/2026', required: false, status: 'matched' },
  { fileField: 'Link video Air', systemField: 'Published Content URL', sampleValue: 'https://www.tiktok.com/@linh.chaau/video/74182938102', required: false, status: 'matched' },
  { fileField: 'Code Ads', systemField: 'Ads Code', sampleValue: 'AD-STARGO-9921', required: false, status: 'matched' },
  { fileField: 'Duyệt từ leader', systemField: 'Leader Approval', sampleValue: 'Đã duyệt', required: false, status: 'matched' },
  { fileField: 'Note leader', systemField: 'Leader Note', sampleValue: 'Góc quay đẹp, làm nổi bật khoá số TSA', required: false, status: 'matched' }
];

export interface ImportPreviewRow {
  rowNum: number;
  creatorId: string;
  creatorName: string;
  username: string;
  contact: string;
  gmv: string;
  product: string;
  plannedPostDate: string;
  trackingCode: string;
  status: 'valid' | 'duplicate' | 'missing_id' | 'missing_contact' | 'missing_gmv';
  statusLabel: string;
}

export const MOCK_IMPORT_PREVIEW_ROWS: ImportPreviewRow[] = [
  {
    rowNum: 1,
    creatorId: 'koc-001',
    creatorName: 'Linh Châu',
    username: '@linh.chaau',
    contact: '0912 345 678 (Zalo)',
    gmv: '145.000.000 ₫',
    product: 'STARGO GARDIS (M)',
    plannedPostDate: '22/09/2026',
    trackingCode: 'GHN-88392104-VN',
    status: 'duplicate',
    statusLabel: 'Trùng ID (Sẽ Update)'
  },
  {
    rowNum: 2,
    creatorId: 'koc-002',
    creatorName: 'Nam Vi Vu',
    username: '@namtravels',
    contact: '0988 776 554',
    gmv: '210.000.000 ₫',
    product: 'STARGO DIXON (L)',
    plannedPostDate: '25/09/2026',
    trackingCode: 'VTP-99238120',
    status: 'duplicate',
    statusLabel: 'Trùng ID (Sẽ Update)'
  },
  {
    rowNum: 3,
    creatorId: 'koc-103',
    creatorName: 'Việt Dã Ngoại',
    username: '@vietoutdoor',
    contact: 'vietcamping@gmail.com',
    gmv: '95.000.000 ₫',
    product: 'STARGO TANGENT',
    plannedPostDate: '27/09/2026',
    trackingCode: 'GHN-77382109-VN',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  },
  {
    rowNum: 4,
    creatorId: 'koc-104',
    creatorName: 'Tuấn Phượt Bụi',
    username: '@tuanphuotbui',
    contact: '0903 211 445',
    gmv: '320.000.000 ₫',
    product: 'STARGO GARDIS (S)',
    plannedPostDate: '28/09/2026',
    trackingCode: 'JNT-44910283',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  },
  {
    rowNum: 5,
    creatorId: 'koc-105',
    creatorName: 'Hiền Daily',
    username: '@hienn.daily',
    contact: 'hien.koc@gmail.com',
    gmv: '88.000.000 ₫',
    product: 'STARGO GARDIS (M)',
    plannedPostDate: '29/09/2026',
    trackingCode: '—',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  },
  {
    rowNum: 6,
    creatorId: 'koc-106',
    creatorName: 'Mai Hương Lifestyle',
    username: '@maihuong.life',
    contact: '—',
    gmv: '62.000.000 ₫',
    product: 'STARGO DIXON (M)',
    plannedPostDate: '30/09/2026',
    trackingCode: '—',
    status: 'missing_contact',
    statusLabel: 'Thiếu contact'
  },
  {
    rowNum: 7,
    creatorId: '',
    creatorName: 'Trần Bảo Ngọc',
    username: '@baongoc_review',
    contact: '0971 112 334',
    gmv: '105.000.000 ₫',
    product: 'STARGO GARDIS',
    plannedPostDate: '01/10/2026',
    trackingCode: '—',
    status: 'missing_id',
    statusLabel: 'Thiếu Creator ID'
  },
  {
    rowNum: 8,
    creatorId: 'koc-108',
    creatorName: 'Huy Ba Lô',
    username: '@huybalo_phuot',
    contact: '0934 556 778',
    gmv: '—',
    product: 'STARGO TANGENT',
    plannedPostDate: '02/10/2026',
    trackingCode: 'GHN-11029384',
    status: 'missing_gmv',
    statusLabel: 'Thiếu GMV'
  },
  {
    rowNum: 9,
    creatorId: 'koc-109',
    creatorName: 'Thùy Chi Travel',
    username: '@thuychi.travel',
    contact: 'thuychi.booking@gmail.com',
    gmv: '175.000.000 ₫',
    product: 'STARGO GARDIS (L)',
    plannedPostDate: '03/10/2026',
    trackingCode: 'VTP-19283746',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  },
  {
    rowNum: 10,
    creatorId: 'koc-110',
    creatorName: 'Hoàng Minh',
    username: '@hoangminh.vlog',
    contact: '0966 889 900',
    gmv: '240.000.000 ₫',
    product: 'STARGO DIXON',
    plannedPostDate: '03/10/2026',
    trackingCode: 'JNT-99887766',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  },
  {
    rowNum: 11,
    creatorId: 'koc-111',
    creatorName: 'Kim Ngân Beauty',
    username: '@kimngan.beauty',
    contact: '0944 123 456',
    gmv: '190.000.000 ₫',
    product: 'STARGO GARDIS (M)',
    plannedPostDate: '04/10/2026',
    trackingCode: 'GHN-55443322',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  },
  {
    rowNum: 12,
    creatorId: 'koc-112',
    creatorName: 'Sơn Vlog',
    username: '@sonvlog.outdoor',
    contact: 'sonoutdoor@gmail.com',
    gmv: '115.000.000 ₫',
    product: 'STARGO TANGENT',
    plannedPostDate: '05/10/2026',
    trackingCode: 'VTP-33221100',
    status: 'valid',
    statusLabel: 'Hợp lệ'
  }
];

export const MOCK_SYNC_HISTORY: SyncHistoryItem[] = [
  {
    id: 'sync-001',
    timestamp: '24/09/2026 10:30',
    source: 'Google Sheet',
    records: 326,
    updated: 301,
    skipped: 17,
    errors: 8,
    status: 'Completed',
    duration: '4.2s',
    syncedBy: 'Xuân Huyền'
  },
  {
    id: 'sync-002',
    timestamp: '24/09/2026 09:15',
    source: 'Excel / CSV',
    records: 142,
    updated: 128,
    skipped: 10,
    errors: 4,
    status: 'Completed',
    duration: '2.8s',
    syncedBy: 'Xuân Huyền'
  },
  {
    id: 'sync-003',
    timestamp: '23/09/2026 18:45',
    source: 'Kalodata',
    records: 48,
    updated: 45,
    skipped: 2,
    errors: 1,
    status: 'Completed',
    duration: '12.5s',
    syncedBy: 'Hệ thống (Cron)'
  },
  {
    id: 'sync-004',
    timestamp: '23/09/2026 14:20',
    source: 'Google Sheet',
    records: 310,
    updated: 290,
    skipped: 15,
    errors: 5,
    status: 'Completed',
    duration: '3.9s',
    syncedBy: 'Xuân Huyền'
  },
  {
    id: 'sync-005',
    timestamp: '22/09/2026 16:10',
    source: 'Google Sheet',
    records: 280,
    updated: 265,
    skipped: 10,
    errors: 5,
    status: 'Completed',
    duration: '3.5s',
    syncedBy: 'Xuân Huyền'
  }
];

export const MOCK_KALODATA_CREATORS: KalodataCreator[] = [
  {
    id: 'kalo-01',
    username: '@linhchau',
    fullName: 'Linh Châu',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    category: 'Travel & Lifestyle',
    followers: '182.4K',
    gmv: '145.2M ₫',
    engagement: '5.2%',
    creatorType: 'Video Creator',
    enrichStatus: 'updated',
    lastEnriched: '24/09/2026 10:35'
  },
  {
    id: 'kalo-02',
    username: '@namtravels',
    fullName: 'Nam Vi Vu',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    category: 'Travel & Adventure',
    followers: '290.1K',
    gmv: '210.8M ₫',
    engagement: '6.1%',
    creatorType: 'Video Creator',
    enrichStatus: 'updated',
    lastEnriched: '24/09/2026 10:35'
  },
  {
    id: 'kalo-03',
    username: '@vietoutdoor',
    fullName: 'Việt Dã Ngoại',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    category: 'Camping & Outdoor',
    followers: '94.2K',
    gmv: '95.6M ₫',
    engagement: '4.8%',
    creatorType: 'Reviewer',
    enrichStatus: 'updated',
    lastEnriched: '24/09/2026 10:35'
  },
  {
    id: 'kalo-04',
    username: '@tuanphuotbui',
    fullName: 'Tuấn Phượt Bụi',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    category: 'Travel & Moto',
    followers: '412.0K',
    gmv: '320.4M ₫',
    engagement: '7.3%',
    creatorType: 'Live Master',
    enrichStatus: 'updated',
    lastEnriched: '24/09/2026 10:35'
  },
  {
    id: 'kalo-05',
    username: '@hienn.daily',
    fullName: 'Hiền Daily',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    category: 'Beauty & Daily',
    followers: '125.0K',
    gmv: '88.1M ₫',
    engagement: '3.9%',
    creatorType: 'Video Creator',
    enrichStatus: 'need_review',
    lastEnriched: '23/09/2026 18:45'
  },
  {
    id: 'kalo-06',
    username: '@maihuong.life',
    fullName: 'Mai Hương',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&auto=format&fit=crop&q=80',
    category: 'Fashion & Style',
    followers: '88.5K',
    gmv: '62.4M ₫',
    engagement: '3.1%',
    creatorType: 'Reviewer',
    enrichStatus: 'need_review',
    lastEnriched: '23/09/2026 18:45'
  },
  {
    id: 'kalo-07',
    username: '@quang.review',
    fullName: 'Quang Review',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    category: 'Tech & Gadgets',
    followers: '68.0K',
    gmv: '—',
    engagement: '2.4%',
    creatorType: 'Reviewer',
    enrichStatus: 'not_found',
    lastEnriched: '23/09/2026 18:45'
  },
  {
    id: 'kalo-08',
    username: '@thuychi.travel',
    fullName: 'Thùy Chi Travel',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    category: 'Solo Travel',
    followers: '215.3K',
    gmv: '175.8M ₫',
    engagement: '5.9%',
    creatorType: 'Video Creator',
    enrichStatus: 'pending'
  }
];
