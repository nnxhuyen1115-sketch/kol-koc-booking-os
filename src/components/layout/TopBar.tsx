import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Search,
  Bell,
  HelpCircle,
  Plus,
  Check,
  Building,
  Sparkles,
  ExternalLink,
  User,
  Settings as SettingsIcon,
  LogOut,
  ShieldCheck,
  Clock,
  UserPlus,
  CheckCircle2,
  Lock,
  XCircle
} from 'lucide-react';
import { Company, NavigationRoute, AccessRequest, UserRole, AccountStatus, UserAccount, PermissionModule, Creator, Campaign, Product, BookingRecord } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { ApprovalModal } from '../auth/ApprovalModal';
import { SimulateGoogleLoginModal } from '../auth/SimulateGoogleLoginModal';
import { ProductBadge } from '../common/ProductBadge';

const renderRoleBadge = (role: UserRole | null | undefined, isOwner?: boolean) => {
  const effectiveRole = isOwner ? 'OWNER' : role;
  if (!effectiveRole) return null;

  switch (effectiveRole) {
    case 'OWNER':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-purple-50 text-purple-700 border border-purple-200/80">
          OWNER
        </span>
      );
    case 'ADMIN':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-indigo-50 text-indigo-700 border border-indigo-200/80">
          ADMIN
        </span>
      );
    case 'MEMBER':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-slate-100 text-slate-700 border border-slate-200">
          MEMBER
        </span>
      );
    case 'VIEWER':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-zinc-100 text-zinc-600 border border-zinc-200">
          VIEWER
        </span>
      );
    default:
      return null;
  }
};

const renderStatusBadge = (status: AccountStatus | undefined) => {
  if (!status) return null;

  switch (status) {
    case 'APPROVED':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
          APPROVED
        </span>
      );
    case 'PENDING':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-amber-50 text-amber-700 border border-amber-200">
          PENDING
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-rose-50 text-rose-700 border border-rose-200">
          REJECTED
        </span>
      );
    case 'SUSPENDED':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-stone-100 text-stone-600 border border-stone-200">
          SUSPENDED
        </span>
      );
    default:
      return null;
  }
};

const getAccountSubtext = (u: UserAccount) => {
  if (u.isOwner) return 'Owner account';
  if (u.status === 'PENDING') return 'Waiting access approval';
  if (u.status === 'REJECTED') return 'Access rejected';
  if (u.status === 'SUSPENDED') return 'Temporarily suspended';
  if (u.role === 'ADMIN') return 'Admin account';
  if (u.role === 'VIEWER') return 'View only';
  if (u.role === 'MEMBER') return 'Team member';
  return u.email;
};

interface TopBarProps {
  companies: Company[];
  activeCompany: Company;
  onSelectCompany?: (company: Company) => void;
  onSwitchCompany?: (company: Company) => void;
  onOpenAddCompany?: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onOpenHelpModal?: () => void;
  onOpenHelp?: () => void;
  onOpenCreateCampaign?: () => void;
  onShowToast?: (title: string, desc?: string, type?: any) => void;
  systemNotifications?: Array<{ id: string; title: string; description?: string; type?: string; createdAt: number }>;
  onNavigate?: (route: NavigationRoute) => void;
  creators?: Creator[];
  campaigns?: Campaign[];
  products?: Product[];
  bookings?: BookingRecord[];
  onSelectCreator?: (creator: Creator) => void;
  onSelectCampaign?: (campaign: Campaign) => void;
  onOpenBooking?: (booking: BookingRecord) => void;
}

type SearchResult =
  | { type: 'creator'; id: string; primary: string; secondary: string; entity: Creator }
  | { type: 'campaign'; id: string; primary: string; secondary: string; entity: Campaign }
  | { type: 'product'; id: string; primary: string; secondary: string; entity: Product }
  | { type: 'booking'; id: string; primary: string; secondary: string; entity: BookingRecord };

