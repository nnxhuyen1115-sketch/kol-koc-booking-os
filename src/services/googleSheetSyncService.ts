import { getActiveTenantId } from './workspace';
import { BookingRecord, BookingConflictField } from '../types';
import { DEFAULT_GOOGLE_SHEET_CONFIG, DEFAULT_GOOGLE_SHEET_MAPPINGS } from '../data/mockBookingOperations';
import { normalizeProductName, getCanonicalProductName, getOrRegisterProductColor, registerOrGetProductColor } from '../utils/productColorCoding';

export interface SheetRowRecord {
  'PIC': string;
  'ID nhà sáng tạo': string;
  'Link Creator': string;
  'Thông tin Creator': string;
  'GMV 30 days': string;
  'Báo giá': string;
  'Ngày báo cast': string;
  'Số lượng chốt Booking': number | string;
  'Mẫu sản phẩm chọn': string;
  'Màu sắc chọn': string;
  'Số lượng gửi': number | string;
  'Item': string;
  'Nhóm Creator': string;
  'Ngày bắt đầu trao đổi': string;
  'Mã vận đơn GHTK': string;
  'Ngày gửi hàng': string;
  'Ngày nhận hàng': string;
  'Ngày air dự kiến': string;
  'Video demo': string;
  'Xác nhận từ leader': string;
  'Link video Air': string;
  'Ngày Air Thực tế': string;
  'Code Ads': string;
  'Số đơn KOC (update sau 15 ngày kể từ khi video được air)': number | string;
  'Duyệt từ leader': string;
  'Note leader': string;
  'bookingRecordId'?: string;
  'lastSyncedAt'?: string;
}

export interface GoogleSheetTabInfo {
  name: string;
  gid: string;
}

export interface ParsedGoogleSheetInfo {
  success: boolean;
  spreadsheetId: string;
  spreadsheetTitle: string;
  urlGid: string | null;
  tabs: GoogleSheetTabInfo[];
  resolvedTab: GoogleSheetTabInfo | null;
  isSingleTab: boolean;
  resolvedFromUrlGid: boolean;
  headers: string[];
  rowCount: number;
  columnCount: number;
  isBookingData: boolean;
  validationWarning: string | null;
  sampleRows: string[][];
  rawCsv?: string;
  error?: string;
  message?: string;
}

export interface GoogleSheetConnectionState {
  isConnected: boolean;
  sheetUrl: string;
  spreadsheetId: string;
  sheetId: string; // gid
  sheetTitle: string;
  tabName?: string;
  mappingProfile: string;
  lastSyncedAt: string;
  syncStatus: 'synced' | 'syncing' | 'has_changes' | 'error';
  totalSyncedRows?: number;
}

export const LEGACY_SHEET_CONN_KEY = 'kol_google_sheet_connection_v1';
// Mỗi công ty một kết nối Sheet riêng: công ty khác không kéo nhầm Sheet của công ty này.
const connKey = () => `${LEGACY_SHEET_CONN_KEY}:${getActiveTenantId() ?? 'none'}`;

export class GoogleSheetSyncService {
  private config = { ...DEFAULT_GOOGLE_SHEET_CONFIG };

  public getConnectionConfig(): GoogleSheetConnectionState {
    try {
      const stored = localStorage.getItem(connKey());
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to read Google Sheet connection state:', e);
    }
    return {
      isConnected: false,
      sheetUrl: '',
      spreadsheetId: '',
      sheetId: '',
      sheetTitle: '',
      mappingProfile: 'Standard Operations Mapping v2.1',
      lastSyncedAt: '',
      syncStatus: 'synced'
    };
  }

