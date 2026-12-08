import React, { useEffect, useState } from 'react';
import { Loader2, UploadCloud, X } from 'lucide-react';
import type { BookingRecord } from '../../types';
import { records, replaceCollection } from '../../services/workspace';
import { legacyCampaignRepository, legacyCreatorRepository, legacyImportRepository } from '../../services/storage';
import { resetServerRepositories } from '../../services/storage/ServerRepositories';
import { LEGACY_SHEET_CONN_KEY } from '../../services/googleSheetSyncService';
import { STARGO_PRODUCTS } from '../../data/mockData';

/**
 * Trước khi có framework, app lưu booking/creator trong TRÌNH DUYỆT (dùng chung cho mọi tài khoản trên máy).
 * Chủ công ty bấm để chuyển dữ liệu đó vào công ty đang chọn trên server; kiểm tra đủ số lượng rồi mới xóa bản trong trình duyệt.
 * Không tự chạy, không chuyển cho người không phải chủ công ty.
 */

const LEGACY_BOOKINGS_KEY = 'kol_booking_operations_user_records';
/** Sản phẩm trước đây ghi cứng trong code thuộc workspace cũ này. */
const LEGACY_WORKSPACE_ID = 'travel-gear';

interface LegacyData {
  bookings: BookingRecord[];
  creators: Awaited<ReturnType<typeof legacyCreatorRepository.getAll>>;
  campaigns: Awaited<ReturnType<typeof legacyCampaignRepository.getAll>>;
  imports: Awaited<ReturnType<typeof legacyImportRepository.getHistory>>;
  sheet: string | null;
}

const readLegacy = async (): Promise<LegacyData> => {
  let bookings: BookingRecord[] = [];
  try {
    const raw = localStorage.getItem(LEGACY_BOOKINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) bookings = parsed;
  } catch {
    bookings = [];
  }
  const safe = async <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
  return {
    bookings,
    creators: await safe(legacyCreatorRepository.getAll()),
    campaigns: await safe(legacyCampaignRepository.getAll()),
    imports: await safe(legacyImportRepository.getHistory()),
    sheet: localStorage.getItem(LEGACY_SHEET_CONN_KEY)
  };
};

export const LegacyDataImport: React.FC<{ tenantId: string; tenantName: string; onImported: () => void; toast: (t: string, d?: string, type?: 'success' | 'error' | 'info' | 'warning') => void }> = ({ tenantId, tenantName, onImported, toast }) => {
  const [legacy, setLegacy] = useState<LegacyData | null>(null);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('fw.legacy.hide') === '1');

  useEffect(() => {
    readLegacy().then(setLegacy);
  }, []);
  if (hidden || !legacy) return null;
  const total = legacy.bookings.length + legacy.creators.length + legacy.campaigns.length;
  if (total === 0) return null;

  const move = async () => {
    setBusy(true);
    try {
      const own = <T extends { companyId?: string }>(x: T): T => ({ ...x, companyId: tenantId });
      const products = legacy.bookings.length ? STARGO_PRODUCTS.filter((p) => p.companyId === LEGACY_WORKSPACE_ID).map(own) : [];
      await replaceCollection('bookings', legacy.bookings.map(own), tenantId);
      if (legacy.creators.length) await records.put('creators', legacy.creators.map(own), { tenantId });
      if (legacy.campaigns.length) await records.put('campaigns', legacy.campaigns.map(own), { tenantId });
      if (legacy.imports.length) await records.put('imports', legacy.imports, { tenantId });
      if (products.length) await records.put('products', products, { tenantId });
      // Kiểm tra đủ số lượng trên server rồi mới xóa bản trong trình duyệt.
      const [b, c] = await Promise.all([records.list('bookings', tenantId), records.list('creators', tenantId)]);
      if (b.length < legacy.bookings.length || c.length < legacy.creators.length) throw new Error('Server chưa nhận đủ dữ liệu; bản trong trình duyệt được giữ nguyên.');
      if (legacy.sheet) localStorage.setItem(`${LEGACY_SHEET_CONN_KEY}:${tenantId}`, legacy.sheet);
      localStorage.removeItem(LEGACY_BOOKINGS_KEY);
      localStorage.removeItem(LEGACY_SHEET_CONN_KEY);
      await Promise.all([
        legacyCreatorRepository.resetToDefaults([]),
        legacyCampaignRepository.resetToDefaults([]),
        legacyImportRepository.clearAll()
      ]).catch(() => undefined);
      resetServerRepositories();
      toast('Đã chuyển dữ liệu', `${legacy.bookings.length} booking, ${legacy.creators.length} creator vào ${tenantName}.`, 'success');
      onImported();
    } catch (e) {
      toast('Chưa chuyển được dữ liệu', e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
      <UploadCloud className="w-5 h-5 shrink-0" />
      <div className="flex-1 min-w-[240px]">
        <b>Trình duyệt này còn dữ liệu cũ chưa thuộc công ty nào:</b> {legacy.bookings.length} booking, {legacy.creators.length} creator, {legacy.campaigns.length} campaign
        {legacy.sheet ? ', kết nối Google Sheet' : ''}. Chuyển vào <b>{tenantName}</b> để chỉ thành viên công ty này xem được; bản trong trình duyệt sẽ được xóa sau khi server nhận đủ.
      </div>
      <button disabled={busy} onClick={move} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-50">
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />} Chuyển vào {tenantName}
      </button>
      <button className="text-amber-700 hover:text-amber-900" title="Ẩn trong phiên này" onClick={() => (sessionStorage.setItem('fw.legacy.hide', '1'), setHidden(true))}><X className="w-4 h-4" /></button>
    </div>
  );
};
