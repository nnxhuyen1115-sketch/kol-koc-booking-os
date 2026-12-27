import React, { lazy, Suspense, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  NavigationRoute,
  Company,
  Campaign,
  Creator,
  Product,
  OutreachMessageItem,
  OutreachQueueItem,
  ActivityLogItem,
  SmartFilterState,
  CreatorStatus,
  BookingRecord
} from './types';
import { creatorRepository, campaignRepository } from './services/storage';
import { records, replaceCollection, type WorkspaceTenant } from './services/workspace';
import { buildDemoOutreach } from './services/demoOutreach';
import { WorkDigestDialog } from './components/common/WorkDigestDialog';
import { CompanyChooser, LoginScreen, WelcomeSplash, WorkspaceLoading } from './components/auth/WorkspaceGate';
import { LegacyDataImport } from './components/auth/LegacyDataImport';
import { generatePersonalizedMessage } from './data/mockOutreachData';
import { AuthProvider, useAuth } from './context/AuthContext';
import { filterBookingsForUser, mergeHiddenBookings } from './utils/bookingAccess';
import { AccessBlockedScreen } from './components/auth/AccessBlockedScreen';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { Toast, ToastMessage } from './components/common/Toast';

// Route-level code splitting keeps the initial dashboard bundle small. Heavy
// modules such as spreadsheet import are downloaded only when their page opens.
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const BookingOperationsPage = lazy(() => import('./pages/BookingOperationsPage').then((m) => ({ default: m.BookingOperationsPage })));
const CreatorsPage = lazy(() => import('./pages/CreatorsPage').then((m) => ({ default: m.CreatorsPage })));
const CreatorDetailPage = lazy(() => import('./pages/CreatorDetailPage').then((m) => ({ default: m.CreatorDetailPage })));
const CampaignsPage = lazy(() => import('./pages/CampaignsPage').then((m) => ({ default: m.CampaignsPage })));
const CampaignDetailPage = lazy(() => import('./pages/CampaignDetailPage').then((m) => ({ default: m.CampaignDetailPage })));
const KanbanPage = lazy(() => import('./pages/KanbanPage').then((m) => ({ default: m.KanbanPage })));
const OutreachPage = lazy(() => import('./pages/OutreachPage').then((m) => ({ default: m.OutreachPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const CompaniesPage = lazy(() => import('./pages/CompaniesPage').then((m) => ({ default: m.CompaniesPage })));
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const OwnerControlCenterPage = lazy(() => import('./pages/OwnerControlCenterPage').then((m) => ({ default: m.OwnerControlCenterPage })));
const CampaignAgentPage = lazy(() => import('./pages/CampaignAgentPage').then((m) => ({ default: m.CampaignAgentPage })));
const AIAgentCenterPage = lazy(() => import('./pages/AIAgentCenterPage').then((m) => ({ default: m.AIAgentCenterPage })));
const DataHubPage = lazy(() => import('./pages/DataHubPage').then((m) => ({ default: m.DataHubPage })));
const BookingRoomPage = lazy(() => import('./pages/BookingRoomPage').then((m) => ({ default: m.BookingRoomPage })));

// Copilot & modals are also deferred until the user actually opens them.
import type { CopilotContext } from './components/common/BookingCopilotDrawer';
const BookingCopilotDrawer = lazy(() => import('./components/common/BookingCopilotDrawer').then((m) => ({ default: m.BookingCopilotDrawer })));
import { FloatingCopilotButton } from './components/common/FloatingCopilotButton';

// Modals
const CreateCampaignModal = lazy(() => import('./components/modals/CreateCampaignModal').then((m) => ({ default: m.CreateCampaignModal })));
const AddCreatorModal = lazy(() => import('./components/modals/AddCreatorModal').then((m) => ({ default: m.AddCreatorModal })));
const AddCompanyModal = lazy(() => import('./components/modals/AddCompanyModal').then((m) => ({ default: m.AddCompanyModal })));
const HelpModal = lazy(() => import('./components/modals/HelpModal').then((m) => ({ default: m.HelpModal })));
import { rebuildProductColorAssignments, registerOrGetProductColor } from './utils/productColorCoding';

// Công ty = tenant của framework (lấy từ tài khoản đăng nhập). Không có công ty mặc định.
const companyFromTenant = (t: WorkspaceTenant): Company => ({
  id: t.tenantId, name: t.name, industry: '',
  tagline: 'Quản lý Creator & Booking', description: '', logo: t.name.slice(0, 2).toUpperCase(),
  activeCampaignsCount: 0, creatorsCount: 0, membersCount: 1, currency: 'VND',
  aiBrandKnowledge: { brandVoice: '', targetAudience: '', coreValues: [], sampleBudgetMonthly: '', preferredPlatforms: ['TikTok'] }
});
const LEGACY_BOOKINGS_KEY = 'kol_booking_operations_user_records';

const PageLoader = () => (
  <div className="space-y-4 animate-pulse" aria-label="Đang tải nội dung">
    <div className="h-32 rounded-2xl border border-slate-200 bg-white" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((item) => <div key={item} className="h-28 rounded-2xl border border-slate-200 bg-white" />)}
    </div>
  </div>
);

/** Creator từ booking nằm đúng cột Kanban theo tiến độ booking của họ. */
const KANBAN_BY_BOOKING: Record<string, CreatorStatus> = {
  Accepted: 'accepted', 'Shipping Pending': 'accepted', 'In Transit': 'shipping_updated', Delivered: 'shipping_updated',
  'Waiting Content': 'shipping_updated', 'Waiting Leader Approval': 'shipping_updated', 'Ready to Air': 'shipping_updated',
  Posted: 'posted', Completed: 'completed'
};

const creatorsFromBookings = (records: BookingRecord[], companyId: string): Creator[] => {
  const byId = new Map<string, BookingRecord>();
  records.filter((record) => !record.companyId || record.companyId === companyId).forEach((record) => {
    const id = record.creatorId.trim().toLowerCase();
    if (id && !byId.has(id)) byId.set(id, record);
  });
  return [...byId.values()].map((record) => ({
    id: record.creatorProfileId || record.creatorId,
    username: record.creatorId.replace(/^@/, ''),
    fullName: record.creatorName || record.creatorId,
    avatar: record.creatorAvatar || '',
    avatar_url: record.avatar_url,
    avatar_source: record.avatar_source,
    avatar_updated_at: record.avatar_updated_at,
    bio: '', niche: ['koc', 'travel', 'koc / travel'].includes((record.creatorGroup || '').trim().toLowerCase()) ? '' : (record.creatorGroup || ''), category: record.creatorGroup || '', location: '', tags: [],
    platforms: ['TikTok'],
    metrics: { followers: 0, followersDisplay: '—', gmv30D: 0, gmv30DDisplay: String(record.gmv || '—'), engagementRate: 0, avgViews: 0, avgViewsDisplay: '—', postsCount: 0 },
    contact: { tiktok: record.creatorUrl || '', hasFullContact: false },
    status: KANBAN_BY_BOOKING[record.bookingStatus] ?? (record.publishedContentUrl ? 'posted' : 'imported'), companyId,
    campaignId: record.campaignId, campaignName: record.campaignName, priority: 'Medium',
    aiAnalysis: { productFitScore: 0, brandFitScore: 0, overallScore: 0, riskLevel: 'Trung bình', summary: '', strengths: [], cautions: [], suggestedAngles: '', collaborationProposal: '', bestOutreachTime: '' },
    recentVideos: [], notes: record.leaderNote, lastContactDate: record.firstContactDate,
    sampleTrackingCode: record.trackingCode, publishedContentUrl: record.publishedContentUrl, actualPostDate: record.actualPostDate, plannedPostDate: record.plannedPostDate, codeAds: record.adsCode,
    sourceType: 'sheets', importType: 'booking_operations'
  }));
};

/** Các mục chỉ chủ công ty (owner) xem được; người khác không thấy trên menu và vào bằng link cũng bị chặn. */
export const OWNER_ONLY_ROUTES: NavigationRoute[] = ['owner-control-center', 'settings', 'companies', 'data-hub'];

function AppContent() {
  const { currentUser, isApproved, isAdmin, me, activeTenant, switchTenant, canWrite, isOwner } = useAuth();

  // Navigation & Workspace State
  const [currentRoute, setCurrentRoute] = useState<NavigationRoute>(() => {
    const requestedView = new URLSearchParams(window.location.search).get('view');
    const supportedRoutes: NavigationRoute[] = ['dashboard', 'booking-operations', 'campaigns', 'creators', 'data-hub', 'outreach', 'kanban', 'analytics', 'agents', 'campaign-agent', 'companies', 'products', 'settings', 'booking-room', 'owner-control-center'];
    return supportedRoutes.includes(requestedView as NavigationRoute) ? requestedView as NavigationRoute : 'campaign-agent';
  });
  const companies = useMemo(() => (me?.tenants ?? []).map(companyFromTenant), [me]);
  const activeCompanyId = activeTenant?.tenantId ?? '';
  const [isChooserOpen, setIsChooserOpen] = useState(false);

  // Selected drill-down states
  const [selectedCreator, setSelectedCreator] = useState<Creator | null>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [bookingToOpenId, setBookingToOpenId] = useState<string | null>(null);

  // Booking Copilot State
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotInitialPrompt, setCopilotInitialPrompt] = useState<string | null>(null);
  const [copilotContextOverride, setCopilotContextOverride] = useState<CopilotContext | null>(null);

  // Entities Data State
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(() => { try { return localStorage.getItem('cf.sidebarHidden') === '1'; } catch { return false; } });
  const toggleMenu = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setSidebarHidden((v) => { const n = !v; try { localStorage.setItem('cf.sidebarHidden', n ? '1' : '0'); } catch { /* bỏ qua */ } return n; });
    } else setMenuOpen((v) => !v);
  };
  const [outreachItems, setOutreachItems] = useState<OutreachMessageItem[]>([]);
  const [outreachQueueItems, setOutreachQueueItems] = useState<OutreachQueueItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  // Real bookings state initialized to empty array (Requirement 1 & 2: empty state until imported/created)
  // Booking & sản phẩm lưu trên server theo công ty đang chọn (không còn localStorage dùng chung).
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([records.list<BookingRecord>('bookings'), records.list<Product>('products')])
      .then(([b, p]) => {
        if (!alive) return;
        setBookings(b);
        setProducts(p);
        setDataLoaded(true);
      })
      .catch((e) => console.warn('Không tải được dữ liệu công ty:', e));
    return () => { alive = false; };
  }, []);
  const saveTimers = useRef<Record<string, number>>({});
  const persist = (c: 'bookings' | 'products', items: unknown[]) => {
    if (!canWrite) return;
    window.clearTimeout(saveTimers.current[c]);
    saveTimers.current[c] = window.setTimeout(() => {
      replaceCollection(c, items).catch((e) => showToast('Chưa lưu được dữ liệu', e instanceof Error ? e.message : String(e), 'error'));
    }, 800);
  };
  // Công ty Demo: tạo sẵn hàng đợi tiếp cận mẫu để màn hình không bị trống.
  useEffect(() => {
    if (!dataLoaded || activeTenant?.tenantId !== 'demo' || outreachQueueItems.length > 0 || creators.length === 0 || campaigns.length === 0) return;
    const d = buildDemoOutreach(creators, campaigns, { id: activeTenant.tenantId, name: activeTenant.name }, currentUser.name || 'Huyền');
    setOutreachQueueItems(d.queue); setOutreachItems(d.messages); setActivityLogs(d.logs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataLoaded, creators, campaigns]);
  const productsLoadedRef = useRef(false);
  useEffect(() => {
    if (!dataLoaded) return;
    if (!productsLoadedRef.current) { productsLoadedRef.current = true; return; }
    persist('products', products);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);
  const bookingsRef = useRef(bookings);
  useEffect(() => { bookingsRef.current = bookings; }, [bookings]);
  const visibleBookings = filterBookingsForUser(bookings, isAdmin);

  const handleUpdateBookings = (incoming: BookingRecord[]) => {
    const newBookings = mergeHiddenBookings(bookingsRef.current, incoming, isAdmin);
    setBookings(newBookings);
    persist('bookings', newBookings);
  };

  // Initialize and Sync IndexedDB Storage
  useEffect(() => {
    async function initStorage() {
      try {
        const storedCreators = await creatorRepository.getAll();
        if (storedCreators.length > 0) {
          setCreators(storedCreators);
        }
        const storedCampaigns = await campaignRepository.getAll();
        if (storedCampaigns.length > 0) {
          setCampaigns(storedCampaigns);
        }
      } catch (err) {
        console.warn('Could not initialize IndexedDB storage:', err);
      }
    }
    initStorage();
    // Requirement 10: Rebuild and ensure all distinct products have unique colors
    rebuildProductColorAssignments(products);
  }, []);

  const handleReloadCreators = async () => {
    try {
      const storedCreators = await creatorRepository.getAll();
      setCreators(storedCreators);
    } catch (err) {
      console.warn('Error reloading creators:', err);
    }
  };

  // Modals
  const [isCreateCampaignOpen, setIsCreateCampaignOpen] = useState(false);
  const [isAddCreatorOpen, setIsAddCreatorOpen] = useState(false);
  const [isAddCompanyOpen, setIsAddCompanyOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [systemNotifications, setSystemNotifications] = useState<Array<ToastMessage & { createdAt: number }>>([]);

  // Smart Filters
  const initialFilters: SmartFilterState = {
    search: '',
    category: '',
    minGmv: 0,
    minAiScore: 0,
    contactStatus: 'all',
    platform: '',
    minFollowers: 0,
    status: '',
    location: ''
  };
  const [filters, setFilters] = useState<SmartFilterState>(initialFilters);

  // Active Company Object
  const activeCompany = companies.find((c) => c.id === activeCompanyId) || companies[0];

  // Helper for Toasts
  const showToast = (
    title: string,
    description?: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'success'
  ) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    const createdAt = Date.now();
    setToasts((prev) => [...prev, { id, title, description, type }]);
    setSystemNotifications((prev) => [{ id, title, description, type, createdAt }, ...prev].slice(0, 50));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Vào thẳng bằng link ?view=... vào mục chỉ dành cho owner thì đưa về Dashboard.
  useEffect(() => {
    if (OWNER_ONLY_ROUTES.includes(currentRoute) && !currentUser.isOwner) setCurrentRoute('dashboard');
  }, [currentRoute, currentUser.isOwner]);

  // Workspace Switcher Handler
  // Đổi công ty: App được mount lại (key theo công ty) nên mọi dữ liệu nạp lại từ đầu.
  const handleSwitchCompany = (company: Company) => {
    if (company.id !== activeCompanyId) switchTenant(company.id);
  };

  // Navigation Handler
  const handleNavigate = (route: NavigationRoute) => {
    if (OWNER_ONLY_ROUTES.includes(route) && !currentUser.isOwner) {
      setCurrentRoute('dashboard');
      showToast('Khu vực riêng của Owner', 'Chỉ chủ công ty mới xem được mục này.', 'warning');
      return;
    }
    setCurrentRoute(route);
    const url = new URL(window.location.href);
    url.searchParams.set('view', route);
    window.history.replaceState({}, '', url);
    setSelectedCreator(null);
    setSelectedCampaign(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Creator Selection Drill-down
  const handleSelectCreator = (creator: Creator) => {
    setSelectedCreator(creator);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Campaign Selection Drill-down
  const handleSelectCampaign = (campaign: Campaign) => {
    setSelectedCampaign(campaign);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBookingFromSearch = (booking: BookingRecord) => {
    setBookingToOpenId(booking.bookingRecordId);
    handleNavigate('booking-operations');
  };

  // Open Booking Copilot Handler
  const handleOpenCopilot = (prompt?: string, contextOverride?: CopilotContext) => {
    if (contextOverride) {
      setCopilotContextOverride(contextOverride);
    } else {
      setCopilotContextOverride(null);
    }
    setCopilotInitialPrompt(prompt || null);
    setIsCopilotOpen(true);
  };

  // Determine dynamic Copilot context based on active view
  const currentCopilotContext: CopilotContext = copilotContextOverride || (
    selectedCreator
      ? { type: 'creator', creator: selectedCreator }
      : selectedCampaign
      ? { type: 'campaign', campaign: selectedCampaign }
      : currentRoute === 'products'
      ? { type: 'product' }
      : currentRoute === 'outreach'
      ? { type: 'outreach' }
      : currentRoute === 'data-hub'
      ? { type: 'datahub' }
      : { type: 'global' }
  );

  // Status Updater (Kanban & Creator Detail)
  const handleUpdateCreatorStatus = (creatorId: string, newStatus: CreatorStatus) => {
    setCreators((prev) => {
      const updated = prev.map((c) => (c.id === creatorId ? { ...c, status: newStatus } : c));
      const target = updated.find((c) => c.id === creatorId);
      if (target) {
        creatorRepository.save(target).catch((e) => console.warn('Could not persist creator status', e));
      }
      return updated;
    });
    if (selectedCreator && selectedCreator.id === creatorId) {
      setSelectedCreator((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
    showToast('Cập nhật trạng thái KOC', `Đã chuyển sang: ${newStatus}`, 'info');
  };

  // Quick outreach from table
  const handleQuickOutreach = (creator: Creator) => {
    setSelectedCreator(creator);
  };

  // Add Creator
  const handleAddCreator = (newCreatorData: Partial<Creator>) => {
    const newCreator: Creator = {
      id: `c_${Date.now()}`,
      fullName: newCreatorData.fullName || 'Creator Mới',
      username: newCreatorData.username || 'new_koc',
      avatar: newCreatorData.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      bio: newCreatorData.bio || 'Chia sẻ đánh giá chân thực',
      niche: newCreatorData.niche || '',
      location: newCreatorData.location || 'TP. Hồ Chí Minh',
      tags: newCreatorData.tags || ['Review', 'Lifestyle'],
      platforms: newCreatorData.platforms || ['TikTok'],
      companyId: activeCompanyId,
      priority: newCreatorData.priority || 'Medium',
      status: 'new',
      metrics: newCreatorData.metrics || {
        followers: 120000,
        followersDisplay: '120K',
        gmv30D: 150000000,
        gmv30DDisplay: '₫150M',
        engagementRate: 4.5,
        avgViews: 50000,
        avgViewsDisplay: '50K',
        postsCount: 12
      },
      contact: newCreatorData.contact || {
        zalo: '0901234567',
        phone: '0901234567',
        email: 'creator@example.com',
        tiktok: '@new_koc',
        instagram: '@new_koc',
        hasFullContact: true
      },
      aiAnalysis: newCreatorData.aiAnalysis || {
        productFitScore: 88,
        brandFitScore: 86,
        overallScore: 88,
        riskLevel: 'Thấp',
        summary: 'Creator có mức độ tương thích cao với tệp sản phẩm của workspace.',
        strengths: ['Tệp theo dõi tự nhiên', 'Nội dung sáng tạo'],
        cautions: ['Cần xác nhận lịch đăng bài'],
        suggestedAngles: 'Video review trải nghiệm chân thực',
        collaborationProposal: 'Gửi sample trải nghiệm + hoa hồng affiliate',
        bestOutreachTime: 'Thứ 3 lúc 10:00'
      },
      recentVideos: []
    };

    setCreators((prev) => [newCreator, ...prev]);
    creatorRepository.save(newCreator).catch((e) => console.warn('Could not persist creator', e));
    showToast('Thêm Creator thành công', `Đã thêm @${newCreator.username} vào danh sách`, 'success');
  };

  // Add Creator to Campaign
  const handleAddCreatorToCampaign = (creatorId: string, campaignId: string) => {
    setCreators((prev) =>
      prev.map((c) => (c.id === creatorId ? { ...c, campaignId } : c))
    );
  };

  // Add Campaign
  const handleAddCampaign = (newCampData: Partial<Campaign>) => {
    const newCamp: Campaign = {
      id: `camp_${Date.now()}`,
      name: newCampData.name || 'Chiến dịch mới',
      companyId: activeCompanyId,
      productCategory: newCampData.productCategory || activeCompany.industry,
      targetCreators: newCampData.targetCreators || 100,
      contactedCount: 0,
      replyRate: 0,
      acceptedRate: 0,
      sampleSentCount: 0,
      postedCount: 0,
      gmvGenerated: 0,
      gmvDisplay: '₫0',
      status: 'active',
      startDate: newCampData.startDate || '01/06/2026',
      endDate: newCampData.endDate || '31/08/2026',
      description: newCampData.description || 'Chiến dịch booking KOC định kỳ',
      productsAssigned: newCampData.productsAssigned || []
    };

    setCampaigns((prev) => [newCamp, ...prev]);
    campaignRepository.save(newCamp).catch((e) => console.warn('Could not persist campaign', e));
    showToast('Tạo chiến dịch thành công', `Đã khởi tạo ${newCamp.name}`, 'success');
  };

  // Add Company
  const handleAddCompany = (newCompanyData: Partial<Company>) => {
    const newComp: Company = {
      id: newCompanyData.id || `comp_${Date.now()}`,
      name: newCompanyData.name || 'Doanh Nghiệp Mới',
      industry: newCompanyData.industry || 'Bán Lẻ',
      tagline: newCompanyData.tagline || 'Thương hiệu phát triển bền vững',
      description: newCompanyData.description || 'Doanh nghiệp áp dụng booking KOC tự động',
      logo: newCompanyData.logo || 'DN',
      activeCampaignsCount: 0,
      creatorsCount: 0,
      membersCount: 1,
      currency: 'VND',
      aiBrandKnowledge: newCompanyData.aiBrandKnowledge || {
        brandVoice: 'Hiện đại, trẻ trung, uy tín',
        targetAudience: 'Người tiêu dùng thông minh',
        coreValues: ['Chất lượng', 'Sáng tạo'],
        sampleBudgetMonthly: '₫30,000,000',
        preferredPlatforms: ['TikTok', 'Instagram']
      }
    };

    void newComp;
    setIsChooserOpen(true);
  };

  // Add Product (Requirement 2 & 3: Assign unused colorKey from palette)
  const handleAddProduct = (newProduct: Product, useForCampaign?: boolean) => {
    const assignedColorKey = registerOrGetProductColor(
      newProduct.id,
      newProduct.name,
      newProduct.colorKey,
      newProduct.companyId || activeCompanyId
    );
    const enrichedProduct: Product = {
      ...newProduct,
      colorKey: assignedColorKey
    };
    setProducts((prev) => [enrichedProduct, ...prev]);
    showToast(
      'Thêm sản phẩm thành công',
      `Đã thêm "${newProduct.name}" vào danh mục với hạn ngạch ${newProduct.bookingTarget} KOCs.`,
      'success'
    );
    if (useForCampaign) {
      handleNavigate('campaigns');
    }
  };

  const handleUpdateProduct = (updatedProduct: Product) => {
    setProducts((prev) => prev.map((product) => product.id === updatedProduct.id ? updatedProduct : product));
  };

  // Mark Outreach Sent
  const handleMarkOutreachSent = (creatorOrItemId: string) => {
    // Update outreach item
    setOutreachItems((prev) =>
      prev.map((i) =>
        i.id === creatorOrItemId || i.creatorId === creatorOrItemId
          ? { ...i, status: 'sent', lastContact: 'Vừa gửi xong' }
          : i
      )
    );

    // Update creator status to 'contacted'
    setCreators((prev) =>
      prev.map((c) =>
        c.id === creatorOrItemId && c.status === 'ready_to_contact'
          ? { ...c, status: 'contacted' }
          : c
      )
    );

    if (selectedCreator && selectedCreator.id === creatorOrItemId) {
      setSelectedCreator((prev) =>
        prev && prev.status === 'ready_to_contact'
          ? { ...prev, status: 'contacted' }
          : prev
      );
    }

    showToast('Đã đánh dấu Đã gửi', 'Trạng thái creator chuyển sang "Đã liên hệ"', 'success');
  };

  // Outreach Queue Handlers (Sections 6, 7, 8, 9, 10)
  const handleApproveQueueItem = (id: string) => {
    setOutreachQueueItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, messageStatus: 'Đã duyệt' } : item))
    );
    showToast('Đã duyệt tin nhắn', 'Tin nhắn đã sẵn sàng để gửi cho creator.', 'success');
  };

  const handleRegenerateQueueItem = (id: string) => {
    setOutreachQueueItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const matchingCreator = creators.find((c) => c.id === item.creatorId) || {
          id: item.creatorId,
          fullName: item.creatorName,
          username: item.creatorUsername,
          avatar: item.creatorAvatar,
          niche: item.creatorNiche,
          category: item.creatorNiche,
          bio: 'KOL / KOC sáng tạo nội dung',
          location: 'Việt Nam',
          tags: ['Review', 'Lifestyle'],
          platforms: ['TikTok'] as any,
          metrics: {
            followers: 150000,
            followersDisplay: '150K',
            gmv30D: 50000000,
            gmv30DDisplay: '50M',
            engagementRate: 4.5,
            avgViews: 45000,
            avgViewsDisplay: '45K',
            postsCount: 120
          },
          contact: {
            tiktok: `@${item.creatorUsername}`,
            zalo: item.contactInfo.zalo,
            email: item.contactInfo.email,
            hasFullContact: true
          },
          status: 'qualified' as any,
          companyId: item.companyId,
          priority: 'High' as any,
          aiAnalysis: {
            productFitScore: 92,
            brandFitScore: 90,
            overallScore: 91,
            riskLevel: 'Thấp' as any,
            summary: 'Phù hợp cao',
            strengths: ['Tương tác tốt'],
            cautions: [],
            suggestedAngles: 'Trải nghiệm chân thực',
            collaborationProposal: 'Tặng mẫu trải nghiệm',
            bestOutreachTime: '10:00 - 11:30'
          },
          recentVideos: []
        };

        const newMsg = generatePersonalizedMessage(
          item.originalTemplate || item.personalizedMessage,
          matchingCreator,
          {
            productName: item.productName,
            bookingTarget: 50,
            usp: 'chất lượng vượt trội, ứng dụng cao'
          },
          item.companyName,
          item.campaignName,
          item.personalizationLevel || 'Cao'
        );

        return {
          ...item,
          messageStatus: 'Đã tạo',
          personalizedMessage: newMsg,
          aiMessage: newMsg
        };
      })
    );
    showToast('Đã tạo lại tin nhắn AI', 'Nội dung tin nhắn đã được làm mới.', 'info');
  };

  const handleEditQueueItem = (id: string, newContent: string) => {
    setOutreachQueueItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, personalizedMessage: newContent, aiMessage: newContent }
          : item
      )
    );
    showToast('Đã lưu nội dung tin nhắn', 'Thay đổi đã được cập nhật.', 'success');
  };

  const handleMarkQueueSent = (id: string, channel: string) => {
    const targetItem = outreachQueueItems.find((i) => i.id === id);
    if (!targetItem) return;

    const nowFormatted = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    // 1. Update queue item
    setOutreachQueueItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              messageStatus: 'Đã gửi',
              contactStatus: 'Contacted',
              sentAt: nowFormatted,
              sentBy: currentUser.name
            }
          : item
      )
    );

    // 2. Update creator status: Ready to Contact -> Contacted (Section 9)
    setCreators((prev) =>
      prev.map((c) =>
        c.id === targetItem.creatorId && ['ready_to_contact', 'new', 'qualified'].includes(c.status)
          ? { ...c, status: 'contacted' }
          : c
      )
    );

    // 3. Activity Log (Section 9 Requirement: "Xuân Huyền đã liên hệ creator qua Zalo", Thời gian: 21/09/2026 10:32)
    const newLog: ActivityLogItem = {
      id: `act-${Date.now()}`,
      creatorId: targetItem.creatorId,
      creatorName: targetItem.creatorName,
      userName: currentUser.name,
      channel,
      action: `${currentUser.name} đã liên hệ creator qua ${channel}`,
      timestamp: nowFormatted,
      campaignName: targetItem.campaignName,
      productName: targetItem.productName
    };
    setActivityLogs((prev) => [newLog, ...prev]);

    // Also update existing outreachItems if matching
    setOutreachItems((prev) =>
      prev.map((i) =>
        i.creatorId === targetItem.creatorId
          ? { ...i, status: 'sent', lastContact: 'Vừa gửi xong' }
          : i
      )
    );

    showToast(
      'Đã đánh dấu đã gửi',
      `${currentUser.name} đã liên hệ ${targetItem.creatorName} qua ${channel}. Trạng thái creator: "Contacted"`,
      'success'
    );
  };

  const handleAddQueueItems = (newItems: OutreachQueueItem[]) => {
    setOutreachQueueItems((prev) => [...newItems, ...prev]);
  };

  // Filter creators for the active company
  // To provide rich UI feedback, if a company has creators assigned to it, show them;
  // If a company is newly created, show related creators or all creators tagged with that industry
  // Dữ liệu đã được server tách theo công ty, nên mọi creator đọc về đều thuộc công ty đang chọn.
  const companyCreators = creators;
  const importedBookingCreators = creatorsFromBookings(visibleBookings, activeCompany.id);
  const storedByHandle = new Map(creators.map((creator) => [creator.username.replace(/^@/, '').toLowerCase(), creator]));
  const displayCreators = (importedBookingCreators.length > 0 ? importedBookingCreators : companyCreators).map((creator) => {
    const stored = storedByHandle.get(creator.username.replace(/^@/, '').toLowerCase());
    if (!stored) return creator;
    return {
      ...creator,
      avatar: stored.avatar || creator.avatar,
      avatar_url: stored.avatar_url || creator.avatar_url,
      avatar_source: stored.avatar_source || creator.avatar_source,
      avatar_updated_at: stored.avatar_updated_at || creator.avatar_updated_at,
      kalodataCreatorId: stored.kalodataCreatorId,
      kalodataResolvedHandle: stored.kalodataResolvedHandle,
      kalodataResolvedAt: stored.kalodataResolvedAt,
      kalodataSyncStatus: stored.kalodataSyncStatus,
      kalodataLastSyncedAt: stored.kalodataLastSyncedAt,
      kalodataMetrics: stored.kalodataMetrics,
      metrics: {
        ...creator.metrics,
        followers: stored.metrics.followers || (typeof stored.kalodataMetrics?.followers === 'number' ? stored.kalodataMetrics.followers : creator.metrics.followers),
        followersDisplay: stored.metrics.followers > 0 ? stored.metrics.followersDisplay : stored.kalodataMetrics?.followers ? String(stored.kalodataMetrics.followers) : creator.metrics.followersDisplay
      }
    };
  });
  // Creator đang ở giai đoạn tiếp cận (chưa có booking) vẫn hiện trên Kanban cùng creator từ booking.
  const bookedHandles = new Set(displayCreators.map((c) => c.username.replace(/^@/, '').toLowerCase()));
  const pipelineOnly = importedBookingCreators.length > 0
    ? companyCreators.filter((c) => !['imported', 'unreviewed'].includes(c.status) && !c.candidatePool && !bookedHandles.has(c.username.replace(/^@/, '').toLowerCase()))
    : [];
  displayCreators.push(...pipelineOnly);
  const uniqueDisplayCreators = Array.from(new Map(displayCreators.map((creator) => [creator.username.replace(/^@/, '').toLowerCase(), creator])).values());

  // Filter campaigns for active company
  const companyCampaigns = campaigns;
  const displayCampaigns = companyCampaigns;

  // Gatekeeper: If user is not approved (e.g. PENDING, REJECTED, SUSPENDED), block all access!
  if (!isApproved) {
    return (
      <>
        <AccessBlockedScreen />
        <Toast toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  return (
    <div className="flex h-screen bg-[#FAF8FF] text-slate-800 font-sans overflow-hidden antialiased">
      <WorkDigestDialog bookings={visibleBookings} userName={currentUser.name} scope={`${activeTenant?.tenantId ?? ''}.${me?.user.userId ?? ''}`} onGo={handleNavigate} />
      {/* Sidebar Navigation */}
      <div className={`fixed inset-y-0 left-0 z-40 transition-transform duration-200 ${sidebarHidden ? 'lg:hidden' : 'lg:static lg:translate-x-0'} ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <Sidebar
        currentRoute={currentRoute}
        onNavigate={(route) => { setMenuOpen(false); handleNavigate(route); }}
        campaignsCount={displayCampaigns.length}
        creatorsCount={uniqueDisplayCreators.length}
        outreachCount={outreachItems.filter((i) => i.status === 'ready_to_send').length}
        activeCompanyName={activeCompany.name}
      />
      </div>
      {menuOpen && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 w-full overflow-hidden">
        {/* Top Bar with Workspace Switcher, Global Search, Notifications */}
        <TopBar
          onOpenMenu={toggleMenu}
          activeCompany={activeCompany}
          companies={companies}
          onSwitchCompany={handleSwitchCompany}
          onOpenAddCompany={() => setIsChooserOpen(true)}
          onOpenHelp={() => setIsHelpModalOpen(true)}
          onOpenCreateCampaign={() => setIsCreateCampaignOpen(true)}
          onShowToast={showToast}
          systemNotifications={systemNotifications}
          onNavigate={handleNavigate}
          creators={creators}
          campaigns={campaigns}
          products={products}
          bookings={visibleBookings}
          onSelectCreator={handleSelectCreator}
          onSelectCampaign={handleSelectCampaign}
          onOpenBooking={handleOpenBookingFromSearch}
        />

        {/* Dynamic Page Content Router */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 scroll-smooth w-full min-w-0">
          <div className="w-full max-w-[1600px] mx-auto min-w-0">
            <Suspense fallback={<PageLoader />}>
            {/* View Detail Creator (Overrides currentRoute when creator is selected) */}
            {selectedCreator ? (
              <CreatorDetailPage
                creator={selectedCreator}
                activeCompany={activeCompany}
                bookingRecords={visibleBookings}
                onBack={() => setSelectedCreator(null)}
                onNavigate={handleNavigate}
                onMarkSent={handleMarkOutreachSent}
                onUpdateAirContent={(data) => {
                  setCreators((prev) => {
                    const updated = prev.map((c) =>
                      c.id === data.creatorId
                        ? {
                            ...c,
                            status: 'posted' as any,
                            contentTracking: {
                              ...(c.contentTracking || {
                                trackingId: `ct-${c.id}`,
                                creatorId: c.id,
                                campaignId: 'camp-travel-sep-2026',
                                campaignName: 'Travel Creator September - STARGO GARDIS',
                                contentType: 'Video ngắn (Shorts/Reels/TikTok)',
                                submissionStatus: 'approved',
                                plannedPostDate: '2026-09-25'
                              }),
                              actualPostDate: data.actualPostDate,
                              publishedContentUrl: data.publishedContentUrl,
                              publishedPlatform: data.platform,
                              codeAds: data.codeAds,
                              notes: data.notes
                            }
                          }
                        : c
                    );
                    const target = updated.find((c) => c.id === data.creatorId);
                    if (target) {
                      creatorRepository.save(target).catch((e) => console.warn('Could not persist air content', e));
                    }
                    return updated;
                  });
                  if (selectedCreator.id === data.creatorId) {
                    setSelectedCreator((prev) =>
                      prev
                        ? {
                            ...prev,
                            status: 'posted' as any,
                            contentTracking: {
                              ...(prev.contentTracking || {
                                trackingId: `ct-${prev.id}`,
                                creatorId: prev.id,
                                campaignId: 'camp-travel-sep-2026',
                                campaignName: 'Travel Creator September - STARGO GARDIS',
                                contentType: 'Video ngắn (Shorts/Reels/TikTok)',
                                submissionStatus: 'approved',
                                plannedPostDate: '2026-09-25'
                              }),
                              actualPostDate: data.actualPostDate,
                              publishedContentUrl: data.publishedContentUrl,
                              publishedPlatform: data.platform,
                              codeAds: data.codeAds,
                              notes: data.notes
                            }
                          }
                        : null
                    );
                  }
                  showToast('Đã cập nhật bài Air thành công!', `Trạng thái KOC đã chuyển sang "Đã đăng bài"`, 'success');
                }}
                onShowToast={showToast}
                onOpenCopilot={handleOpenCopilot}
              />
            ) : selectedCampaign ? (
              /* View Detail Campaign */
              <CampaignDetailPage
                campaign={selectedCampaign}
                company={activeCompany}
                creators={displayCreators}
                companies={companies}
                campaigns={campaigns}
                products={products}
                onBack={() => setSelectedCampaign(null)}
                onSelectCreator={handleSelectCreator}
                onUpdateCreatorStatus={handleUpdateCreatorStatus}
                onAddCreatorToCampaign={handleAddCreatorToCampaign}
                onOpenAddCreator={() => setIsAddCreatorOpen(true)}
                onAddOutreachItems={handleAddQueueItems}
                onShowToast={showToast}
                onOpenCopilot={handleOpenCopilot}
              />
            ) : (
              /* Standard Routes */
              <>
                {/* Chỉ chủ công ty, và chỉ khi công ty chưa có booking nào trên server (không ghi đè dữ liệu đang có). */}
                {isOwner && dataLoaded && bookings.length === 0 && activeTenant && (
                  <LegacyDataImport tenantId={activeTenant.tenantId} tenantName={activeTenant.name} toast={showToast} onImported={() => window.location.reload()} />
                )}
                {currentRoute === 'dashboard' && (
                  <DashboardPage
                    activeCompany={activeCompany}
                    bookings={visibleBookings}
                    onNavigate={handleNavigate}
                  />
                )}

                {currentRoute === 'booking-operations' && (
                  <BookingOperationsPage
                    activeCompany={activeCompany}
                    companies={companies}
                    campaigns={displayCampaigns}
                    products={products}
                    bookings={visibleBookings}
                    onUpdateBookings={handleUpdateBookings}
                    onShowToast={showToast}
                    initialBookingId={bookingToOpenId}
                    onInitialBookingOpened={() => setBookingToOpenId(null)}
                  />
                )}

                {currentRoute === 'booking-room' && (
                  <BookingRoomPage bookings={visibleBookings} currentUser={currentUser} onShowToast={showToast} />
                )}

                {currentRoute === 'creators' && (
                  <CreatorsPage
                    creators={uniqueDisplayCreators}
                    activeCompany={activeCompany}
                    companies={companies}
                    campaigns={campaigns}
                    products={products}
                    filters={filters}
                    onFilterChange={setFilters}
                    onResetFilters={() => setFilters(initialFilters)}
                    onSelectCreator={handleSelectCreator}
                    onOpenAddCreator={() => setIsAddCreatorOpen(true)}
                    onNavigate={handleNavigate}
                    onQuickOutreach={handleQuickOutreach}
                    onUpdateCreator={(updatedCreator) => {
                      setCreators((prev) =>
                        prev.map((c) => (c.id === updatedCreator.id ? updatedCreator : c))
                      );
                      creatorRepository.save(updatedCreator).catch(console.warn);
                    }}
                    onShowToast={showToast}
                  />
                )}

                {currentRoute === 'data-hub' && (
                  <DataHubPage
                    activeCompany={activeCompany}
                    onNavigate={handleNavigate}
                    onReloadCreators={handleReloadCreators}
                    onAddOutreachItems={handleAddQueueItems}
                    onShowToast={showToast}
                    onOpenCopilot={handleOpenCopilot}
                    creators={uniqueDisplayCreators}
                  />
                )}

                {currentRoute === 'campaigns' && (
                  <CampaignsPage
                    campaigns={campaigns}
                    companies={companies}
                    activeCompany={activeCompany}
                    onSelectCampaign={handleSelectCampaign}
                    onOpenCreateCampaign={() => setIsCreateCampaignOpen(true)}
                  />
                )}

                {currentRoute === 'kanban' && (
                  <KanbanPage
                    creators={uniqueDisplayCreators}
                    activeCompany={activeCompany}
                    campaigns={displayCampaigns}
                    onSelectCreator={handleSelectCreator}
                    onUpdateCreatorStatus={handleUpdateCreatorStatus}
                    onOpenAddCreator={() => setIsAddCreatorOpen(true)}
                  />
                )}

                {currentRoute === 'outreach' && (
                  <OutreachPage
                    outreachItems={outreachItems}
                    queueItems={outreachQueueItems}
                    activityLogs={activityLogs}
                    creators={uniqueDisplayCreators}
                    companies={companies}
                    campaigns={campaigns}
                    products={products}
                    activeCompany={activeCompany}
                    onSelectCreator={handleSelectCreator}
                    onApproveItem={handleApproveQueueItem}
                    onRegenerateItem={handleRegenerateQueueItem}
                    onEditItem={handleEditQueueItem}
                    onMarkSent={handleMarkQueueSent}
                    onAddQueueItems={handleAddQueueItems}
                    onShowToast={showToast}
                  />
                )}

                {currentRoute === 'analytics' && (
                  <AnalyticsPage
                    activeCompany={activeCompany}
                    bookings={visibleBookings}
                  />
                )}

                {currentRoute === 'campaign-agent' && <CampaignAgentPage products={products.filter((p) => p.companyId === activeCompany.id)} onAddProduct={handleAddProduct} onShowToast={showToast} />}

                {currentRoute === 'agents' && (
                  <AIAgentCenterPage
                    activeCompany={activeCompany}
                    creators={uniqueDisplayCreators}
                    bookings={visibleBookings}
                    canWrite={canWrite}
                    canImport={Boolean(currentUser.isOwner)}
                    onUpdateBookings={handleUpdateBookings}
                    onNavigate={handleNavigate}
                    onOpenCopilot={handleOpenCopilot}
                  />
                )}

                {currentRoute === 'companies' && (
                  <CompaniesPage
                    companies={companies}
                    activeCompany={activeCompany}
                    onSwitchCompany={handleSwitchCompany}
                    onOpenAddCompany={() => setIsChooserOpen(true)}
                    onShowToast={showToast}
                  />
                )}

                {currentRoute === 'products' && (
                  <ProductsPage
                    products={products}
                    bookings={visibleBookings}
                    activeCompany={activeCompany}
                    onShowToast={showToast}
                    onNavigate={handleNavigate}
                    onAddProduct={handleAddProduct}
                    onUpdateProduct={handleUpdateProduct}
                  />
                )}

                {currentRoute === 'settings' && (
                  <SettingsPage
                    activeCompany={activeCompany}
                    onShowToast={showToast}
                  />
                )}

                {currentRoute === 'owner-control-center' && currentUser.isOwner && (
                  <OwnerControlCenterPage
                    activeCompany={activeCompany}
                    creators={creators}
                    bookings={visibleBookings}
                    outreachQueue={outreachQueueItems}
                    ownerName={currentUser.name}
                    onOpenCopilot={handleOpenCopilot}
                  />
                )}

                {OWNER_ONLY_ROUTES.includes(currentRoute) && !currentUser.isOwner && (
                  <DashboardPage activeCompany={activeCompany} bookings={visibleBookings} onNavigate={handleNavigate} />
                )}
              </>
            )}
            </Suspense>
          </div>
        </main>
      </div>

      {/* Floating AI Button (Accessible across all pages) */}
      <FloatingCopilotButton
        isOpen={isCopilotOpen}
        onClick={() => handleOpenCopilot()}
      />

      {/* Booking Copilot AI Drawer */}
      <Suspense fallback={null}>
      {isCopilotOpen && <BookingCopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        context={currentCopilotContext}
        activeCompany={activeCompany}
        creators={uniqueDisplayCreators}
        campaigns={campaigns}
        bookings={visibleBookings}
        initialPrompt={copilotInitialPrompt}
        onSelectCreator={(c) => {
          setSelectedCreator(c);
          setIsCopilotOpen(false);
        }}
        onNavigate={(route) => {
          handleNavigate(route);
          setIsCopilotOpen(false);
        }}
        onShowToast={showToast}
      />}

      {/* Global Modals */}
      {isCreateCampaignOpen && <CreateCampaignModal
        isOpen={isCreateCampaignOpen}
        onClose={() => setIsCreateCampaignOpen(false)}
        activeCompany={activeCompany}
        products={products.filter((p) => p.companyId === activeCompany.id)}
        onCreateCampaign={handleAddCampaign}
      />}

      {isAddCreatorOpen && <AddCreatorModal
        isOpen={isAddCreatorOpen}
        onClose={() => setIsAddCreatorOpen(false)}
        activeCompany={activeCompany}
        onAddCreator={handleAddCreator}
      />}

      {isAddCompanyOpen && <AddCompanyModal
        isOpen={isAddCompanyOpen}
        onClose={() => setIsAddCompanyOpen(false)}
        onAddCompany={handleAddCompany}
      />}

      {isChooserOpen && (
        <div className="fixed inset-0 z-[120] overflow-y-auto bg-slate-900/40">
          <CompanyChooser onCancel={() => setIsChooserOpen(false)} onDone={() => setIsChooserOpen(false)} />
        </div>
      )}

      {isHelpModalOpen && <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
      />}
      </Suspense>

      {/* Toast Notification Container */}
      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}

/** Cổng vào: chưa đăng nhập → Google; chưa có công ty → chọn/vào/tạo công ty; có → app của đúng công ty đó. */
function WorkspaceRouter() {
  const { me, activeTenant } = useAuth();
  if (me === undefined) return <WorkspaceLoading />;
  if (me === null) return <LoginScreen />;
  if (!activeTenant) return <CompanyChooser />;
  return <AppContent key={activeTenant.tenantId} />;
}

/** Quét QR xem thử: server chuyển tới /?hello=1 → hiện màn "Xin chào" 2 giây rồi vào hệ thống. */
const useHelloOnce = () => {
  const [hello, setHello] = useState(() => new URLSearchParams(window.location.search).get('hello') === '1');
  const done = useCallback(() => {
    const u = new URL(window.location.href);
    u.searchParams.delete('hello');
    window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    setHello(false);
  }, []);
  return { hello, done };
};

export default function App() {
  const { hello, done } = useHelloOnce();
  return (
    <AuthProvider>
      <WorkspaceRouter />
      {hello && <WelcomeSplash onDone={done} />}
    </AuthProvider>
  );
}