const normalizeSearchTerm = (value: string) => value.trim().toLocaleLowerCase().replace(/^@/, '');
const searchGroupLabels: Record<SearchResult['type'], string> = {
  creator: 'Creators',
  campaign: 'Campaigns',
  product: 'Products',
  booking: 'Booking / Vận đơn'
};

export const TopBar: React.FC<TopBarProps> = ({
  companies,
  activeCompany,
  onSelectCompany,
  onSwitchCompany,
  onOpenAddCompany = () => {},
  searchQuery,
  onSearchChange,
  onOpenHelpModal,
  onOpenHelp,
  onOpenCreateCampaign,
  onShowToast,
  systemNotifications = [],
  onNavigate,
  creators = [],
  campaigns = [],
  products = [],
  bookings = [],
  onSelectCreator,
  onSelectCampaign,
  onOpenBooking
}) => {
  const {
    currentUser,
    allUsers,
    accessRequests,
    pendingRequestsCount,
    switchUser,
    approveAccessRequest,
    isOwner,
    isAdmin,
    resetToOwner,
    logout
  } = useAuth();

  const handleSelect = (company: Company) => {
    if (onSwitchCompany) onSwitchCompany(company);
    else if (onSelectCompany) onSelectCompany(company);
  };

  const formatNotificationTime = (createdAt: number) => {
    const seconds = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
    if (seconds < 60) return 'Vừa xong';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} phút trước`;
    const hours = Math.floor(minutes / 60);
    return `${hours} giờ trước`;
  };

  const handleHelp = () => {
    if (onOpenHelp) onOpenHelp();
    else if (onOpenHelpModal) onOpenHelpModal();
  };

  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [quickApprovalRequest, setQuickApprovalRequest] = useState<AccessRequest | null>(null);
  const [isSimulateOpen, setIsSimulateOpen] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const isControlledSearch = typeof onSearchChange === 'function';
  const activeSearchQuery = isControlledSearch ? searchQuery || '' : localSearchQuery;

  const updateSearchQuery = (query: string) => {
    if (isControlledSearch) onSearchChange(query);
    else setLocalSearchQuery(query);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearchQuery(activeSearchQuery), 200);
    return () => window.clearTimeout(timer);
  }, [activeSearchQuery]);

  const searchResults = React.useMemo<SearchResult[]>(() => {
    const query = normalizeSearchTerm(debouncedSearchQuery);
    if (query.length < 2) return [];
    const includes = (...values: Array<string | undefined | null>) =>
      values.some((value) => normalizeSearchTerm(value || '').includes(query));

    const results: SearchResult[] = [
      ...creators.filter((creator) => includes(creator.username, creator.fullName, creator.kalodataUrl, creator.collaborationLink)).map((creator) => ({
        type: 'creator' as const, id: creator.id, primary: creator.username, secondary: creator.fullName, entity: creator
      })),
      ...campaigns.filter((campaign) => includes(campaign.name)).map((campaign) => ({
        type: 'campaign' as const, id: campaign.id, primary: campaign.name, secondary: campaign.status, entity: campaign
      })),
      ...products.filter((product) => includes(product.name)).map((product) => ({
        type: 'product' as const, id: product.id, primary: product.name, secondary: '', entity: product
      })),
      ...bookings.filter((booking) => includes(booking.bookingRecordId, booking.trackingCode)).map((booking) => ({
        type: 'booking' as const,
        id: booking.bookingRecordId,
        primary: booking.trackingCode || booking.bookingRecordId,
        secondary: `${booking.creatorId} · ${booking.productName}`,
        entity: booking
      }))
    ];
    return results.slice(0, 10);
  }, [debouncedSearchQuery, creators, campaigns, products, bookings]);

  const showSuggestions = isSearchFocused && normalizeSearchTerm(debouncedSearchQuery).length >= 2;

  useEffect(() => {
    setActiveResultIndex(searchResults.length ? 0 : -1);
  }, [searchResults]);

  const openSearchResult = (result: SearchResult) => {
    if (result.type === 'creator') onSelectCreator?.(result.entity);
    if (result.type === 'campaign') onSelectCampaign?.(result.entity);
    if (result.type === 'product') onNavigate?.('products');
    if (result.type === 'booking') onOpenBooking?.(result.entity);
    setIsSearchFocused(false);
  };

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsCompanyDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleGlobalSearchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleGlobalSearchShortcut);
    return () => window.removeEventListener('keydown', handleGlobalSearchShortcut);
  }, []);

  const pendingRequests = accessRequests.filter(r => r.status === 'PENDING');

  const handleQuickApprove = (
    requestId: string,
    role: UserRole,
    permissions: Record<PermissionModule, boolean>,
    note?: string
  ) => {
    approveAccessRequest(requestId, role, permissions, note);
    if (onShowToast) {
      onShowToast('Đã phê duyệt thành công!', `Tài khoản đã được cấp vai trò ${role}.`, 'success');
    }
  };

  return (
    <header className="h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-[0_1px_12px_rgba(15,23,42,0.025)]">
      {/* Left: Workspace Switcher */}
      <div className="flex items-center gap-3">
        <div className="relative" ref={dropdownRef}>
          <button
            id="workspace-switcher-button"
            onClick={() => setIsCompanyDropdownOpen(!isCompanyDropdownOpen)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-rose-50 hover:border-rose-200 transition-colors focus:outline-none focus:ring-2 focus:ring-rose-200 text-left"
          >
            <div className="w-7 h-7 rounded-lg bg-rose-500 text-white font-bold flex items-center justify-center text-xs shadow-2xs">
              {activeCompany.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden sm:block">
              <span className="text-xs font-bold text-slate-900 block leading-tight">
                {activeCompany.name}
              </span>
              <span className="text-[10px] text-slate-400 block leading-none mt-0.5">
                {activeCompany.industry}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
          </button>

          {/* Workspace Dropdown */}
          {isCompanyDropdownOpen && (
            <div className="absolute left-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-rose-100/80 py-2 z-40 animate-in fade-in-50">
              <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Thương hiệu / Workspace
              </div>
              <div className="divide-y divide-slate-100">
                {companies.map((company) => (
                  <button
                    key={company.id}
                    onClick={() => {
                      handleSelect(company);
                      setIsCompanyDropdownOpen(false);
                    }}
                    className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-rose-50/50 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-md bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-[11px]">
                        {company.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-800 group-hover:text-rose-700 transition-colors">
                          {company.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {company.tagline || company.industry}
                        </div>
                      </div>
                    </div>
                    {company.id === activeCompany.id && (
                      <Check className="w-4 h-4 text-rose-600" />
                    )}
                  </button>
                ))}
              </div>
              <div className="border-t border-rose-100/60 mt-1 pt-1 px-1">
                <button
                  onClick={() => {
                    setIsCompanyDropdownOpen(false);
                    onOpenAddCompany();
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50/60 rounded-xl flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm workspace thương hiệu mới</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Middle: Global Search */}
      <div className="flex-1 max-w-md mx-2 sm:mx-4">
        <div className="relative" ref={searchContainerRef}>
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            id="global-search-input"
            type="text"
            value={activeSearchQuery}
            onChange={(e) => updateSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setIsSearchFocused(false);
                return;
              }
              if (!searchResults.length) return;
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveResultIndex((index) => {
                  const direction = event.key === 'ArrowDown' ? 1 : -1;
                  return (index + direction + searchResults.length) % searchResults.length;
                });
              }
              if (event.key === 'Enter' && activeResultIndex >= 0) {
                event.preventDefault();
                openSearchResult(searchResults[activeResultIndex]);
              }
            }}
            placeholder="Tìm creator, chiến dịch, sản phẩm hoặc mã vận đơn..."
            role="combobox"
            aria-expanded={showSuggestions}
            aria-controls="global-search-suggestions"
            aria-activedescendant={activeResultIndex >= 0 ? `global-search-result-${activeResultIndex}` : undefined}
            className="w-full pl-9 pr-14 py-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-400 focus:bg-white transition-all placeholder:text-slate-400"
          />
          {activeSearchQuery ? (
            <button
              onClick={() => updateSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          ) : (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-500 text-[10px] font-mono font-medium pointer-events-none">
              <span>⌘</span>K
            </div>
          )}
          {showSuggestions && (
            <div id="global-search-suggestions" role="listbox" className="absolute z-40 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
              {activeSearchQuery !== debouncedSearchQuery ? (
                <div className="px-3 py-3 text-xs text-slate-500">Đang tìm...</div>
              ) : searchResults.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-500">Không tìm thấy kết quả</div>
              ) : (
                (['creator', 'campaign', 'product', 'booking'] as Array<SearchResult['type']>).map((type) => {
                  const group = searchResults.filter((result) => result.type === type);
                  if (!group.length) return null;
                  return (
                    <div key={type}>
                      <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{searchGroupLabels[type]}</div>
                      {group.map((result) => {
                        const resultIndex = searchResults.indexOf(result);
                        return (
                          <button
                            key={`${result.type}-${result.id}`}
                            id={`global-search-result-${resultIndex}`}
                            role="option"
                            aria-selected={activeResultIndex === resultIndex}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => openSearchResult(result)}
                            className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors ${activeResultIndex === resultIndex ? 'bg-rose-50 text-rose-800' : 'text-slate-700 hover:bg-slate-50'}`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-500">
                              {result.type === 'creator' ? 'C' : result.type === 'campaign' ? 'K' : result.type === 'product' ? 'P' : 'B'}
                            </span>
                            <span className="min-w-0 flex-1">
                              {result.type === 'product' ? <ProductBadge name={result.primary} colorKey={result.entity.colorKey} size="sm" showDot={false} /> : <span className="block truncate font-semibold">{result.primary}</span>}
                              {result.secondary && <span className="block truncate text-[11px] text-slate-500">{result.secondary}</span>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Notifications, Help, User */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Notifications with Pending Access Request Badge */}
        <div className="relative" ref={notifRef}>
          <button
            id="notifications-button"
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="relative p-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50/50 transition-colors"
            title="Thông báo hệ thống"
          >
            <Bell className="w-4 h-4" />
            {pendingRequestsCount + systemNotifications.length > 0 ? (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-rose-600 text-white rounded-full text-[10px] font-extrabold ring-2 ring-white animate-bounce">
                {pendingRequestsCount + systemNotifications.length}
              </span>
            ) : (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-88 bg-white rounded-2xl shadow-xl border border-rose-100/80 py-2 z-40 animate-in fade-in-50">
              <div className="px-4 py-2 border-b border-rose-100/60 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900">Thông báo hệ thống</span>
                  {pendingRequestsCount > 0 && (
                    <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded-full text-[10px] font-bold">
                      {pendingRequestsCount} chờ duyệt
                    </span>
                  )}
                </div>
                <span
                  onClick={() => {
                    setIsNotificationsOpen(false);
                    if (onNavigate) onNavigate('settings');
                  }}
                  className="text-[11px] text-rose-600 cursor-pointer hover:underline"
                >
                  Quản lý quyền
                </span>
              </div>

              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {/* PENDING ACCESS REQUESTS HIGHLIGHT */}
                {pendingRequests.map((req) => (
                  <div key={req.id} className="p-3.5 bg-amber-50/50 hover:bg-amber-50 transition-colors space-y-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-amber-200 text-amber-900 font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                        {req.initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-900 leading-snug">
                          <strong>{req.userName}</strong> đang yêu cầu quyền truy cập {req.workspaceName}.
                        </p>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">{req.email}</div>
                        <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                          Thời gian: {req.requestedAt}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-amber-200/50">
                      <button
                        onClick={() => {
                          setIsNotificationsOpen(false);
                          if (onNavigate) onNavigate('settings');
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-white hover:bg-slate-50 rounded-lg border border-slate-200 shadow-2xs"
                      >
                        Xem yêu cầu
                      </button>
                      <button
                        onClick={() => {
                          setIsNotificationsOpen(false);
                          setQuickApprovalRequest(req);
                        }}
                        className="px-3 py-1 text-[11px] font-bold text-white bg-rose-500 hover:bg-rose-600 rounded-lg shadow-2xs flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Duyệt nhanh</span>
                      </button>
                    </div>
                  </div>
                ))}

                {systemNotifications.map((notification) => (
                  <div key={notification.id} className="p-3 hover:bg-rose-50/30 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 leading-snug">{notification.title}</p>
                        {notification.description && <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{notification.description}</p>}
                      </div>
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1" />
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">{formatNotificationTime(notification.createdAt)}</span>
                  </div>
                ))}
                {systemNotifications.length === 0 && pendingRequests.length === 0 && (
                  <div className="p-5 text-center text-xs text-slate-400">Chưa có thông báo mới</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Help */}
        <button
          id="help-button"
          onClick={handleHelp}
          className="p-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50/50 transition-colors"
          title="Hướng dẫn & Trợ giúp"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Vertical Divider */}
        <div className="h-5 w-px bg-rose-100" />

        {/* User Profile & Role Switcher Menu */}
        <div className="relative" ref={userMenuRef}>
          <button
            id="user-menu-button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2.5 pl-1.5 py-1 pr-2 rounded-xl hover:bg-rose-50/50 transition-colors focus:outline-none"
            title="Tài khoản & Phân quyền"
          >
            <div
              className={`w-7 h-7 rounded-full text-white font-bold flex items-center justify-center text-[11px] ring-2 shadow-2xs ${
                currentUser.isOwner
                  ? 'bg-blue-700 ring-blue-200'
                  : currentUser.role === 'ADMIN'
                  ? 'bg-indigo-600 ring-indigo-200'
                  : currentUser.status === 'PENDING'
                  ? 'bg-amber-500 ring-amber-200'
                  : 'bg-rose-500 ring-rose-200'
              }`}
            >
              {currentUser.initials}
            </div>
            <div className="hidden md:block text-left">
              <span className="text-xs font-bold text-slate-800 block leading-tight">
                {currentUser.name}
              </span>
              <span className="text-[10px] text-slate-400 block leading-none mt-0.5 font-medium">
                {currentUser.isOwner ? 'OWNER' : currentUser.role || currentUser.status}
              </span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 hidden sm:block transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-84 bg-white rounded-2xl shadow-2xl border border-rose-100/90 z-50 animate-in fade-in-50 divide-y divide-slate-100 overflow-hidden">
              {/* ZONE A: ACCOUNT SUMMARY */}
              <div className="px-4 py-3 bg-slate-50">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-full text-white font-bold flex items-center justify-center text-xs ring-2 shrink-0 shadow-2xs ${
                      currentUser.isOwner
                        ? 'bg-blue-700 ring-blue-200'
                        : currentUser.role === 'ADMIN'
                        ? 'bg-indigo-600 ring-indigo-200'
                        : currentUser.status === 'PENDING'
                        ? 'bg-amber-500 ring-amber-200'
                        : 'bg-rose-500 ring-rose-200'
                    }`}
                  >
                    {currentUser.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate font-mono">
                      {currentUser.email}
                    </div>
                    <div className="text-[11px] text-slate-400 font-medium truncate mt-0.5">
                      {currentUser.workspaceMembership || activeCompany?.name || 'SAKOS'}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                      {renderRoleBadge(currentUser.role, currentUser.isOwner)}
                      {renderStatusBadge(currentUser.status)}
                    </div>
                  </div>
                </div>
              </div>

              {/* ZONE B: SWITCH ACCOUNT LIST */}
              <div className="p-3 bg-slate-50/30">
                <div className="flex items-center justify-between px-1 mb-2">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
                    Chuyển tài khoản
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {allUsers.length} tài khoản
                  </span>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {allUsers.map((u) => {
                    const isSelected = u.id === currentUser.id;
                    return (
                      <button
                        key={u.id}
                        onClick={() => {
                          switchUser(u.id);
                          setIsUserMenuOpen(false);
                          if (onShowToast) {
                            onShowToast(
                              `Đã chuyển sang: ${u.name}`,
                              `Vai trò: ${u.role || 'Chưa duyệt'} • Trạng thái: ${u.status}`,
                              'info'
                            );
                          }
                        }}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex items-center justify-between gap-2.5 border ${
                          isSelected
                            ? 'bg-rose-50/80 border-rose-200 shadow-2xs'
                            : 'border-transparent hover:bg-white hover:border-slate-200/70 hover:shadow-2xs text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            className={`w-8 h-8 rounded-full font-bold flex items-center justify-center text-xs shrink-0 ring-1 ${
                              u.isOwner
                                ? 'bg-blue-700 text-white ring-blue-200'
                                : u.role === 'ADMIN'
                                ? 'bg-indigo-600 text-white ring-indigo-200'
                                : u.status === 'PENDING'
                                ? 'bg-amber-500 text-white ring-amber-200'
                                : u.status === 'REJECTED'
                                ? 'bg-rose-500 text-white ring-rose-200'
                                : u.status === 'SUSPENDED'
                                ? 'bg-stone-500 text-white ring-stone-200'
                                : 'bg-slate-700 text-white ring-slate-200'
                            }`}
                          >
                            {u.initials}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs truncate ${isSelected ? 'font-bold text-rose-950' : 'font-semibold text-slate-800'}`}>
                                {u.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {getAccountSubtext(u)}
                            </div>
                            <div className="flex items-center gap-1 mt-1 flex-wrap">
                              {u.status === 'APPROVED' ? (
                                <>
                                  {renderRoleBadge(u.role, u.isOwner)}
                                  {renderStatusBadge(u.status)}
                                </>
                              ) : (
                                renderStatusBadge(u.status)
                              )}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    setIsSimulateOpen(true);
                  }}
                  className="w-full mt-2.5 py-2 px-3 bg-white hover:bg-rose-50/70 text-slate-700 hover:text-rose-700 font-semibold text-xs rounded-xl border border-dashed border-rose-200 hover:border-rose-300 transition-colors flex items-center justify-center gap-2 shadow-2xs"
                >
                  <UserPlus className="w-3.5 h-3.5 text-rose-500" />
                  <span>Thử đăng nhập tài khoản mới</span>
                </button>
              </div>

              {/* ZONE C: TEAM & WORKSPACE ACTIONS */}
              <div className="py-1.5 px-2 text-xs bg-white">
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    if (onNavigate) onNavigate('settings');
                  }}
                  className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors font-medium"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  <span>Thành viên & Phân quyền</span>
                </button>
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    if (onNavigate) onNavigate('settings');
                  }}
                  className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-colors font-medium"
                >
                  <SettingsIcon className="w-4 h-4 text-slate-400" />
                  <span>Cài đặt Workspace</span>
                </button>
              </div>

              {/* ZONE D: SIGN OUT */}
              <div className="py-1.5 px-2 bg-white">
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    logout();
                    if (onShowToast) {
                      onShowToast('Đã đăng xuất', 'Đã trở về tài khoản mặc định.', 'info');
                    }
                  }}
                  className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-rose-600 hover:bg-rose-50/70 rounded-lg transition-colors text-xs font-semibold"
                >
                  <LogOut className="w-4 h-4 text-rose-500" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* QUICK APPROVAL MODAL FROM NOTIFICATION */}
      {quickApprovalRequest && (
        <ApprovalModal
          request={quickApprovalRequest}
          onClose={() => setQuickApprovalRequest(null)}
          onApprove={handleQuickApprove}
        />
      )}

      {/* SIMULATE GOOGLE SIGN-IN MODAL */}
      {isSimulateOpen && (
        <SimulateGoogleLoginModal
          onClose={() => setIsSimulateOpen(false)}
          onSuccess={(name) => {
            if (onShowToast) {
              onShowToast('Yêu cầu truy cập đã gửi', `Tài khoản ${name} đang chờ Xuân Huyền phê duyệt.`, 'info');
            }
          }}
        />
      )}
    </header>
  );
};
