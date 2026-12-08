import * as XLSX from 'xlsx';
import { Creator, CreatorStatus, ImportErrorItem, DataLineage, ImportType, GoogleSheetMappingProfile } from '../types';

export interface SystemFieldDef {
  key: string;
  label: string;
  category: 'Core ID' | 'Contact & PIC' | 'Financial & Booking' | 'Product & Shipping' | 'Content & Air' | 'Kalodata Discovery';
  required?: boolean;
  description: string;
  sample: string;
  aliases: string[];
}

// -------------------------------------------------------------
// 1. CREATOR DISCOVERY FIELD DEFINITIONS (Kalodata / Discovery Excel)
// -------------------------------------------------------------
export const CREATOR_DISCOVERY_FIELD_DEFINITIONS: SystemFieldDef[] = [
  {
    key: 'creatorName',
    label: 'Tên nhà sáng tạo',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Tên hiển thị của Creator trên kênh TikTok',
    sample: 'Linh Châu Travel',
    aliases: ['tên nhà sáng tạo', 'ten nha sang tao', 'tên creator', 'tên koc', 'tên kênh', 'creator name', 'họ và tên', 'tên']
  },
  {
    key: 'creatorId',
    label: 'Tài khoản NST (Username)',
    category: 'Kalodata Discovery',
    required: true,
    description: 'Handle/ID tài khoản TikTok của Creator (bắt đầu bằng @ hoặc chuỗi định danh)',
    sample: '@linh.chaau',
    aliases: ['tài khoản nst', 'tai khoan nst', 'tài khoản tiktok', 'tai khoan tiktok', 'username tiktok', 'username', 'tài khoản', 'tai khoan', 'tiktok id', 'id nhà sáng tạo', 'id creator', 'tên tài khoản', 'nst']
  },
  {
    key: 'tiktokUrl',
    label: 'Link TikTok',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Đường dẫn trực tiếp đến trang cá nhân TikTok của creator',
    sample: 'https://tiktok.com/@linh.chaau',
    aliases: ['link tiktok', 'link kênh', 'tiktok url', 'tiktok link', 'trang tiktok', 'link trang cá nhân', 'link profile', 'tiktok']
  },
  {
    key: 'kalodataUrl',
    label: 'Link chi tiết trên Kalodata',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Đường dẫn xem phân tích chuyên sâu profile creator trên sàn dữ liệu Kalodata',
    sample: 'https://kalodata.com/creator/linh.chaau',
    aliases: ['link chi tiết trên kalodata', 'link chi tiet tren kalodata', 'link kalodata', 'kalodata link', 'link chi tiết', 'kalodata url', 'kalodata']
  },
  {
    key: 'email',
    label: 'Email liên hệ',
    category: 'Contact & PIC',
    required: false,
    description: 'Email booking hoặc email quản lý của Creator',
    sample: 'booking.creator@gmail.com',
    aliases: ['email', 'e-mail', 'mail', 'email liên hệ', 'email lien he', 'email booking', 'contact email']
  },
  {
    key: 'followers',
    label: 'Lượng theo dõi',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Tổng số người theo dõi kênh TikTok tại thời điểm đo',
    sample: '250.000',
    aliases: ['lượng theo dõi', 'luong theo doi', 'followers', 'follow', 'người theo dõi', 'lượt theo dõi', 'số follow']
  },
  {
    key: 'gmv',
    label: 'Doanh số(₫)',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Tổng doanh số hàng bán tạo ra trong kỳ dữ liệu',
    sample: '320.000.000',
    aliases: ['doanh số(₫)', 'doanh so(d)', 'doanh số (₫)', 'doanh số', 'doanh so', 'gmv', 'doanh thu']
  },
  {
    key: 'salesVolume',
    label: 'Số đơn / Sản lượng bán',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Số đơn hoặc sản lượng bán trong kỳ; giá trị 0 vẫn được giữ nguyên',
    sample: '0',
    aliases: ['số đơn', 'so don', 'đơn hàng', 'don hang', 'orders', 'order', 'sales volume', 'sản lượng bán', 'san luong ban', 'số lượng bán', 'so luong ban']
  },
  {
    key: 'engagementRate',
    label: 'Tỷ lệ tương tác',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Tỷ lệ tương tác trung bình (like, share, comment) trên video',
    sample: '4.8%',
    aliases: ['tỷ lệ tương tác', 'ty le tuong tac', 'engagement', 'tương tác', 'engagement rate', 'tỷ lệ tương tác(%)', 'tỷ lệ tương tác (%)']
  },
  {
    key: 'videoCount',
    label: 'Lượt videos',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Số lượng video đăng tải trong chu kỳ đo dữ liệu',
    sample: '18',
    aliases: ['lượt videos', 'luot videos', 'số video', 'so video', 'video count', 'videos', 'lượt video', 'số clip', 'lượt clip']
  },
  {
    key: 'views',
    label: 'Lượt xem',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Tổng số lượt xem video tạo ra trong kỳ',
    sample: '1.450.000',
    aliases: ['lượt xem', 'luot xem', 'views', 'view count', 'tổng lượt xem', 'số lượt xem']
  },
  {
    key: 'dataPeriod',
    label: 'Phạm vi thời gian',
    category: 'Kalodata Discovery',
    required: false,
    description: 'Chu kỳ đo lường số liệu thống kê từ Kalodata (ví dụ: 26/07/2026 – 24/08/2026)',
    sample: '26/07/2026 – 24/08/2026',
    aliases: ['phạm vi thời gian', 'pham vi thoi gian', 'kỳ dữ liệu', 'ky du lieu', 'khoảng thời gian', 'chu kỳ', 'thời gian', 'time range', 'period', 'khung thời gian']
  }
];

