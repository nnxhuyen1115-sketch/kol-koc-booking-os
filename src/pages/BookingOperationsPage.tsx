import React, { useState, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  Search,
  Plus,
  Download,
  X,
  Trash2,
  Check,
  ChevronDown
} from 'lucide-react';
import {
  BookingRecord,
  Company,
  Campaign,
  Product
} from '../types';
import { BookingOperationsTable } from '../components/bookingOperations/BookingOperationsTable';
import { BookingDetailDrawer } from '../components/bookingOperations/BookingDetailDrawer';
import { CreateBookingModal } from '../components/bookingOperations/CreateBookingModal';
import { exportBookingsToExcel } from '../utils/bookingExport';
import {
  getProductColor,
  normalizeProductName,
  hasAssignedProduct,
  productIdFromName,
  backfillProductColors,
  getOrRegisterProductColor,
} from '../utils/productColorCoding';
import { currentUser } from '../data/currentUser';

interface BookingOperationsPageProps {
  activeCompany: Company;
  companies: Company[];
  campaigns: Campaign[];
  products: Product[];
  bookings: BookingRecord[];
  onUpdateBookings: (updatedBookings: BookingRecord[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  initialFilter?: string | null;
  initialBookingId?: string | null;
  onInitialBookingOpened?: () => void;
}

type FilterOption = { value: string; label: string; dotClassName?: string };

const BookingFilterDropdown: React.FC<{
  ariaLabel: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}> = ({ ariaLabel, value, options, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', closeWithEscape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', closeWithEscape);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative z-20">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-9 max-w-[240px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition-all duration-200 hover:border-rose-200 hover:bg-rose-50/40 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-200"
      >
        {selectedOption?.dotClassName && <span className={`h-2 w-2 shrink-0 rounded-full ${selectedOption.dotClassName}`} />}
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown className={`ml-auto h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div role="listbox" aria-label={ariaLabel} className="absolute right-0 z-50 mt-2 max-h-72 min-w-[220px] overflow-y-auto rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl animate-in fade-in slide-in-from-top-1 zoom-in-95 duration-150">
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => { onChange(option.value); setIsOpen(false); }}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors duration-150 ${isSelected ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-600 hover:bg-rose-50 hover:text-rose-600'}`}
              >
                {option.dotClassName && <span className={`h-2 w-2 shrink-0 rounded-full ${isSelected ? 'bg-white' : option.dotClassName}`} />}
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {isSelected && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const BookingOperationsPage: React.FC<BookingOperationsPageProps> = ({
  activeCompany,
  companies,
  campaigns,
  products,
  bookings,
  onUpdateBookings,
  onShowToast,
  initialFilter,
  initialBookingId,
  onInitialBookingOpened
}) => {
  // State for Drawer & Modals
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCreateBookingOpen, setIsCreateBookingOpen] = useState(false);

  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWorkspace, setSelectedWorkspace] = useState(activeCompany.id);
  const [selectedCampaign, setSelectedCampaign] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [selectedPic, setSelectedPic] = useState('all');
  const [selectedBookingStatus, setSelectedBookingStatus] = useState<string>(
    initialFilter || 'all'
  );
  const [selectedShippingStatus, setSelectedShippingStatus] = useState('all');
  const [selectedContentStatus, setSelectedContentStatus] = useState('all');
  const [selectedLeaderStatus, setSelectedLeaderStatus] = useState('all');

  useEffect(() => {
    if (!initialBookingId) return;
    const booking = bookings.find((record) => record.bookingRecordId === initialBookingId);
    if (booking) {
      setSelectedBooking(booking);
      setIsDrawerOpen(true);
    }
    onInitialBookingOpened?.();
  }, [initialBookingId, bookings, onInitialBookingOpened]);

  // Check overdue planned post date
  const isOverdueAirDate = (record: BookingRecord) => {
    if (!record.plannedPostDate || record.bookingStatus === 'Posted' || record.bookingStatus === 'Completed') {
      return false;
    }
    const [d, m, y] = record.plannedPostDate.split('/').map(Number);
    if (!d || !m || !y) return false;
    const postDate = new Date(y, m - 1, d);
    const today = new Date(2026, 8, 28);
    return postDate < today;
  };

  // Migrate legacy rows that share a fallback product ID or color. Each distinct
  // normalized product name is reassigned one stable ID and registry color.
  useEffect(() => {
    if (bookings.length > 0) {
      const needsBackfill = bookings.some((b) => {
        const normalizedName = normalizeProductName(b.productName);
        const canonical = getOrRegisterProductColor(b.productName, undefined, activeCompany.id);
        return Boolean(
          normalizedName && (
            b.productId !== productIdFromName(b.productName) ||
            b.colorKey !== canonical.colorKey
          )
        );
      });
      if (needsBackfill) {
        const { updatedBookings } = backfillProductColors(bookings, products, activeCompany.id);
        onUpdateBookings(updatedBookings);
      }
    }
  }, [bookings, products, activeCompany.id, onUpdateBookings]);

  // Real KPI calculations strictly based on existing bookings (NO mock values)
  const kpis = useMemo(() => {
    const scopeBookings = selectedWorkspace === 'all'
      ? bookings
      : bookings.filter(b => b.companyId === selectedWorkspace);

    const activeCount = scopeBookings.length;
    const missingTrackingCount = scopeBookings.filter(
      b => !b.trackingCode || b.trackingCode.trim() === ''
    ).length;
    const waitingAirCount = scopeBookings.filter(
      b => ['Ready to Air', 'Waiting Content', 'Waiting Leader Approval'].includes(b.bookingStatus)
    ).length;
    const overdueCount = scopeBookings.filter(b => isOverdueAirDate(b)).length;
    const postedCount = scopeBookings.filter(
      b => ['Posted', 'Completed'].includes(b.bookingStatus)
    ).length;

    return {
      activeCount,
      missingTrackingCount,
      waitingAirCount,
      overdueCount,
      postedCount
    };
  }, [bookings, selectedWorkspace]);

  // Unique PICs list from real records
  const uniquePics = useMemo(() => {
    const set = new Set<string>();
    bookings.forEach(b => {
      if (b.ownerPic) set.add(b.ownerPic);
    });
    return Array.from(set);
  }, [bookings]);

  // Product filter uses only products that exist in imported booking records.
  // The catalog may contain draft/demo products and must not appear here.
  const uniqueProducts = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    bookings.forEach((b) => {
      if (hasAssignedProduct(b.productName)) {
        const norm = normalizeProductName(b.productName);
        if (!map.has(norm)) {
          map.set(norm, { id: b.productId || b.productName, name: b.productName });
        }
      }
    });
    return Array.from(map.values());
  }, [bookings]);

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    return bookings.filter(b => {
      // 1. Workspace
      if (selectedWorkspace !== 'all' && b.companyId !== selectedWorkspace) {
        return false;
      }
      // 2. Campaign
      if (selectedCampaign !== 'all' && b.campaignId !== selectedCampaign && b.campaignName !== selectedCampaign) {
        return false;
      }
      // 3. Product (normalized comparison)
      if (selectedProduct !== 'all') {
        const normSelected = normalizeProductName(selectedProduct);
        const normBProduct = normalizeProductName(b.productName);
        if (normSelected !== normBProduct && b.productId !== selectedProduct) {
          return false;
        }
      }
      // 4. PIC
      if (selectedPic !== 'all' && b.ownerPic !== selectedPic) {
        return false;
      }
      // 5. Booking Status
      if (selectedBookingStatus === 'overdue_air') {
        if (!isOverdueAirDate(b)) return false;
      } else if (selectedBookingStatus === 'missing_tracking') {
        if (b.trackingCode && b.trackingCode.trim() !== '') return false;
      } else if (selectedBookingStatus === 'waiting_air') {
        if (!['Ready to Air', 'Waiting Content', 'Waiting Leader Approval'].includes(b.bookingStatus)) return false;
      } else if (selectedBookingStatus === 'posted_all') {
        if (!['Posted', 'Completed'].includes(b.bookingStatus)) return false;
      } else if (selectedBookingStatus !== 'all' && b.bookingStatus !== selectedBookingStatus) {
        return false;
      }
      // 6. Shipping Status
      if (selectedShippingStatus !== 'all' && b.shippingStatus !== selectedShippingStatus) {
        return false;
      }
      // 7. Content Status
      if (selectedContentStatus !== 'all' && b.contentStatus !== selectedContentStatus) {
        return false;
      }
      // 8. Leader Status
      if (selectedLeaderStatus !== 'all' && b.leaderStatus !== selectedLeaderStatus) {
        return false;
      }
      // Search: Creator ID / Creator name / Tracking code / Product / Booking ID
      if (searchTerm.trim() !== '') {
        const query = searchTerm.toLowerCase();
        const matchesName = (b.creatorName || '').toLowerCase().includes(query);
        const matchesId = (b.creatorId || '').toLowerCase().includes(query);
        const matchesRecordId = (b.bookingRecordId || '').toLowerCase().includes(query);
        const matchesTracking = (b.trackingCode || '').toLowerCase().includes(query);
        const matchesProduct = (b.productName || '').toLowerCase().includes(query);
        if (!matchesName && !matchesId && !matchesRecordId && !matchesTracking && !matchesProduct) {
          return false;
        }
      }
      return true;
    });
  }, [
    bookings,
    selectedWorkspace,
    selectedCampaign,
    selectedProduct,
    selectedPic,
    selectedBookingStatus,
    selectedShippingStatus,
    selectedContentStatus,
    selectedLeaderStatus,
    searchTerm
  ]);

  // Handlers
  const handleSelectBooking = (record: BookingRecord) => {
    setSelectedBooking(record);
    setIsDrawerOpen(true);
  };

  // Lưu thẳng vào hệ thống (server của công ty đang chọn); không còn đồng bộ Google Sheet.
  const handleSaveBooking = (updatedBooking: BookingRecord) => {
    const saved: BookingRecord = {
      ...updatedBooking,
      updatedAt: new Date().toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      lastUpdatedBy: currentUser.name
    };
    onUpdateBookings(bookings.map(b => (b.bookingRecordId === saved.bookingRecordId ? saved : b)));
    setSelectedBooking(saved);
  };

  const handleCreateBooking = (newRecord: BookingRecord) => {
    const updated = [newRecord, ...bookings];
    onUpdateBookings(updated);
  };

  const handleExportExcel = async () => {
    if (!filteredBookings.length) {
      onShowToast('Không có booking để xuất', 'Bộ lọc hiện tại không có dòng nào.', 'info');
      return;
    }
    try {
      await exportBookingsToExcel(filteredBookings, activeCompany.name);
      onShowToast('Đã xuất Excel', `${filteredBookings.length} booking${filteredBookings.length < bookings.length ? ' (theo bộ lọc đang chọn)' : ''}, có biểu đồ và màu theo trạng thái.`, 'success');
    } catch (e) {
      console.error(e);
      onShowToast('Không xuất được file Excel', 'Vui lòng thử lại.', 'error');
    }
  };

  const handleClearBookings = () => {
    if (window.confirm('Bạn có chắc chắn muốn xóa toàn bộ dữ liệu Booking để quay về trạng thái ban đầu (Empty State)?')) {
      onUpdateBookings([]);
      onShowToast('Đã xóa dữ liệu Booking', 'Trang đã trở về trạng thái trống (Empty State)', 'info');
    }
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedWorkspace(activeCompany.id);
    setSelectedCampaign('all');
    setSelectedProduct('all');
    setSelectedPic('all');
    setSelectedBookingStatus('all');
    setSelectedShippingStatus('all');
    setSelectedContentStatus('all');
    setSelectedLeaderStatus('all');
  };

  const hasData = bookings.length > 0;

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 via-pink-500 to-purple-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                Theo dõi Booking
                {hasData && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    {bookings.length} bản ghi
                  </span>
                )}
              </h1>
            </div>
          </div>

        </div>

        {/* Action Buttons in Header */}
        <div className="flex flex-wrap items-center gap-2">
          {hasData && (
            <button
              onClick={handleExportExcel}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
              title="Tải các booking đang hiển thị (theo bộ lọc) về file Excel"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>Xuất Excel</span>
            </button>
          )}

          <button
            onClick={() => setIsCreateBookingOpen(true)}
            className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Booking</span>
          </button>

          {hasData && (
            <>
              <button
                onClick={handleClearBookings}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                title="Xóa toàn bộ dữ liệu booking"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. CONDITIONAL RENDERING: Empty State vs Real Data Table */}
      {!hasData ? (
        /* EMPTY STATE: chưa có booking, không hiện bảng giả. */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-10 md:p-16 flex flex-col items-center justify-center text-center space-y-6 max-w-2xl mx-auto my-12 animate-in fade-in zoom-in-95 duration-200">
          {/* Decorative Icon */}
          <div className="w-20 h-20 rounded-3xl bg-slate-50 flex items-center justify-center border border-slate-200 shadow-inner">
            <FileSpreadsheet className="w-10 h-10 text-slate-400" />
          </div>

          {/* Title & Description (Requirement 2) */}
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Chưa có dữ liệu Booking
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              Bấm "Tạo Booking" để thêm booking. Dữ liệu lưu thẳng trong hệ thống; cần file thì bấm "Xuất Excel".
            </p>
          </div>

          <button
            onClick={() => setIsCreateBookingOpen(true)}
            className="px-6 py-3 text-xs md:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Booking</span>
          </button>

        </div>
      ) : (
        /* ==================================================
           ACTIVE DATA TABLE: Real Data Only + Product Color Coding
        ================================================== */
        <>
          {/* KPI Summary Bar (Strictly computed from real bookings) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <button
              onClick={() => setSelectedBookingStatus('all')}
              className={`p-3.5 rounded-2xl border text-left transition-all shadow-2xs cursor-pointer ${
                selectedBookingStatus === 'all'
                  ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-200 text-rose-900'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
              }`}
            >
              <div className="text-2xl font-extrabold text-slate-900">{kpis.activeCount}</div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">Tổng Booking</div>
            </button>

            <button
              onClick={() => setSelectedBookingStatus('missing_tracking')}
              className={`p-3.5 rounded-2xl border text-left transition-all shadow-2xs cursor-pointer ${
                selectedBookingStatus === 'missing_tracking'
                  ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-200 text-amber-900'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
              }`}
            >
              <div className="text-2xl font-extrabold text-amber-600">{kpis.missingTrackingCount}</div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">Chưa có VĐ</div>
              <span className="text-[10px] text-amber-600 block mt-1">Cần xuất kho</span>
            </button>

            <button
              onClick={() => setSelectedBookingStatus('waiting_air')}
              className={`p-3.5 rounded-2xl border text-left transition-all shadow-2xs cursor-pointer ${
                selectedBookingStatus === 'waiting_air'
                  ? 'bg-purple-50 border-purple-300 ring-2 ring-purple-200 text-purple-900'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
              }`}
            >
              <div className="text-2xl font-extrabold text-purple-600">{kpis.waitingAirCount}</div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">Chờ duyệt / Air</div>
              <span className="text-[10px] text-purple-600 block mt-1">Chuẩn bị xuất bản</span>
            </button>

            <button
              onClick={() => setSelectedBookingStatus('overdue_air')}
              className={`p-3.5 rounded-2xl border text-left transition-all shadow-2xs cursor-pointer ${
                selectedBookingStatus === 'overdue_air'
                  ? 'bg-rose-500 text-white border-rose-500 ring-2 ring-rose-200 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-rose-200 text-slate-900'
              }`}
            >
              <div className={`text-2xl font-extrabold ${selectedBookingStatus === 'overdue_air' ? 'text-white' : 'text-rose-600'}`}>
                {kpis.overdueCount}
              </div>
              <div className={`text-xs font-semibold mt-0.5 ${selectedBookingStatus === 'overdue_air' ? 'text-rose-100' : 'text-slate-600'}`}>
                Trễ hạn Air
              </div>
              <span className={`text-[10px] block mt-1 ${selectedBookingStatus === 'overdue_air' ? 'text-rose-100' : 'text-rose-600'}`}>
                Cần nhắc creator
              </span>
            </button>

            <button
              onClick={() => setSelectedBookingStatus('posted_all')}
              className={`p-3.5 rounded-2xl border text-left transition-all shadow-2xs cursor-pointer ${
                selectedBookingStatus === 'posted_all'
                  ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-emerald-200 text-slate-900'
              }`}
            >
              <div className="text-2xl font-extrabold text-emerald-600">{kpis.postedCount}</div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">Đã đăng bài</div>
              <span className="text-[10px] text-emerald-600 block mt-1">Đã Air & Nghiệm thu</span>
            </button>
          </div>

          {/* Filter Bar with Product Color Tag Dots (Requirement 14) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm theo Creator ID, tên Creator, mã vận đơn hoặc sản phẩm..."
                  className="w-full pl-10 pr-4 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <BookingFilterDropdown
                  ariaLabel="Lọc sản phẩm"
                  value={selectedProduct}
                  onChange={setSelectedProduct}
                  options={[
                    { value: 'all', label: 'Tất cả sản phẩm' },
                    ...uniqueProducts.map((product) => ({
                      value: product.name,
                      label: product.name,
                      dotClassName: getProductColor(product.id, product.name).dot
                    }))
                  ]}
                />

                <BookingFilterDropdown
                  ariaLabel="Lọc PIC"
                  value={selectedPic}
                  onChange={setSelectedPic}
                  options={[
                    { value: 'all', label: 'Tất cả PIC' },
                    ...uniquePics.map((pic) => ({ value: pic, label: pic }))
                  ]}
                />

                <BookingFilterDropdown
                  ariaLabel="Lọc trạng thái booking"
                  value={selectedBookingStatus}
                  onChange={setSelectedBookingStatus}
                  options={[
                    { value: 'all', label: 'Trạng thái: Tất cả' },
                    { value: 'Accepted', label: 'Đã đồng ý' },
                    { value: 'Shipping Pending', label: 'Chờ vận đơn' },
                    { value: 'In Transit', label: 'Đang vận chuyển' },
                    { value: 'Delivered', label: 'Đã nhận hàng' },
                    { value: 'Waiting Content', label: 'Chờ nội dung' },
                    { value: 'Waiting Leader Approval', label: 'Chờ duyệt demo' },
                    { value: 'Ready to Air', label: 'Sẵn sàng Air' },
                    { value: 'Posted', label: 'Đã Air' },
                    { value: 'Completed', label: 'Hoàn thành' }
                  ]}
                />

                <button
                  onClick={resetAllFilters}
                  className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Đặt lại lọc
                </button>
              </div>
            </div>

            {/* Active Product Filter Pill Display (Requirement 14 & 10) */}
            {selectedProduct !== 'all' && (
              <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
                <span className="text-slate-400 text-[11px]">Đang lọc sản phẩm:</span>
                {(() => {
                  const color = getProductColor(selectedProduct);
                  return (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold text-xs ${color.bg} ${color.text} ${color.border}`}>
                      <span className={`w-2 h-2 rounded-full ${color.dot}`} />
                      {selectedProduct}
                      <button
                        onClick={() => setSelectedProduct('all')}
                        className="ml-1 hover:text-slate-900 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Compact booking table */}
          <BookingOperationsTable
            bookings={filteredBookings}
            selectedBookingId={selectedBooking?.bookingRecordId}
            onSelectBooking={handleSelectBooking}
            onShowToast={onShowToast}
          />

        </>
      )}

      {/* Booking Detail Drawer (Requirement 17 & 18) */}
      <BookingDetailDrawer
        booking={selectedBooking}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSaveBooking={handleSaveBooking}
        onShowToast={onShowToast}
      />

      {/* Create Booking Modal */}
      <CreateBookingModal
        isOpen={isCreateBookingOpen}
        onClose={() => setIsCreateBookingOpen(false)}
        onCreateBooking={handleCreateBooking}
        activeCompany={activeCompany}
        campaigns={campaigns}
        products={products}
        onShowToast={onShowToast}
      />

    </div>
  );
};
