import React, { useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  FileText,
  AlertTriangle
} from 'lucide-react';
import { BookingRecord } from '../../types';
import { DEFAULT_GOOGLE_SHEET_MAPPINGS } from '../../data/mockBookingOperations';
import { ProductBadge } from '../common/ProductBadge';

interface ExcelImportWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (records: BookingRecord[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const ExcelImportWizardModal: React.FC<ExcelImportWizardModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
  onShowToast
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [fileName, setFileName] = useState('Booking_Operations_Internal.xlsx');
  const [selectedSheet, setSelectedSheet] = useState('TheoDoi_Booking_2026');

  // Excel parsed demo records
  const [parsedRecords] = useState<BookingRecord[]>([
    {
      bookingRecordId: 'BK-EXCEL-001',
      companyId: 'travel-gear',
      campaignId: 'camp-travel-sep-2026',
      campaignName: 'Travel Creator September - STARGO GARDIS',
      productId: 'p-1',
      creatorProfileId: 'c-1',
      ownerPic: 'Xuân Huyền',
      creatorId: '@linh.chaau',
      creatorName: 'Linh Châu',
      avatar_url: null,
      avatar_source: 'placeholder',
      avatar_updated_at: null,
      creatorUrl: 'https://www.tiktok.com/@linh.chaau',
      creatorInfoRaw: 'Linh Châu • 185K followers • Sài Gòn',
      gmv: '185.000.000 ₫',
      quote: '1.500.000 ₫',
      castingDate: '10/09/2026',
      bookingQuantity: 1,
      productName: 'STARGO GARDIS',
      productVariant: 'Hồng Pastel',
      shippingQuantity: 1,
      item: 'Vali STARGO GARDIS 20 inch',
      creatorGroup: 'Top Tier Travel',
      firstContactDate: '08/09/2026',
      trackingCode: 'GHTK1767368001',
      shippingDate: '12/09/2026',
      receivedDate: '14/09/2026',
      plannedPostDate: '22/09/2026',
      videoDemoUrl: 'https://drive.google.com/file/d/demo-linhchau',
      leaderConfirmation: 'Đã duyệt demo video',
      publishedContentUrl: 'https://www.tiktok.com/@linh.chaau/video/7391823901',
      actualPostDate: '24/09/2026',
      adsCode: 'spark_ads_8918231',
      ordersAfter15Days: 248,
      leaderApproval: 'Đạt KPI xuất sắc',
      leaderNote: 'Creator trả video chất lượng cao.',
      createdAt: '08/09/2026',
      updatedAt: '28/09/2026',
      lastSyncedAt: '28/09/2026',
      lastUpdatedBy: 'Excel Import',
      bookingStatus: 'Completed',
      shippingStatus: 'delivered',
      contentStatus: 'posted',
      leaderStatus: 'approved',
      syncStatus: 'synced'
    },
    {
      bookingRecordId: 'BK-EXCEL-002',
      companyId: 'travel-gear',
      campaignId: 'camp-travel-sep-2026',
      campaignName: 'Travel Creator September - STARGO GARDIS',
      productId: 'p-1',
      creatorProfileId: 'c-2',
      ownerPic: 'Xuân Huyền',
      creatorId: '@baongoc.beauty',
      creatorName: 'Bảo Ngọc',
      avatar_url: null,
      avatar_source: 'placeholder',
      avatar_updated_at: null,
      creatorUrl: 'https://www.tiktok.com/@baongoc.beauty',
      creatorInfoRaw: 'Bảo Ngọc • 320K followers • Hà Nội',
      gmv: '290.000.000 ₫',
      quote: '2.000.000 ₫',
      castingDate: '14/09/2026',
      bookingQuantity: 1,
      productName: 'STARGO GARDIS',
      productVariant: 'Vàng Chanh',
      shippingQuantity: 1,
      item: 'Vali STARGO GARDIS 20',
      creatorGroup: 'Lifestyle Review',
      firstContactDate: '11/09/2026',
      trackingCode: '1767368624',
      shippingDate: '16/09/2026',
      receivedDate: '18/09/2026',
      plannedPostDate: '29/09/2026',
      videoDemoUrl: 'https://drive.google.com/demo-baongoc',
      leaderConfirmation: 'Đã duyệt demo ngày 26/09',
      publishedContentUrl: '',
      actualPostDate: '',
      adsCode: 'spark_ads_992144',
      ordersAfter15Days: null,
      leaderApproval: 'Đã duyệt demo, chờ Air',
      leaderNote: 'Lên bài đúng hạn',
      createdAt: '11/09/2026',
      updatedAt: '28/09/2026',
      lastSyncedAt: '28/09/2026',
      lastUpdatedBy: 'Excel Import',
      bookingStatus: 'Ready to Air',
      shippingStatus: 'delivered',
      contentStatus: 'leader_approved',
      leaderStatus: 'approved',
      syncStatus: 'synced'
    },
    {
      bookingRecordId: 'BK-EXCEL-003',
      companyId: 'travel-gear',
      campaignId: 'camp-travel-sep-2026',
      campaignName: 'Travel Creator September - STARGO GARDIS',
      productId: 'p-1',
      creatorProfileId: 'c-5',
      ownerPic: 'Xuân Huyền',
      creatorId: '@thuha.home',
      creatorName: 'Thu Hà',
      creatorAvatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=200&auto=format&fit=crop&q=80',
      creatorUrl: 'https://www.tiktok.com/@thuha.home',
      creatorInfoRaw: 'Thu Hà • 98K followers • Hà Nội',
      gmv: '75.000.000 ₫',
      quote: '800.000 ₫',
      castingDate: '12/09/2026',
      bookingQuantity: 1,
      productName: 'STARGO GARDIS',
      productVariant: 'Hồng Pastel',
      shippingQuantity: 1,
      item: 'Vali STARGO GARDIS 20 inch',
      creatorGroup: 'Family & Mom Travel',
      firstContactDate: '09/09/2026',
      trackingCode: '1767368624',
      shippingDate: '15/09/2026',
      receivedDate: '17/09/2026',
      plannedPostDate: '25/09/2026',
      videoDemoUrl: '',
      leaderConfirmation: 'Cần follow-up giục demo',
      publishedContentUrl: '',
      actualPostDate: '',
      adsCode: '',
      ordersAfter15Days: null,
      leaderApproval: 'Trễ hạn gửi video',
      leaderNote: 'Đã nhắn KOC qua Zalo',
      createdAt: '09/09/2026',
      updatedAt: '27/09/2026',
      lastSyncedAt: '28/09/2026',
      lastUpdatedBy: 'Excel Import',
      bookingStatus: 'Waiting Content',
      shippingStatus: 'delivered',
      contentStatus: 'not_started',
      leaderStatus: 'changes_requested',
      syncStatus: 'synced'
    },
    {
      bookingRecordId: 'BK-EXCEL-004',
      companyId: 'travel-gear',
      campaignId: 'camp-travel-sep-2026',
      campaignName: 'Travel Creator September - STARGO GARDIS',
      productId: 'p-1',
      creatorProfileId: 'c-7',
      ownerPic: 'Minh Đức',
      creatorId: '@trongnhan.travel',
      creatorName: 'Trọng Nhân',
      creatorAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
      creatorUrl: 'https://www.tiktok.com/@trongnhan.travel',
      creatorInfoRaw: 'Trọng Nhân • 88K followers • Nha Trang',
      gmv: '62.000.000 ₫',
      quote: 'Freecast',
      castingDate: '16/09/2026',
      bookingQuantity: 1,
      productName: 'STARGO GARDIS',
      productVariant: 'Đen Nhám',
      shippingQuantity: 1,
      item: 'Vali STARGO GARDIS 20 inch',
      creatorGroup: 'Outdoor Traveler',
      firstContactDate: '13/09/2026',
      trackingCode: 'GHTK1767361100',
      shippingDate: '18/09/2026',
      receivedDate: '20/09/2026',
      plannedPostDate: '27/09/2026',
      videoDemoUrl: 'https://drive.google.com/demo-trongnhan',
      leaderConfirmation: 'Đã duyệt video Air',
      publishedContentUrl: 'https://www.tiktok.com/@trongnhan.travel/video/7391992812',
      actualPostDate: '27/09/2026',
      adsCode: 'spark_nhan_192',
      ordersAfter15Days: null,
      leaderApproval: 'Đã đăng bài',
      leaderNote: 'Chuyển đổi tốt',
      createdAt: '13/09/2026',
      updatedAt: '27/09/2026',
      lastSyncedAt: '28/09/2026',
      lastUpdatedBy: 'Excel Import',
      bookingStatus: 'Posted',
      shippingStatus: 'delivered',
      contentStatus: 'posted',
      leaderStatus: 'approved',
      syncStatus: 'synced'
    }
  ]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirmImport(parsedRecords);
    onShowToast(
      'Upload Excel thành công',
      `Đã nạp ${parsedRecords.length} Booking records từ tệp ${fileName} vào hệ thống.`,
      'success'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-rose-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-rose-600 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-inner">
              <UploadCloud className="w-6 h-6 text-blue-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base">Upload file Excel Booking</h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white">
                  .xlsx / .csv
                </span>
              </div>
              <p className="text-xs text-blue-100 mt-0.5">
                Nhập file bảng tính Excel để khởi tạo dữ liệu Booking Operations
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex items-center justify-between text-xs shrink-0 overflow-x-auto">
          {[
            { num: 1, label: '1. Upload' },
            { num: 2, label: '2. Chọn Sheet' },
            { num: 3, label: '3. Mapping' },
            { num: 4, label: '4. Preview' },
            { num: 5, label: '5. Import' }
          ].map((s) => (
            <div
              key={s.num}
              className={`flex items-center gap-2 font-semibold whitespace-nowrap ${
                currentStep === s.num
                  ? 'text-rose-600'
                  : currentStep > s.num
                  ? 'text-emerald-700'
                  : 'text-slate-400'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  currentStep === s.num
                    ? 'bg-rose-500 text-white shadow-xs'
                    : currentStep > s.num
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {currentStep > s.num ? '✓' : s.num}
              </span>
              <span>{s.label}</span>
              {s.num < 5 && <span className="text-slate-300 ml-2">›</span>}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* STEP 1: Upload */}
          {currentStep === 1 && (
            <div className="max-w-xl mx-auto py-6 space-y-4">
              <div className="border-2 border-dashed border-rose-300 rounded-2xl p-8 text-center bg-rose-50/20 hover:bg-rose-50/50 transition-colors cursor-pointer">
                <UploadCloud className="w-12 h-12 text-rose-500 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-800">Kéo thả file Excel hoặc click để chọn</h4>
                <p className="text-xs text-slate-500 mt-1">Hỗ trợ định dạng .xlsx, .xls, .csv (tối đa 50MB)</p>
                <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-700 shadow-2xs">
                  <FileText className="w-3.5 h-3.5" />
                  <span>{fileName}</span>
                  <span className="text-emerald-700 font-bold">✓ Đã sẵn sàng</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Chọn Sheet */}
          {currentStep === 2 && (
            <div className="max-w-xl mx-auto py-4 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 text-center">Chọn Worksheet trong file Excel</h4>
              {['TheoDoi_Booking_2026', 'Tiktok_Shop_Q3', 'Lich_Air_Video'].map((sheet) => (
                <label
                  key={sheet}
                  onClick={() => setSelectedSheet(sheet)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer ${
                    selectedSheet === sheet
                      ? 'border-rose-500 bg-rose-50/40 ring-1 ring-rose-300'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-slate-500" />
                    <span className="text-xs font-semibold text-slate-800">{sheet}</span>
                  </div>
                  {selectedSheet === sheet && <span className="text-xs font-bold text-rose-600">Đã chọn ✓</span>}
                </label>
              ))}
            </div>
          )}

          {/* STEP 3: Mapping */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Khớp nối cột Excel</h4>
                  <p className="text-xs text-slate-500">Tự động nhận diện 25 cột dữ liệu nghiệp vụ</p>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Tự động khớp 100%
                </span>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="p-2.5">Cột Excel</th>
                      <th className="p-2.5">Trường hệ thống</th>
                      <th className="p-2.5">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {Object.entries(DEFAULT_GOOGLE_SHEET_MAPPINGS).slice(0, 10).map(([k, v]) => (
                      <tr key={k}>
                        <td className="p-2 font-semibold text-slate-800">{v.sheetHeader}</td>
                        <td className="p-2 font-mono text-rose-700">{k}</td>
                        <td className="p-2 text-emerald-700">✓ Đã khớp</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 4: PREVIEW TRƯỚC KHI IMPORT */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h4 className="text-sm font-bold text-slate-900">Preview dữ liệu Excel</h4>
                <p className="text-xs text-slate-500">Xem trước {parsedRecords.length} dòng sẽ được tạo thành Booking records</p>
              </div>

              {/* 5 Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Tổng số dòng</span>
                  <div className="text-lg font-bold text-slate-900">{parsedRecords.length}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 uppercase font-semibold block">Dòng hợp lệ</span>
                  <div className="text-lg font-bold text-emerald-800">{parsedRecords.length}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-200">
                  <span className="text-[10px] text-rose-700 uppercase font-semibold block">Dòng lỗi</span>
                  <div className="text-lg font-bold text-rose-800">0</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200">
                  <span className="text-[10px] text-amber-700 uppercase font-semibold block">Creator trùng</span>
                  <div className="text-lg font-bold text-amber-800">0</div>
                </div>
                <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-200">
                  <span className="text-[10px] text-purple-700 uppercase font-semibold block">Booking mới</span>
                  <div className="text-lg font-bold text-purple-800">{parsedRecords.length}</div>
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                  <thead className="bg-slate-50 border-b text-[11px] text-slate-600 font-semibold">
                    <tr>
                      <th className="p-2">Creator</th>
                      <th className="p-2">PIC</th>
                      <th className="p-2">Sản phẩm</th>
                      <th className="p-2">Mã vận đơn</th>
                      <th className="p-2 text-center">Air dự kiến</th>
                      <th className="p-2">Leader status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {parsedRecords.map((r) => (
                      <tr key={r.bookingRecordId}>
                        <td className="p-2 font-semibold text-slate-900">{r.creatorName || r.creatorId}</td>
                        <td className="p-2">{r.ownerPic}</td>
                        <td className="p-2">
                          <ProductBadge name={r.productName} productId={r.productId} size="sm" />
                        </td>
                        <td className="p-2 font-mono">{r.trackingCode || '—'}</td>
                        <td className="p-2 text-center font-mono">{r.plannedPostDate || '—'}</td>
                        <td className="p-2">{r.leaderApproval}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 5: Import Confirm */}
          {currentStep === 5 && (
            <div className="max-w-xl mx-auto py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-md">
                <Check className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Xác nhận Import {parsedRecords.length} Booking records từ Excel
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Dữ liệu chỉ xuất hiện trên bảng theo dõi sau khi bạn xác nhận import tại bước này.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between shrink-0">
          {currentStep > 1 ? (
            <button
              onClick={() => setCurrentStep((prev) => (prev - 1) as any)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800">
              Hủy
            </button>

            {currentStep < 5 ? (
              <button
                onClick={() => setCurrentStep((prev) => (prev + 1) as any)}
                className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleConfirm}
                className="px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl transition-all shadow-md shadow-emerald-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>[ Xác nhận Import vào hệ thống ]</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