// -------------------------------------------------------------
// 2. BOOKING OPERATIONS FIELD DEFINITIONS
// -------------------------------------------------------------
export const BOOKING_OPERATIONS_FIELD_DEFINITIONS: SystemFieldDef[] = [
  {
    key: 'creatorId',
    label: 'ID nhà sáng tạo / TikTok ID',
    category: 'Core ID',
    required: true,
    description: 'Unique ID của KOC trên TikTok (bắt đầu bằng @ hoặc ID định danh)',
    sample: '@linh.chaau',
    aliases: ['id nhà sáng tạo', 'id creator', 'tiktok id', 'tài khoản nst', 'tên tài khoản', 'username']
  },
  {
    key: 'creatorUrl',
    label: 'Link Creator (URL profile)',
    category: 'Core ID',
    required: false,
    description: 'Đường dẫn đến trang cá nhân TikTok của creator',
    sample: 'https://tiktok.com/@linh.chaau',
    aliases: ['link creator', 'link tiktok', 'link profile', 'url', 'trang cá nhân', 'profile link', 'link kênh']
  },
  {
    key: 'owner',
    label: 'PIC (Người phụ trách)',
    category: 'Contact & PIC',
    required: false,
    description: 'Nhân viên booking phụ trách creator này',
    sample: 'Xuân Huyền',
    aliases: ['pic', 'phụ trách', 'staff', 'người phụ trách', 'owner', 'nhân viên', 'staff booking']
  },
  {
    key: 'creatorInfo',
    label: 'Thông tin Creator (Tên, SĐT, Đ/C)',
    category: 'Contact & PIC',
    required: false,
    description: 'Thông tin liên hệ, SĐT Zalo, tên thật hoặc địa chỉ nhận hàng',
    sample: 'Thu Phương - 0392921503 - 21 Trần Phú, Q.1',
    aliases: ['thông tin creator', 'thông tin', 'sđt', 'địa chỉ', 'contact info', 'thông tin koc', 'liên hệ']
  },
  {
    key: 'gmv30d',
    label: 'GMV 30 days',
    category: 'Financial & Booking',
    required: false,
    description: 'Doanh số 30 ngày gần nhất (hỗ trợ "508,80 triệu", "17,24 triệu", "1,2 tỷ")',
    sample: '508,80 triệu',
    aliases: ['gmv 30 days', 'gmv 30 ngày', 'gmv30d', 'gmv', 'doanh số 30 ngày', 'doanh số 30d']
  },
  {
    key: 'quote',
    label: 'Báo giá (Cast)',
    category: 'Financial & Booking',
    required: false,
    description: 'Mức phí booking creator đề xuất',
    sample: '1.500.000 đ',
    aliases: ['báo giá', 'cast', 'giá cast', 'chi phí', 'quote', 'phí booking', 'thù lao']
  },
  {
    key: 'castingDate',
    label: 'Ngày báo cast',
    category: 'Financial & Booking',
    required: false,
    description: 'Ngày creator phản hồi mức báo giá',
    sample: '24/08/2026',
    aliases: ['ngày báo cast', 'ngày cast', 'ngày báo giá', 'casting date']
  },
  {
    key: 'bookingQuantity',
    label: 'Số lượng chốt Booking',
    category: 'Financial & Booking',
    required: false,
    description: 'Số lượng bài hoặc video chốt hợp tác',
    sample: '1',
    aliases: ['số lượng chốt booking', 'số lượng booking', 'sl chốt', 'booking quantity', 'sl booking']
  },
  {
    key: 'productName',
    label: 'Mẫu sản phẩm chọn',
    category: 'Product & Shipping',
    required: false,
    description: 'Tên dòng sản phẩm gửi trải nghiệm',
    sample: 'Vali STARGO GARDIS',
    aliases: ['mẫu sản phẩm chọn', 'sản phẩm', 'mẫu sản phẩm', 'product', 'tên sản phẩm']
  },
  {
    key: 'productVariant',
    label: 'Màu sắc chọn / Phân loại',
    category: 'Product & Shipping',
    required: false,
    description: 'Màu sắc hoặc size sản phẩm',
    sample: 'Xanh Navy / Size 24',
    aliases: ['màu sắc chọn', 'màu sắc', 'màu', 'variant', 'phân loại', 'size']
  },
  {
    key: 'quantity',
    label: 'Số lượng gửi',
    category: 'Product & Shipping',
    required: false,
    description: 'Số lượng hiện vật gửi tặng mẫu',
    sample: '1',
    aliases: ['số lượng gửi', 'số lượng mẫu', 'số lượng', 'sl gửi']
  },
  {
    key: 'item',
    label: 'Item (Phụ kiện đi kèm)',
    category: 'Product & Shipping',
    required: false,
    description: 'Mục sản phẩm hoặc mã SKU kho',
    sample: 'STARGO-GARDIS-NAVY-24',
    aliases: ['item', 'mã sp', 'sku', 'phụ kiện']
  },
  {
    key: 'creatorGroup',
    label: 'Nhóm Creator',
    category: 'Contact & PIC',
    required: false,
    description: 'Phân loại nhóm (Travel, Reviewer, Lifestyle, Daily Vlog)',
    sample: 'Travel / Lifestyle',
    aliases: ['nhóm creator', 'nhóm koc', 'creator group', 'tệp creator', 'phân loại creator', 'niche']
  },
  {
    key: 'firstContactDate',
    label: 'Ngày bắt đầu trao đổi',
    category: 'Contact & PIC',
    required: false,
    description: 'Ngày gửi tin nhắn tiếp cận đầu tiên',
    sample: '20/08/2026',
    aliases: ['ngày bắt đầu trao đổi', 'ngày liên hệ', 'ngày nhắn tin', 'first contact', 'ngày tiếp cận']
  },
  {
    key: 'trackingCode',
    label: 'Mã vận đơn GHTK / Vận chuyển',
    category: 'Product & Shipping',
    required: false,
    description: 'Mã theo dõi bưu kiện vận chuyển mẫu (GHTK, Viettel Post, J&T...)',
    sample: 'GHTK109823912',
    aliases: ['mã vận đơn ghtk', 'mã vận đơn', 'mã đơn', 'tracking code', 'vận đơn', 'mã ghtk']
  },
  {
    key: 'shippingDate',
    label: 'Ngày gửi hàng',
    category: 'Product & Shipping',
    required: false,
    description: 'Ngày xuất kho gửi bưu cục',
    sample: '25/08/2026',
    aliases: ['ngày gửi hàng', 'ngày gửi', 'ngày ship', 'shipping date', 'ngày xuất kho']
  },
  {
    key: 'receivedDate',
    label: 'Ngày nhận hàng',
    category: 'Product & Shipping',
    required: false,
    description: 'Ngày bưu cục báo KOC đã ký nhận',
    sample: '27/08/2026',
    aliases: ['ngày nhận hàng', 'ngày nhận', 'received date', 'koc đã nhận']
  },
  {
    key: 'plannedPostDate',
    label: 'Ngày air dự kiến',
    category: 'Content & Air',
    required: false,
    description: 'Hạn đăng bài dự kiến đã thống nhất',
    sample: '05/09/2026',
    aliases: ['ngày air dự kiến', 'lịch air dự kiến', 'ngày đăng dự kiến', 'planned air', 'deadline air', 'hạn air']
  },
  {
    key: 'videoDemo',
    label: 'Video demo (Link bản nháp)',
    category: 'Content & Air',
    required: false,
    description: 'Đường dẫn video xem trước để brand duyệt',
    sample: 'https://drive.google.com/file/d/...',
    aliases: ['video demo', 'demo', 'link demo', 'bản nháp', 'draft video']
  },
  {
    key: 'leaderConfirmation',
    label: 'Xác nhận từ leader',
    category: 'Content & Air',
    required: false,
    description: 'Trạng thái xác nhận của trưởng nhóm',
    sample: 'Đã duyệt',
    aliases: ['xác nhận từ leader', 'leader confirm', 'xác nhận leader']
  },
  {
    key: 'publishedContentUrl',
    label: 'Link video Air',
    category: 'Content & Air',
    required: false,
    description: 'Link bài đăng TikTok chính thức sau khi lên sóng',
    sample: 'https://tiktok.com/@linh.chaau/video/741294821',
    aliases: ['link video air', 'link video', 'link bài đăng', 'link bài air', 'published url', 'video link']
  },
  {
    key: 'actualPostDate',
    label: 'Ngày Air Thực tế',
    category: 'Content & Air',
    required: false,
    description: 'Ngày video được đăng tải công khai',
    sample: '06/09/2026',
    aliases: ['ngày air thực tế', 'ngày air', 'ngày đăng thực tế', 'actual air date', 'ngày lên bài']
  },
  {
    key: 'adsCode',
    label: 'Code Ads (Spark Ads Code)',
    category: 'Content & Air',
    required: false,
    description: 'Mã ủy quyền chạy quảng cáo TikTok Spark Ads',
    sample: '741294821_SPARK_ADS_AUTH',
    aliases: ['code ads', 'mã ads', 'mã quảng cáo', 'spark ads code', 'authorization code', 'mã spark ads']
  },
  {
    key: 'leaderApproval',
    label: 'Duyệt từ leader',
    category: 'Content & Air',
    required: false,
    description: 'Phê duyệt cuối cùng từ Quản lý chiến dịch',
    sample: 'Duyệt chạy Ads',
    aliases: ['duyệt từ leader', 'leader duyệt', 'trạng thái duyệt', 'phê duyệt']
  },
  {
    key: 'leaderNote',
    label: 'Note leader',
    category: 'Content & Air',
    required: false,
    description: 'Ghi chú và đánh giá của Leader về chất lượng clip',
    sample: 'Clip quay sáng, chuyển cảnh mượt, giữ contact tốt',
    aliases: ['note leader', 'ghi chú leader', 'lưu ý', 'ghi chú', 'nhận xét']
  }
];