  public saveConnectionConfig(conn: Partial<GoogleSheetConnectionState>) {
    const current = this.getConnectionConfig();
    const updated: GoogleSheetConnectionState = {
      ...current,
      ...conn
    };
    try {
      localStorage.setItem(connKey(), JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save Google Sheet connection state:', e);
    }
    return updated;
  }

  /**
   * Accurate extraction of spreadsheetId and gid from Google Sheet URL (Requirement 1 & 2)
   */
  public parseUrl(url: string): { spreadsheetId: string | null; gid: string | null } {
    if (!url || typeof url !== 'string') {
      return { spreadsheetId: null, gid: null };
    }
    const matchId = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const spreadsheetId = matchId ? matchId[1] : null;

    let gid: string | null = null;
    const hashMatch = url.match(/[#&]gid=(\d+)/);
    const queryMatch = url.match(/[?&]gid=(\d+)/);

    if (hashMatch && hashMatch[1]) {
      gid = hashMatch[1];
    } else if (queryMatch && queryMatch[1]) {
      gid = queryMatch[1];
    }

    return { spreadsheetId, gid };
  }

  /**
   * Fetches spreadsheet title, tabs, and resolved tab data via server API
   */
  public async fetchSheetInfo(url: string, overrideGid?: string): Promise<ParsedGoogleSheetInfo> {
    try {
      const response = await fetch('/api/parse-google-sheet-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, overrideGid })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        return {
          success: false,
          spreadsheetId: data.spreadsheetId || '',
          spreadsheetTitle: data.spreadsheetTitle || '',
          urlGid: data.requestedGid || null,
          tabs: data.availableTabs || [],
          resolvedTab: null,
          isSingleTab: false,
          resolvedFromUrlGid: false,
          headers: [],
          rowCount: 0,
          columnCount: 0,
          isBookingData: false,
          validationWarning: null,
          sampleRows: [],
          error: data.error || 'error',
          message: data.message || 'Không thể đọc dữ liệu từ liên kết Google Sheet.'
        };
      }

      return {
        ...data,
        sampleRows: data.rowsSample || []
      };
    } catch (err: any) {
      return {
        success: false,
        spreadsheetId: '',
        spreadsheetTitle: '',
        urlGid: null,
        tabs: [],
        resolvedTab: null,
        isSingleTab: false,
        resolvedFromUrlGid: false,
        headers: [],
        rowCount: 0,
        columnCount: 0,
        isBookingData: false,
        validationWarning: null,
        sampleRows: [],
        error: 'network_error',
        message: 'Lỗi mạng khi kết nối tới dịch vụ đọc Google Sheet.'
      };
    }
  }

  /**
   * Converts raw sheet rows into structured BookingRecords
   * Strictly avoids using gid as Row ID, Creator ID or Booking ID (Requirement 8)
   */
  public convertRowsToBookingRecords(
    headers: string[],
    rows: string[][],
    context: {
      companyId?: string;
      campaignId?: string;
      campaignName?: string;
      productId?: string;
      sheetName?: string;
    } = {}
  ): BookingRecord[] {
    const cleanHeaders = headers.map((h) => h.trim().toLowerCase());

    const getVal = (row: string[], ...fieldCandidates: string[]): string => {
      for (const cand of fieldCandidates) {
        const cLower = cand.toLowerCase();
        const idx = cleanHeaders.findIndex(
          (h) => h === cLower || h.startsWith(cLower) || h.includes(cLower)
        );
        if (idx !== -1 && row[idx] !== undefined) {
          return row[idx].trim();
        }
      }
      return '';
    };

    const records: BookingRecord[] = [];
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    rows.forEach((row, idx) => {
      const creatorIdRaw = getVal(row, 'id nhà sáng tạo', 'creator id', 'id creator', 'creator');
      if (!creatorIdRaw) return; // Skip empty rows

      const pic = getVal(row, 'pic', 'phụ trách', 'owner');
      const link = getVal(row, 'link creator', 'url creator', 'link tiktok', 'link');
      const info = getVal(row, 'thông tin creator', 'thông tin', 'info');
      const gmv = getVal(row, 'gmv 30 days', 'gmv');
      const quote = getVal(row, 'báo giá', 'chi phí', 'quote');
      const castingDate = getVal(row, 'ngày báo cast', 'ngày cast');
      const bookingQtyStr = getVal(row, 'số lượng chốt booking', 'số lượng chốt');
      const bookingQty = Number(bookingQtyStr) || 0;

      // Product & Normalized Product ID (Requirement 1, 2, 5 & 10)
      const product = getCanonicalProductName(getVal(row, 'mẫu sản phẩm chọn', 'sản phẩm', 'san pham', 'product', 'tên sản phẩm'));
      const variant = getVal(row, 'màu sắc chọn', 'màu sắc', 'phân loại');
      const shippingQtyStr = getVal(row, 'số lượng gửi');
      const shippingQty = Number(shippingQtyStr) || 0;
      const item = getVal(row, 'item');
      const creatorGroup = getVal(row, 'nhóm creator', 'nhóm koc');
      const firstContactDate = getVal(row, 'ngày bắt đầu trao đổi');
      const trackingCode = getVal(row, 'mã vận đơn ghtk', 'mã vận đơn', 'tracking');
      const shippingDate = getVal(row, 'ngày gửi hàng');
      const receivedDate = getVal(row, 'ngày nhận hàng');
      const plannedPostDate = getVal(row, 'ngày air dự kiến', 'dự kiến air');
      const videoDemoUrl = getVal(row, 'video demo', 'link demo');
      const leaderConfirmation = getVal(row, 'xác nhận từ leader', 'xác nhận leader');
      const publishedContentUrl = getVal(row, 'link video air', 'link air', 'link video');
      const actualPostDate = getVal(row, 'ngày air thực tế', 'air thực tế');
      const adsCode = getVal(row, 'code ads', 'mã ads');
      const ordersStr = getVal(row, 'số đơn koc');
      const ordersAfter15Days = ordersStr !== '' && !isNaN(Number(ordersStr)) ? Number(ordersStr) : null;
      const leaderApproval = getVal(row, 'duyệt từ leader', 'leader duyệt');
      const leaderNote = getVal(row, 'note leader', 'ghi chú leader', 'note');

      // Campaign Name from sheet or context
      const campaignName = getVal(row, 'chiến dịch', 'chien dich', 'campaign', 'tên chiến dịch') || context.campaignName || '';

      // Creator Name
      let creatorName = creatorIdRaw.replace(/^@/, '');
      if (info) {
        const firstLine = info.split('\n')[0].replace(/[0-9]/g, '').trim();
        if (firstLine.length > 2) creatorName = firstLine;
      }

      // Generate stable internal record ID (Requirement 4: BK-2026-0001, or preserve sheet column)
      const existingSheetBookingId = getVal(row, 'bookingrecordid', 'mã booking', 'ma booking', 'id booking', 'booking id');
      const bookingRecordId = existingSheetBookingId || `BK-2026-${(idx + 1).toString().padStart(4, '0')}`;
      const creatorProfileId = undefined;

      // Stable Product ID derived from the raw selected product. A blank product stays blank
      // and is shown as missing data rather than being invented during import.
      const ws = context.companyId || getActiveTenantId() || '';
      // A sheet context productId may describe the import source, not this row.
      // Resolve identity from the actual selected product on each row.
      const regProduct = product ? getOrRegisterProductColor(product, undefined, ws) : null;
      const productId = regProduct?.productId;
      const colorKey = regProduct?.colorKey;

      // 4. STATUS MODEL — TÁCH 3 LOẠI (Requirement 3 & 4: Dựa trên dữ liệu thật, không đoán)
      const rawBookingStatus = getVal(row, 'trạng thái booking', 'trạng thái', 'booking status', 'status');
      const rawShippingStatus = getVal(row, 'trạng thái giao hàng', 'trạng thái vận chuyển', 'shipping status');
      const rawLeaderStatus = getVal(row, 'duyệt từ leader', 'xác nhận từ leader', 'leader approval', 'leader status');
      const rawContentStatus = getVal(row, 'trạng thái video', 'trạng thái nội dung', 'content status');

      // 4.1 Operational Booking Status
      let bookingStatus: any = 'Accepted';
      const bLower = rawBookingStatus.toLowerCase();
      if (bLower.includes('hoàn thành') || bLower === 'completed') {
        bookingStatus = 'Completed';
      } else if (bLower.includes('đã air') || bLower.includes('posted') || bLower.includes('đã đăng') || bLower.includes('lên clip')) {
        bookingStatus = 'Posted';
      } else if (bLower.includes('sẵn sàng') || bLower.includes('ready')) {
        bookingStatus = 'Ready to Air';
      } else if (bLower.includes('chờ duyệt') || bLower.includes('waiting leader')) {
        bookingStatus = 'Waiting Leader Approval';
      } else if (bLower.includes('chờ nội dung') || bLower.includes('waiting content') || bLower.includes('chờ clip')) {
        bookingStatus = 'Waiting Content';
      } else if (bLower.includes('đã nhận') || bLower === 'delivered') {
        bookingStatus = 'Delivered';
      } else if (bLower.includes('đang giao') || bLower.includes('đang vận chuyển') || bLower === 'in transit' || bLower === 'shipped') {
        bookingStatus = 'In Transit';
      } else if (bLower.includes('chờ vận đơn') || bLower.includes('chờ gửi') || bLower.includes('pending')) {
        bookingStatus = 'Shipping Pending';
      } else if (bLower.includes('đồng ý') || bLower === 'accepted') {
        bookingStatus = 'Accepted';
      } else {
        // Compute purely from actual real milestone fields
        if (publishedContentUrl || actualPostDate) {
          bookingStatus = ordersAfter15Days !== null ? 'Completed' : 'Posted';
        } else if (videoDemoUrl) {
          const leaderNorm = (leaderApproval || leaderConfirmation || '').toLowerCase();
          if (leaderNorm.includes('duyệt') || leaderNorm.includes('ok') || leaderNorm.includes('pass') || leaderNorm.includes('đạt')) {
            bookingStatus = 'Ready to Air';
          } else {
            bookingStatus = 'Waiting Leader Approval';
          }
        } else if (receivedDate) {
          bookingStatus = 'Waiting Content';
        } else if (trackingCode || shippingDate) {
          bookingStatus = 'In Transit';
        } else if (bookingQty > 0 || castingDate) {
          bookingStatus = 'Shipping Pending';
        } else {
          bookingStatus = 'Accepted';
        }
      }

      // 4.2 Shipping / Logistics Status
      let shippingStatus: any = 'pending';
      const sLower = rawShippingStatus.toLowerCase();
      if (sLower.includes('đã nhận') || sLower.includes('đã giao') || sLower === 'delivered') {
        shippingStatus = 'delivered';
      } else if (sLower.includes('đang giao') || sLower.includes('vận chuyển') || sLower === 'shipped') {
        shippingStatus = 'shipped';
      } else if (sLower.includes('hoàn') || sLower.includes('trả') || sLower === 'returned') {
        shippingStatus = 'returned';
      } else {
        if (receivedDate) {
          shippingStatus = 'delivered';
        } else if (trackingCode || shippingDate) {
          shippingStatus = 'shipped';
        } else {
          shippingStatus = 'pending';
        }
      }

      // 4.3 Leader Approval Status
      let leaderStatus: any = 'pending';
      const lNorm = (rawLeaderStatus || leaderApproval || leaderConfirmation || '').toLowerCase();
      if (lNorm.includes('duyệt') || lNorm.includes('ok') || lNorm.includes('pass') || lNorm.includes('approved') || lNorm.includes('đồng ý') || lNorm.includes('đạt')) {
        leaderStatus = 'approved';
      } else if (lNorm.includes('sửa') || lNorm.includes('chỉnh') || lNorm.includes('changes') || lNorm.includes('fix')) {
        leaderStatus = 'changes_requested';
      } else if (lNorm.includes('từ chối') || lNorm.includes('không') || lNorm.includes('reject')) {
        leaderStatus = 'rejected';
      } else if (publishedContentUrl) {
        leaderStatus = 'approved';
      } else {
        leaderStatus = 'pending';
      }

      // 4.4 Content Status
      let contentStatus: any = 'not_started';
      const cNorm = rawContentStatus.toLowerCase();
      if (cNorm.includes('posted') || cNorm.includes('đã air') || cNorm.includes('đã đăng')) {
        contentStatus = 'posted';
      } else if (cNorm.includes('approved') || cNorm.includes('đã duyệt')) {
        contentStatus = 'leader_approved';
      } else if (cNorm.includes('submitted') || cNorm.includes('demo')) {
        contentStatus = 'draft_submitted';
      } else {
        if (publishedContentUrl) {
          contentStatus = 'posted';
        } else if (leaderStatus === 'approved' && videoDemoUrl) {
          contentStatus = 'leader_approved';
        } else if (videoDemoUrl) {
          contentStatus = 'draft_submitted';
        } else {
          contentStatus = 'not_started';
        }
      }

      records.push({
        bookingRecordId,
        companyId: context.companyId || getActiveTenantId() || '',
        campaignId: context.campaignId || '',
        campaignName,
        productId,
        colorKey,
        creatorProfileId,
        ownerPic: pic,
        creatorId: creatorIdRaw.startsWith('@') ? creatorIdRaw : `@${creatorIdRaw}`,
        creatorName,
        creatorAvatar: undefined,
        avatar_url: null,
        avatar_source: 'placeholder',
        avatar_updated_at: null,
        creatorUrl: link,
        creatorInfoRaw: info,
        gmv,
        quote,
        castingDate,
        bookingQuantity: bookingQty,
        productName: product,
        productVariant: variant,
        shippingQuantity: shippingQty,
        item,
        creatorGroup,
        firstContactDate: firstContactDate || castingDate,
        trackingCode,
        shippingDate,
        receivedDate,
        plannedPostDate,
        videoDemoUrl,
        leaderConfirmation,
        publishedContentUrl,
        actualPostDate,
        adsCode,
        ordersAfter15Days,
        leaderApproval,
        leaderNote,
        createdAt: nowStr,
        updatedAt: nowStr,
        lastSyncedAt: nowStr,
        lastUpdatedBy: 'Google Sheet Import',
        bookingStatus,
        shippingStatus,
        contentStatus,
        leaderStatus,
        syncStatus: 'synced'
      });
    });

    return records;
  }

  public getConfig() {
    return { ...this.config };
  }

  public updateConfig(newConfig: Partial<typeof DEFAULT_GOOGLE_SHEET_CONFIG>) {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Transforms a BookingRecord to Google Sheet row according to field mappings
   */
  public recordToSheetRow(record: BookingRecord): SheetRowRecord {
    return {
      'PIC': record.ownerPic || '',
      'ID nhà sáng tạo': record.creatorId || '',
      'Link Creator': record.creatorUrl || '',
      'Thông tin Creator': record.creatorInfoRaw || '',
      'GMV 30 days': String(record.gmv || ''),
      'Báo giá': String(record.quote || ''),
      'Ngày báo cast': record.castingDate || '',
      'Số lượng chốt Booking': record.bookingQuantity || 1,
      'Mẫu sản phẩm chọn': record.productName || '',
      'Màu sắc chọn': record.productVariant || '',
      'Số lượng gửi': record.shippingQuantity || 1,
      'Item': record.item || '',
      'Nhóm Creator': record.creatorGroup || '',
      'Ngày bắt đầu trao đổi': record.firstContactDate || '',
      'Mã vận đơn GHTK': record.trackingCode || '',
      'Ngày gửi hàng': record.shippingDate || '',
      'Ngày nhận hàng': record.receivedDate || '',
      'Ngày air dự kiến': record.plannedPostDate || '',
      'Video demo': record.videoDemoUrl || '',
      'Xác nhận từ leader': record.leaderConfirmation || '',
      'Link video Air': record.publishedContentUrl || '',
      'Ngày Air Thực tế': record.actualPostDate || '',
      'Code Ads': record.adsCode || '',
      'Số đơn KOC (update sau 15 ngày kể từ khi video được air)':
        record.ordersAfter15Days !== undefined && record.ordersAfter15Days !== null
          ? record.ordersAfter15Days
          : '',
      'Duyệt từ leader': record.leaderApproval || '',
      'Note leader': record.leaderNote || '',
      'bookingRecordId': record.bookingRecordId,
      'lastSyncedAt': record.lastSyncedAt || new Date().toLocaleString('vi-VN')
    };
  }

  /**
   * Detects conflict between App BookingRecord and simulated or received Google Sheet record
   */
  public detectConflict(
    appRecord: BookingRecord,
    sheetValueCandidate: { field: string; value: string | number; label: string }
  ): BookingConflictField | null {
    const currentVal = (appRecord as any)[sheetValueCandidate.field];
    if (
      currentVal !== undefined &&
      currentVal !== null &&
      String(currentVal).trim() !== '' &&
      String(sheetValueCandidate.value).trim() !== '' &&
      String(currentVal).trim() !== String(sheetValueCandidate.value).trim()
    ) {
      return {
        field: sheetValueCandidate.field,
        label: sheetValueCandidate.label,
        appValue: currentVal,
        sheetValue: sheetValueCandidate.value
      };
    }
    return null;
  }

  /**
   * PUSH: App -> Google Sheet
   * A public Sheet reader cannot write to Google Sheets. Do not mark a local
   * edit as synced until a server-side Google OAuth write endpoint exists.
   */
  public async pushBooking(
    booking: BookingRecord,
    syncedBy: string = 'Xuân Huyền'
  ): Promise<{ success: boolean; record: BookingRecord; message: string }> {
    return {
      success: false,
      record: { ...booking, syncStatus: 'needs_sync' },
      message: 'Chưa thể ghi lên Google Sheet: ứng dụng chưa có Google OAuth/API ghi dữ liệu.'
    };
  }

  /**
   * PUSH ALL: Pushes all bookings marked as 'needs_sync'
   */
  public async pushAllNeedsSync(
    bookings: BookingRecord[],
    syncedBy: string = 'Xuân Huyền'
  ): Promise<{ updatedCount: number; updatedBookings: BookingRecord[] }> {
    return {
      updatedCount: 0,
      updatedBookings: bookings
    };
  }

  /**
   * PULL: Google Sheet -> App
   * Reads data from Sheet, matches unique records by bookingRecordId or (creatorId + campaignId/product),
   * avoids duplicates and identifies conflicts.
   */
  /**
   * PULL: Google Sheet -> App (Requirement 6, 7 & 9)
   * Fetches latest data from Google Sheet if connected, matches unique records by bookingRecordId
   * (or fallback: creatorId + product + campaign), avoids duplicates, and flags conflicts.
   */
  public async pullBookings(
    currentBookings: BookingRecord[]
  ): Promise<{
    pulledCount: number;
    conflictCount: number;
    updatedBookings: BookingRecord[];
    conflicts: { bookingId: string; conflict: BookingConflictField }[];
    lastSyncedAt: string;
    isLiveSheet: boolean;
  }> {
    const conn = this.getConnectionConfig();
    const nowTimeStr = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    // If connected to a live Google Sheet URL, fetch live data!
    if (conn.isConnected && conn.sheetUrl) {
      try {
        const liveInfo = await this.fetchSheetInfo(conn.sheetUrl, conn.sheetId);
        if (liveInfo.success && liveInfo.sampleRows && liveInfo.sampleRows.length > 0) {
          const sheetRecords = this.convertRowsToBookingRecords(
            liveInfo.headers,
            liveInfo.sampleRows,
            { sheetName: liveInfo.spreadsheetTitle }
          );

          const conflicts: { bookingId: string; conflict: BookingConflictField }[] = [];
          const updatedBookings: BookingRecord[] = [];
          const matchedSheetIds = new Set<string>();

          currentBookings.forEach((appRecord) => {
            // Priority 1: bookingRecordId match (Requirement 4)
            // Priority 2: creatorId + product + campaign fallback
            const sheetMatch = sheetRecords.find(
              (s) =>
                s.bookingRecordId === appRecord.bookingRecordId ||
                (s.creatorId.toLowerCase() === appRecord.creatorId.toLowerCase() &&
                  s.productName.toLowerCase() === appRecord.productName.toLowerCase())
            );

            if (sheetMatch) {
              matchedSheetIds.add(sheetMatch.bookingRecordId);

              // Check if app has unpushed edits
              if (appRecord.syncStatus === 'needs_sync') {
                // Check if sheet has different value on key fields
                const checkFields: Array<{ key: keyof BookingRecord; label: string }> = [
                  { key: 'plannedPostDate', label: 'Ngày Air dự kiến' },
                  { key: 'quote', label: 'Báo giá' },
                  { key: 'trackingCode', label: 'Mã vận đơn' },
                  { key: 'productVariant', label: 'Màu sắc sản phẩm' }
                ];

                let foundConflict: BookingConflictField | null = null;
                for (const f of checkFields) {
                  const appVal = String(appRecord[f.key] || '').trim();
                  const sheetVal = String(sheetMatch[f.key] || '').trim();
                  if (appVal && sheetVal && appVal !== sheetVal) {
                    foundConflict = {
                      field: f.key,
                      label: f.label,
                      appValue: appVal,
                      sheetValue: sheetVal
                    };
                    break;
                  }
                }

                if (foundConflict) {
                  conflicts.push({ bookingId: appRecord.bookingRecordId, conflict: foundConflict });
                  updatedBookings.push({
                    ...appRecord,
                    conflictData: foundConflict,
                    syncStatus: 'conflict'
                  });
                  return;
                }
              }

              // Normal sync update from sheet
              updatedBookings.push({
                ...appRecord,
                ownerPic: sheetMatch.ownerPic || appRecord.ownerPic,
                creatorId: sheetMatch.creatorId || appRecord.creatorId,
                creatorName: sheetMatch.creatorName || appRecord.creatorName,
                creatorUrl: sheetMatch.creatorUrl || appRecord.creatorUrl,
                gmv: sheetMatch.gmv || appRecord.gmv,
                quote: appRecord.syncStatus === 'needs_sync' ? appRecord.quote : sheetMatch.quote || appRecord.quote,
                productName: sheetMatch.productName || appRecord.productName,
                productId: sheetMatch.productId || appRecord.productId,
                colorKey: sheetMatch.colorKey || appRecord.colorKey,
                productVariant: sheetMatch.productVariant || appRecord.productVariant,
                trackingCode: sheetMatch.trackingCode || appRecord.trackingCode,
                shippingDate: sheetMatch.shippingDate || appRecord.shippingDate,
                receivedDate: sheetMatch.receivedDate || appRecord.receivedDate,
                plannedPostDate: sheetMatch.plannedPostDate || appRecord.plannedPostDate,
                publishedContentUrl: sheetMatch.publishedContentUrl || appRecord.publishedContentUrl,
                actualPostDate: sheetMatch.actualPostDate || appRecord.actualPostDate,
                adsCode: sheetMatch.adsCode || appRecord.adsCode,
                ordersAfter15Days: sheetMatch.ordersAfter15Days ?? appRecord.ordersAfter15Days,
                leaderApproval: sheetMatch.leaderApproval || appRecord.leaderApproval,
                leaderNote: sheetMatch.leaderNote || appRecord.leaderNote,
                bookingStatus: sheetMatch.bookingStatus || appRecord.bookingStatus,
                syncStatus: 'synced',
                lastSyncedAt: nowTimeStr
              });
            } else {
              updatedBookings.push(appRecord);
            }
          });

          // Append any newly discovered rows from Google Sheet
          sheetRecords.forEach((s) => {
            if (!matchedSheetIds.has(s.bookingRecordId)) {
              updatedBookings.push({
                ...s,
                syncStatus: 'synced',
                lastSyncedAt: nowTimeStr
              });
            }
          });

          // Save connection state
          this.saveConnectionConfig({
            lastSyncedAt: nowTimeStr,
            syncStatus: conflicts.length > 0 ? 'has_changes' : 'synced',
            totalSyncedRows: updatedBookings.length
          });

          return {
            pulledCount: updatedBookings.length,
            conflictCount: conflicts.length,
            updatedBookings,
            conflicts,
            lastSyncedAt: nowTimeStr,
            isLiveSheet: true
          };
        }
      } catch (e) {
        console.warn('Live Google Sheet pull error:', e);
      }

      // A connected source that cannot be read is an error, not a successful
      // local refresh. Preserve records and their last verified sync time.
      this.saveConnectionConfig({ syncStatus: 'error' });
      return {
        pulledCount: 0,
        conflictCount: 0,
        updatedBookings: currentBookings,
        conflicts: [],
        lastSyncedAt: conn.lastSyncedAt,
        isLiveSheet: false
      };
    }

    // No live source is connected, so leave local state untouched.
    let conflictCount = 0;
    const conflicts: { bookingId: string; conflict: BookingConflictField }[] = [];

    const updatedBookings = currentBookings.map((rec) => {
      if (rec.conflictData) {
        conflictCount++;
        conflicts.push({ bookingId: rec.bookingRecordId, conflict: rec.conflictData });
        return rec;
      }
      return rec;
    });

    this.saveConnectionConfig({
      syncStatus: 'error'
    });

    return {
      pulledCount: updatedBookings.length,
      conflictCount,
      updatedBookings,
      conflicts,
      lastSyncedAt: conn.lastSyncedAt,
      isLiveSheet: false
    };
  }

  /**
   * SYNC: Full 2-way sync for a single booking
   */
  public async syncBooking(booking: BookingRecord): Promise<BookingRecord> {
    const result = await this.pushBooking(booking);
    return result.record;
  }
}

export const googleSheetSyncService = new GoogleSheetSyncService();