// Backwards compatibility
export const SYSTEM_FIELD_DEFINITIONS: SystemFieldDef[] = BOOKING_OPERATIONS_FIELD_DEFINITIONS;

// -------------------------------------------------------------
// 3. SAVED GOOGLE SHEET MAPPING PROFILE ("Booking Sheet")
// -------------------------------------------------------------
export const DEFAULT_BOOKING_SHEET_MAPPING_PROFILE: GoogleSheetMappingProfile = {
  id: 'profile-booking-sheet',
  name: 'Booking Sheet',
  description: 'Cấu hình mapping chuẩn Booking Operations đồng bộ Google Sheet',
  targetType: 'booking',
  mappings: {
    owner: 'PIC',
    creatorId: 'ID nhà sáng tạo',
    creatorUrl: 'Link Creator',
    creatorInfo: 'Thông tin Creator',
    gmv30d: 'GMV 30 days',
    quote: 'Báo giá',
    productName: 'Mẫu sản phẩm chọn',
    productVariant: 'Màu sắc chọn',
    trackingCode: 'Mã vận đơn',
    plannedPostDate: 'Ngày Air dự kiến',
    actualPostDate: 'Ngày Air Thực tế',
    publishedContentUrl: 'Link video Air',
    adsCode: 'Code Ads',
    leaderApproval: 'Duyệt từ leader',
    leaderNote: 'Note leader'
  }
};

// Helper: Normalize string for matching
export function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[_\-\/\s\(\)\₫]+/g, ' ')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

// -------------------------------------------------------------
// AUTO-DETECT IMPORT TYPE & SOURCE
// -------------------------------------------------------------
export function detectImportTypeAndSource(headers: string[]): {
  detectedType: ImportType;
  detectedSource: string;
  isKalodata: boolean;
  confidence: number;
} {
  const normHeaders = headers.map(normalizeText);
  let kalodataScore = 0;
  let bookingScore = 0;

  // Kalodata specific headers
  const kalodataKeywords = [
    'tai khoan nst',
    'nst',
    'pham vi thoi gian',
    'ky du lieu',
    'link chi tiet tren kalodata',
    'kalodata',
    'luot videos',
    'luot video',
    'luot xem',
    'ty le tuong tac',
    'luong theo doi',
    'doanh so'
  ];

  // Booking Operations specific headers
  const bookingKeywords = [
    'ma van don',
    'ghtk',
    'bao gia',
    'cast',
    'mau san pham chon',
    'mau sac chon',
    'ngay air du kien',
    'lich air',
    'ngay air thuc te',
    'link video air',
    'code ads',
    'spark ads',
    'duyet tu leader',
    'note leader',
    'pic',
    'nguoi phu trach',
    'so luong chot booking',
    'item'
  ];

  for (const h of normHeaders) {
    for (const kw of kalodataKeywords) {
      if (h === kw || h.includes(kw)) {
        kalodataScore++;
        break;
      }
    }
    for (const kw of bookingKeywords) {
      if (h === kw || h.includes(kw)) {
        bookingScore++;
        break;
      }
    }
  }

  // Strong Kalodata signals
  const hasKalodataSignature = normHeaders.some(
    (h) => h.includes('tai khoan nst') || h.includes('kalodata') || h.includes('pham vi thoi gian')
  );

  if (hasKalodataSignature || kalodataScore >= 2) {
    return {
      detectedType: 'creator_discovery',
      detectedSource: 'Kalodata',
      isKalodata: true,
      confidence: Math.min(100, (kalodataScore / Math.max(1, kalodataKeywords.length)) * 150)
    };
  }

  return {
    detectedType: 'booking_operations',
    detectedSource: 'Excel / CSV',
    isKalodata: false,
    confidence: Math.min(100, (bookingScore / Math.max(1, bookingKeywords.length)) * 120)
  };
}

// -------------------------------------------------------------
// AUTO-MAP RAW HEADERS TO SYSTEM FIELDS
// -------------------------------------------------------------
export function autoMapHeaders(
  headers: string[],
  activeType?: ImportType
): Record<string, string> {
  const mapping: Record<string, string> = {};
  const usedSystemFields = new Set<string>();

  // If activeType not specified, auto-detect from headers
  const importType = activeType || detectImportTypeAndSource(headers).detectedType;
  const defs =
    importType === 'creator_discovery'
      ? CREATOR_DISCOVERY_FIELD_DEFINITIONS
      : BOOKING_OPERATIONS_FIELD_DEFINITIONS;

  for (const header of headers) {
    const normHeader = normalizeText(header);
    let matchedField: string | null = null;

    // RULE: Disallow mapping numeric metrics to creatorId
    const isNumericColumn =
      normHeader.includes('video') ||
      normHeader.includes('view') ||
      normHeader.includes('xem') ||
      normHeader.includes('doanh so') ||
      normHeader.includes('gmv') ||
      normHeader.includes('theo doi') ||
      normHeader.includes('follower') ||
      normHeader.includes('stt') ||
      normHeader.includes('so luong') ||
      normHeader.includes('tuong tac') ||
      normHeader.includes('engagement') ||
      normHeader.includes('don hang') ||
      normHeader.includes('order');

    // 1. Pass 1: Exact alias match
    for (const def of defs) {
      if (usedSystemFields.has(def.key)) continue;
      if (def.key === 'creatorId' && isNumericColumn) continue;

      for (const alias of def.aliases) {
        const normAlias = normalizeText(alias);
        if (normHeader === normAlias) {
          matchedField = def.key;
          break;
        }
      }
      if (matchedField) break;
    }

    // 2. Pass 2: Phrase / substring match (ONLY for aliases with length >= 4)
    if (!matchedField) {
      for (const def of defs) {
        if (usedSystemFields.has(def.key)) continue;
        if (def.key === 'creatorId' && isNumericColumn) continue;

        for (const alias of def.aliases) {
          const normAlias = normalizeText(alias);
          if (normAlias.length < 4) continue; // Skip short aliases like 'id', 'nst', 'sp' for fuzzy match

          if (normHeader.includes(normAlias) || normAlias.includes(normHeader)) {
            matchedField = def.key;
            break;
          }
        }
        if (matchedField) break;
      }
    }

    if (matchedField) {
      mapping[header] = matchedField;
      usedSystemFields.add(matchedField);
    } else {
      mapping[header] = 'ignore';
    }
  }

  return mapping;
}

// Parse GMV safely with unit conversion
export function parseGMV(raw: any): { value: number; raw: string; display: string; isValid: boolean } {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { value: 0, raw: '', display: '0 ₫', isValid: true };
  }

  const rawStr = String(raw).trim();
  const lower = rawStr.toLowerCase().replace(/\s+/g, '');

  try {
    // Check "tỷ" / "ty"
    if (lower.includes('tỷ') || lower.includes('ty')) {
      const numStr = lower.replace(/[^0-9,\.]/g, '').replace(',', '.');
      const num = parseFloat(numStr);
      if (!isNaN(num)) {
        const val = Math.round(num * 1000000000);
        return { value: val, raw: rawStr, display: formatVNDShort(val), isValid: true };
      }
    }

    // Check "triệu" / "trieu" / "tr" / "m"
    if (lower.includes('triệu') || lower.includes('trieu') || lower.endsWith('tr') || lower.endsWith('m')) {
      const numStr = lower.replace(/[^0-9,\.]/g, '').replace(',', '.');
      const num = parseFloat(numStr);
      if (!isNaN(num)) {
        const val = Math.round(num * 1000000);
        return { value: val, raw: rawStr, display: formatVNDShort(val), isValid: true };
      }
    }

    // Check "k"
    if (lower.endsWith('k')) {
      const numStr = lower.replace(/[^0-9,\.]/g, '').replace(',', '.');
      const num = parseFloat(numStr);
      if (!isNaN(num)) {
        const val = Math.round(num * 1000);
        return { value: val, raw: rawStr, display: formatVNDShort(val), isValid: true };
      }
    }

    // Standard number (e.g. 500,000 or 500.000 or 50000000)
    // Remove dots/commas when used as thousands separators
    let clean = rawStr.replace(/[^\d,\.]/g, '');
    if (clean.includes(',') && clean.includes('.')) {
      // European vs US format check
      if (clean.indexOf('.') < clean.indexOf(',')) {
        clean = clean.replace(/\./g, '').replace(',', '.');
      } else {
        clean = clean.replace(/,/g, '');
      }
    } else if (clean.includes('.')) {
      // Could be thousands separator if followed by 3 digits
      const parts = clean.split('.');
      if (parts.length > 1 && parts[parts.length - 1].length === 3) {
        clean = clean.replace(/\./g, '');
      }
    } else if (clean.includes(',')) {
      const parts = clean.split(',');
      if (parts.length > 1 && parts[parts.length - 1].length === 3) {
        clean = clean.replace(/,/g, '');
      } else {
        clean = clean.replace(',', '.');
      }
    }

    const val = parseFloat(clean);
    if (!isNaN(val)) {
      return { value: Math.round(val), raw: rawStr, display: formatVNDShort(val), isValid: true };
    }
  } catch (e) {
    // Do not crash
  }

  return { value: 0, raw: rawStr, display: rawStr, isValid: false };
}

// Helper: Format VND nicely
export function formatVNDShort(val: number): string {
  if (val >= 1000000000) {
    return `${(val / 1000000000).toFixed(1)} tỷ`;
  }
  if (val >= 1000000) {
    return `${(val / 1000000).toFixed(1)} tr`;
  }
  if (val >= 1000) {
    return `${(val / 1000).toFixed(0)}k`;
  }
  return `${val} ₫`;
}

// Parse Date safely
export function parseDate(raw: any): string | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // Handle Excel Serial Number (e.g. 45528)
  if (/^\d{5}$/.test(str)) {
    const serial = parseInt(str, 10);
    const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
    if (!isNaN(date.getTime())) {
      const d = String(date.getUTCDate()).padStart(2, '0');
      const m = String(date.getUTCMonth() + 1).padStart(2, '0');
      const y = date.getUTCFullYear();
      return `${d}/${m}/${y}`;
    }
  }

  // Check DD/MM/YYYY or DD-MM-YYYY
  const ddmmyyyy = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (ddmmyyyy) {
    const d = ddmmyyyy[1].padStart(2, '0');
    const m = ddmmyyyy[2].padStart(2, '0');
    const y = ddmmyyyy[3];
    return `${d}/${m}/${y}`;
  }

  // Check YYYY-MM-DD
  const yyyymmdd = str.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
  if (yyyymmdd) {
    const y = yyyymmdd[1];
    const m = yyyymmdd[2].padStart(2, '0');
    const d = yyyymmdd[3].padStart(2, '0');
    return `${d}/${m}/${y}`;
  }

  // If already standard, keep clean, else do not guess
  return str;
}

// Parse "Thông tin Creator" multi-line field
export function parseCreatorInfo(raw: any): {
  raw: string;
  phone?: string;
  name?: string;
  address?: string;
} {
  if (!raw) return { raw: '' };
  const rawStr = String(raw).trim();
  const lines = rawStr.split(/\r?\n|\s{2,}| - | \| /);

  // Phone regex Vietnam: 03, 05, 07, 08, 09 or +84
  const phoneRegex = /(?:(?:\+|00)84|0)[35789][0-9]{8}\b/;
  const phoneMatch = rawStr.match(phoneRegex);
  const phone = phoneMatch ? phoneMatch[0] : undefined;

  let name: string | undefined = undefined;
  let address: string | undefined = undefined;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed === phone || (phone && trimmed.includes(phone))) continue;

    // Detect address markers
    const lower = trimmed.toLowerCase();
    if (lower.includes('phố') || lower.includes('đường') || lower.includes('số') || lower.includes('quận') || lower.includes('huyện') || lower.includes('tỉnh') || lower.includes('hà nội') || lower.includes('hcm') || lower.includes('tp.')) {
      address = trimmed;
    } else if (!name && trimmed.length < 35 && !/\d/.test(trimmed)) {
      name = trimmed;
    }
  }

  return {
    raw: rawStr,
    phone,
    name,
    address
  };
}

// Create sample Excel workbook with multiple sheets
export function generateSampleExcelBuffer(): Uint8Array {
  const wb = XLSX.utils.book_new();

  const headers = [
    'STT',
    'PIC',
    'ID nhà sáng tạo',
    'Link Creator',
    'Thông tin Creator',
    'GMV 30 days',
    'Báo giá',
    'Ngày báo cast',
    'Số lượng chốt Booking',
    'Mẫu sản phẩm chọn',
    'Màu sắc chọn',
    'Số lượng gửi',
    'Item',
    'Nhóm Creator',
    'Ngày bắt đầu trao đổi',
    'Mã vận đơn GHTK',
    'Ngày gửi hàng',
    'Ngày nhận hàng',
    'Ngày air dự kiến',
    'Video demo',
    'Xác nhận từ leader',
    'Link video Air',
    'Ngày Air Thực tế',
    'Code Ads',
    'Duyệt từ leader',
    'Note leader'
  ];

  const sheet1Data = [
    headers,
    [
      1, 'Xuân Huyền', '@linh.chaau', 'https://tiktok.com/@linh.chaau',
      'Thu Phương\n0392921503\n21 Trần Phú, Q.1, TP.HCM',
      '508,80 triệu', '1.500.000 đ', '24/08/2026', 1,
      'Vali STARGO GARDIS', 'Xanh Navy', 1, 'STARGO-GARDIS-24',
      'Travel / Lifestyle', '20/08/2026', 'GHTK109823912',
      '25/08/2026', '27/08/2026', '05/09/2026',
      'https://drive.google.com/demo1', 'Đã xác nhận',
      'https://tiktok.com/@linh.chaau/video/741294821', '06/09/2026',
      '741294821_SPARK_ADS_AUTH', 'Duyệt chạy Ads', 'Clip quay sáng, bắt view tốt, đúng cam kết'
    ],
    [
      2, 'Xuân Huyền', '@namtravels', 'https://tiktok.com/@namtravels',
      'Hoàng Nam\n0918234882\n45 Nguyễn Huệ, Q.1, TP.HCM',
      '215,40 triệu', '2.000.000 đ', '25/08/2026', 1,
      'Vali SAKOS DIAMOND', 'Đen nhám', 1, 'SAKOS-DIA-20',
      'Travel Review', '21/08/2026', 'GHTK109823913',
      '26/08/2026', '28/08/2026', '08/09/2026',
      'https://drive.google.com/demo2', 'Đã xác nhận',
      'https://tiktok.com/@namtravels/video/741300129', '07/09/2026',
      '741300129_SPARK_ADS_AUTH', 'Duyệt chạy Ads', 'Nội dung thực tế, trải nghiệm vali bền bỉ'
    ],
    [
      3, 'Xuân Huyền', '@vietoutdoor', 'https://tiktok.com/@vietoutdoor',
      'Lê Quốc Việt\n0983112233\n12 Đống Đa, Hà Nội',
      '124,00 triệu', '1.200.000 đ', '26/08/2026', 1,
      'Balo SAKOS SMART', 'Xám ghi', 1, 'SAKOS-SMART-GR',
      'Camping / Phượt', '22/08/2026', 'GHTK109823914',
      '27/08/2026', '29/08/2026', '10/09/2026',
      'https://drive.google.com/demo3', 'Đã duyệt',
      'https://tiktok.com/@vietoutdoor/video/741400281', '09/09/2026',
      '741400281_SPARK_ADS', 'Duyệt chạy Ads', 'Review chống thấm nước rất trực quan'
    ],
    [
      4, 'Xuân Huyền', '@maichi_lifestyle', 'https://tiktok.com/@maichi_lifestyle',
      'Mai Chi\n0978998811\nCăn hộ Ecopark, Hưng Yên',
      '89,50 triệu', 'Freecast', '27/08/2026', 1,
      'Vali STARGO GARDIS', 'Hồng Pastel', 1, 'STARGO-GARDIS-20',
      'Lifestyle & Fashion', '23/08/2026', 'GHTK109823915',
      '28/08/2026', '30/08/2026', '12/09/2026',
      '', 'Chờ demo', '', '', '', 'Chờ duyệt', 'Đã gửi sản phẩm mẫu'
    ],
    [
      5, 'Xuân Huyền', '@dangminh.daily', 'https://tiktok.com/@dangminh.daily',
      'Đặng Minh\n0909123456\n88 Lê Lợi, Đà Nẵng',
      '340,00 triệu', '2.500.000 đ', '28/08/2026', 1,
      'Vali SAKOS LEADER', 'Xanh Rêu', 1, 'SAKOS-LEAD-24',
      'Business / Daily', '24/08/2026', 'GHTK109823916',
      '29/08/2026', '31/08/2026', '15/09/2026',
      '', 'Chờ video', '', '', '', 'Đã book', 'KOC xác nhận sẽ quay trong chuyến công tác'
    ]
  ];

  const sheet2Data = [
    headers,
    [
      1, 'Anh Thư', '@thubeauty.travel', 'https://tiktok.com/@thubeauty.travel',
      'Nguyễn Anh Thư\n0938445566\n77 Võ Văn Tần, Q.3, TP.HCM',
      '180,00 triệu', '1.800.000 đ', '25/08/2026', 1,
      'Túi du lịch SAKOS', 'Beige', 1, 'SAKOS-BAG-BE',
      'Beauty & Travel', '22/08/2026', 'GHTK109823917',
      '27/08/2026', '29/08/2026', '11/09/2026',
      'https://drive.google.com/demo4', 'Đã duyệt',
      'https://tiktok.com/@thubeauty.travel/video/741512', '10/09/2026',
      '741512_ADS_CODE', 'Duyệt', 'Video thẩm mỹ cao'
    ],
    [
      2, 'Anh Thư', '@hoanganh.xinchao', 'https://tiktok.com/@hoanganh.xinchao',
      'Hoàng Anh\n0966778899\n100 Cầu Giấy, Hà Nội',
      '95,20 triệu', 'Freecast', '26/08/2026', 1,
      'Vali STARGO GARDIS', 'Vàng Cát', 1, 'STARGO-GARDIS-20',
      'Vlog du lịch', '23/08/2026', 'GHTK109823918',
      '28/08/2026', '30/08/2026', '14/09/2026',
      '', 'Chờ gửi', '', '', '', 'Chờ duyệt', 'Đã book'
    ]
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);

  XLSX.utils.book_append_sheet(wb, ws1, 'STAFF BOOKING 4 - HUYỀN');
  XLSX.utils.book_append_sheet(wb, ws2, 'STAFF BOOKING 2 - THƯ');

  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
}

// Extract Google Sheet ID and GID from URL
export function parseGoogleSheetUrl(url: string): { isValid: boolean; sheetId: string | null; gid: string | null; error?: string } {
  try {
    const trimmed = url.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return { isValid: false, sheetId: null, gid: null, error: 'URL phải bắt đầu bằng https://' };
    }

    const parsed = new URL(trimmed);
    if (!parsed.hostname.endsWith('docs.google.com')) {
      return { isValid: false, sheetId: null, gid: null, error: 'Chỉ chấp nhận đường dẫn từ docs.google.com' };
    }

    // Match /spreadsheets/d/([a-zA-Z0-9-_]+)
    const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match || !match[1]) {
      return { isValid: false, sheetId: null, gid: null, error: 'Không tìm thấy Sheet ID trong đường dẫn' };
    }

    const sheetId = match[1];
    let gid: string | null = null;

    // Check search param or hash for gid
    if (parsed.searchParams.has('gid')) {
      gid = parsed.searchParams.get('gid');
    } else if (parsed.hash && parsed.hash.includes('gid=')) {
      const hashMatch = parsed.hash.match(/gid=(\d+)/);
      if (hashMatch) gid = hashMatch[1];
    }

    return { isValid: true, sheetId, gid };
  } catch (e) {
    return { isValid: false, sheetId: null, gid: null, error: 'Đường dẫn Google Sheet không hợp lệ' };
  }
}

// -------------------------------------------------------------
// SAMPLE KALODATA WORKBOOK GENERATOR (Creator Discovery)
// -------------------------------------------------------------
export function generateSampleKalodataBuffer(): Uint8Array {
  const wb = XLSX.utils.book_new();

  const headers = [
    'Phạm vi thời gian',
    'Tên nhà sáng tạo',
    'Tài khoản NST',
    'Lượng theo dõi',
    'Doanh số(₫)',
    'Tỷ lệ tương tác',
    'Lượt videos',
    'Lượt xem',
    'Link chi tiết trên Kalodata',
    'Link TikTok'
  ];

  const sampleRows = [
    headers,
    [
      '26/07/2026 – 24/08/2026',
      'Linh Châu Travel',
      '@linh.chaau',
      '250.000',
      '320.000.000',
      '4.8%',
      18,
      '1.450.000',
      'https://kalodata.com/creator/linh.chaau',
      'https://tiktok.com/@linh.chaau'
    ],
    [
      '26/07/2026 – 24/08/2026',
      'Hoàng Nam Outdoor',
      '@hoangnam.vlog',
      '180.000',
      '215.000.000',
      '3.9%',
      12,
      '980.000',
      'https://kalodata.com/creator/hoangnam.vlog',
      'https://tiktok.com/@hoangnam.vlog'
    ],
    [
      '26/07/2026 – 24/08/2026',
      'Thu Trang Review',
      '@thutrang_daily',
      '95.000',
      '89.000.000',
      '5.1%',
      24,
      '520.000',
      'https://kalodata.com/creator/thutrang_daily',
      'https://tiktok.com/@thutrang_daily'
    ],
    [
      '26/07/2026 – 24/08/2026',
      'Đặng Minh Business',
      '@dangminh.daily',
      '340.000',
      '410.000.000',
      '4.2%',
      15,
      '2.100.000',
      'https://kalodata.com/creator/dangminh.daily',
      'https://tiktok.com/@dangminh.daily'
    ],
    [
      '26/07/2026 – 24/08/2026',
      'Mai Chi Fashion & Lifestyle',
      '@maichi_lifestyle',
      '110.000',
      '145.000.000',
      '6.0%',
      20,
      '870.000',
      'https://kalodata.com/creator/maichi_lifestyle',
      'https://tiktok.com/@maichi_lifestyle'
    ]
  ];

  const ws = XLSX.utils.aoa_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Kalodata_Creators');

  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
}

