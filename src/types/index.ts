export type NavigationRoute = 
  | 'dashboard' 
  | 'booking-operations'
  | 'campaigns' 
  | 'campaign-detail'
  | 'creators' 
  | 'creator-detail' 
  | 'data-hub'
  | 'outreach' 
  | 'kanban' 
  | 'analytics' 
  | 'agents'
  | 'campaign-agent'
  | 'companies' 
  | 'products' 
  | 'settings'
  | 'booking-room'
  | 'owner-control-center';

export type ImportType = 'creator_discovery' | 'booking_operations';

export type CreatorStatus = 
  | 'imported'
  | 'unreviewed'
  | 'new'
  | 'qualified'
  | 'ready_to_contact'
  | 'contacted'
  | 'replied'
  | 'interested'
  | 'accepted'
  | 'shipping_updated'
  | 'waiting_air'
  | 'late_air'
  | 'posted'
  | 'completed'
  | 'rejected';

export type ShippingStatus = 
  | 'Chưa có mã vận đơn'
  | 'Đã có mã vận đơn'
  | 'Đang vận chuyển'
  | 'Đã giao hàng';

export interface ShippingInfo {
  carrier: string;
  trackingCode: string;
  shippingStatus?: ShippingStatus;
  status?: 'no_tracking' | 'has_tracking' | 'shipping' | 'delivered';
  updatedDate: string;
  receivedDate?: string;
  notes?: string;
}

export interface ContentTracking {
  expectedAirDate?: string;
  plannedPostDate?: string;
  demoVideoUrl?: string;
  leaderApproved?: boolean;
  actualAirDate?: string;
  actualPostDate?: string;
  publishedVideoUrl?: string;
  publishedContentUrl?: string;
  adsCode?: string;
  platform?: 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';
  contentStatus?: 'Chờ video' | 'Chờ duyệt' | 'Đã duyệt' | 'Đã air' | 'Chờ Air' | 'Trễ lịch Air' | 'Đã đăng bài';
  notes?: string;
  scheduledAirDate?: string;
  draftVideoUrl?: string;
  leaderApproval?: 'pending' | 'approved' | 'revision_requested';
  liveVideoUrl?: string;
  status?: 'waiting_video' | 'pending_approval' | 'approved' | 'live' | 'waiting_air' | 'late_air';
}

export interface OptionalPerformance {
  // Database readiness properties
  gmv?: number | string;
  gmvDisplay?: string;
  orders?: number;
  revenue?: number | string;
  revenueDisplay?: string;
  conversionRate?: number | string;
  conversion_rate?: number | string;
  roi?: number | string;
  codeAds?: string;
  code_ads?: string;
  adsCode?: string;
  videoLink?: string;
  video_link?: string;
  videoUrl?: string;
  leaderNote?: string;
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  tagline: string;
  description: string;
  logo: string;
  activeCampaignsCount: number;
  creatorsCount: number;
  membersCount: number;
  currency: string;
  aiBrandKnowledge: {
    brandVoice: string;
    targetAudience: string;
    coreValues: string[];
    sampleBudgetMonthly: string;
    preferredPlatforms: string[];
  };
}

export interface Product {
  id: string;
  companyId: string;
  name: string;
  productName?: string; // alias
  colorKey?: string; // Stored Product Color Key (Requirement 2)
  category: string;
  price: number | null;
  listPrice?: number; // alias
  priceDisplay?: string;
  commissionRate?: number; // legacy / default rate in %
  tiktokOrganicCommissionRate?: number; // Hoa hồng tự nhiên TikTok Shop (%)
  tiktokAdsCommissionRate?: number; // Hoa hồng quảng cáo TikTok Shop (%)
  shopeeCommissionRate?: number; // Hoa hồng Shopee (%)
  otherPlatformCompensation?: string; // Thù lao / chính sách tùy chỉnh cho nền tảng khác
  includeCommissionInOutreach?: boolean; // Đưa thông tin hoa hồng vào tin nhắn
  image: string;
  displayName?: string;
  brand?: string;
  briefUrl?: string;
  coverImageUrl?: string | null;
  coverImageStatus?: 'available' | 'missing' | 'external';
  targetCreatorProfile?: string;
  productUrlStatus?: 'available' | 'pending';
  source?: string;
  createdAt?: string;
  updatedAt?: string;
  coverImage?: string; // cover image
  galleryImages?: string[]; // list of gallery images
  tiktokShopUrl?: string; // TikTok Shop product link
  shopeeUrl?: string; // Shopee product link
  websiteUrl?: string; // Website / Landing page link
  bookingNote?: string; // Internal booking team notes (USP, hook, insight)
  activeCampaigns: string[];
  campaignName?: string;
  bookingTarget?: number;
  bookingAccepted?: number;
  bookingStatus?: 'Đang booking' | 'Đã đủ booking';
  aiKnowledgeStatus: 'indexed' | 'pending' | 'draft';
  description: string;
  usp: string;
  targetCustomer: string;
  samplePolicy: string;
  keyFeatures: string[];
}

export interface CreatorMetrics {
  followers: number;
  followersDisplay: string;
  gmv30D: number;
  gmv30DDisplay: string;
  engagementRate: number;
  avgViews: number;
  avgViewsDisplay: string;
  postsCount: number;
}

export interface CreatorContact {
  zalo?: string;
  phone?: string;
  email?: string;
  instagram?: string;
  tiktok: string;
  hasFullContact: boolean;
}

export interface VideoContent {
  id: string;
  title: string;
  thumbnail: string;
  views: string;
  likes: string;
  engagement?: string;
  platform?: 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';
  date: string;
  category: string;
  link: string;
  duration: string;
}

export interface AIAnalysisData {
  productFitScore: number;
  brandFitScore: number;
  overallScore: number;
  riskLevel: 'Thấp' | 'Trung bình' | 'Cao';
  summary: string;
  strengths: string[];
  cautions: string[];
  suggestedAngles: string;
  collaborationProposal: string;
  bestOutreachTime: string;
}

export type RelationshipStatus = 'New Creator' | 'Returning Creator' | 'Frequent Collaborator';

export type CompensationType = 
  | 'Affiliate Commission'
  | 'Fixed Fee'
  | 'Freecast'
  | 'Hybrid'
  | 'Custom'
  | 'Chưa cấu hình';

export interface CollaborationRecord {
  id: string;
  period: string; // e.g., '09/2026'
  date: string; // e.g., '12/09/2026'
  companyName: string; // e.g., 'SAKOS', 'Beauty House'
  companyId?: string;
  campaignName: string; // e.g., 'Travel Creator September'
  campaignId?: string;
  productName: string; // e.g., 'STARGO GARDIS'
  productVariant?: string; // Mẫu màu sắc / Phân loại
  bookingQuantity?: number; // Số lượng chốt Booking
  owner?: string; // PIC (Người phụ trách)
  quote?: string | number; // Báo giá (Cast)
  bookingStatus: 'Accepted' | 'Completed' | 'Pending' | 'Rejected' | 'Interested';
  contentStatus: 'Posted' | 'Approved' | 'In Progress' | 'Waiting Video' | 'Chờ Air' | 'Trễ lịch Air' | 'Đã đăng bài';
  trackingStatus: 'Delivered' | 'In Transit' | 'Ready' | 'No Tracking';
  trackingCode?: string; // Mã vận đơn
  shippingDate?: string; // Ngày gửi hàng
  receivedDate?: string; // Ngày nhận hàng
  plannedPostDate?: string; // Ngày Air dự kiến (optional)
  actualPostDate?: string; // Ngày Air thực tế (chỉ có sau khi bài đã được đăng)
  publishedLink?: string;
  publishedContentUrl?: string; // Link video / bài đã Air
  platform?: 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';
  codeAds?: string;
  adsCode?: string; // Spark Ads Code
  leaderApproval?: string; // Duyệt từ leader
  leaderNote?: string; // Note leader
  note?: string;
  compensationType?: CompensationType | string;
  commissionRate?: number | string;
  bookingFee?: number | string;
}

export interface ProductCollaboration {
  productName: string;
  companyName: string;
  collaborationCount: number;
  lastDate: string;
}

export interface CreatorRelationshipSummary {
  totalCollaborations: number;
  lastCollaborationDate: string;
  campaignsCount: number;
  productsCount: number;
  relationshipStatus: RelationshipStatus;
}

export type AvatarSource = 'kalodata' | 'custom' | 'upload' | 'placeholder';

export interface Creator {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  avatar_url?: string | null;
  avatar_source?: AvatarSource;
  avatar_updated_at?: string | null;
  bio: string;
  niche: string;
  category?: string;
  location: string;
  tags: string[];
  platforms: ('TikTok' | 'Instagram' | 'YouTube' | 'Facebook')[];
  metrics: CreatorMetrics;
  contact: CreatorContact;
  status: CreatorStatus;
  companyId: string;
  campaignId?: string;
  campaignName?: string;
  priority: 'High' | 'Medium' | 'Low';
  aiAnalysis: AIAnalysisData;
  aiFitScore?: number | null;
  aiFitLabel?: string;
  aiFitCalculatedAt?: string;
  aiFitVersion?: string;
  recentVideos: VideoContent[];
  notes?: string;
  lastContactDate?: string;
  sampleTrackingCode?: string;
  shippingInfo?: ShippingInfo;
  contentTracking?: ContentTracking;
  optionalPerformance?: OptionalPerformance;
  collaborationLink?: string;
  plannedPostDate?: string; // Ngày Air dự kiến (optional)
  actualPostDate?: string; // Ngày Air thực tế (chỉ có sau khi bài đã được đăng)
  publishedContentUrl?: string; // Link video / bài đã Air
  postPlatform?: 'TikTok' | 'Instagram' | 'YouTube' | 'Facebook';
  codeAds?: string;
  postNotes?: string;
  relationshipSummary?: CreatorRelationshipSummary;
  collaborationHistory?: CollaborationRecord[];
  productHistory?: ProductCollaboration[];
  dataLineage?: DataLineage;
  dataPeriod?: string;
  kalodataUrl?: string;
  kalodataCreatorId?: string;
  kalodataRegion?: string;
  kalodataSyncStatus?: 'unresolved' | 'resolving' | 'resolved' | 'syncing' | 'synced' | 'not_found' | 'ambiguous' | 'pending' | 'error';
  kalodataResolvedHandle?: string;
  kalodataResolvedAt?: string;
  kalodataLastSyncedAt?: string;
  kalodataMetrics?: {
    followers?: number | string;
    revenue30d?: number | string;
    engagement?: number | string;
    salesVolume30d?: number | string;
    avgOrderValue30d?: number | string;
    videoRevenue30d?: number | string;
    liveRevenue30d?: number | string;
    videoViews30d?: number | string;
    liveViews30d?: number | string;
    videoGpm30d?: number | string;
    liveGpm30d?: number | string;
    newFollowers30d?: number | string;
    videos30d?: number | string;
    lives30d?: number | string;
    shops30d?: number | string;
    products30d?: number | string;
    revenueTrend?: unknown;
    topProductIds?: string[];
  };
  videoCount?: number;
  viewsCount?: number;
  sourceType?: 'kalodata' | 'excel' | 'sheets' | 'manual' | string;
  importType?: ImportType;
  candidatePool?: boolean;
}

export interface Campaign {
  id: string;
  companyId: string;
  name: string;
  productCategory: string;
  status: 'active' | 'planning' | 'completed' | 'paused';
  startDate: string;
  endDate: string;
  targetCreators: number;
  acceptedCount?: number;
  qualifiedCount?: number;
  repliedCount?: number;
  bookingStatus?: 'Đang booking' | 'Đã đủ booking';
  contactedCount: number;
  replyRate: number;
  acceptedRate: number;
  shippingUpdatedCount?: number;
  sampleSentCount?: number;
  postedCount: number;
  completedCount?: number;
  gmvGenerated?: number;
  gmvDisplay?: string;
  hasSalesData?: boolean;
  salesPerformance?: {
    gmv?: number | string;
    gmvDisplay?: string;
    orders?: number;
    revenue?: number | string;
    revenueDisplay?: string;
    roi?: number | string;
    conversionRate?: number | string;
    conversion_rate?: number | string;
  };
  bookingPerformance?: {
    contactRate: number;
    replyRate: number;
    acceptedRate: number;
    postCompletionRate: number;
  };
  description: string;
  productsAssigned: string[];
  productInfo?: ProductCampaignInfo;
  outreachTemplate?: string;
  aiPersonalizationLevel?: 'Thấp' | 'Vừa' | 'Cao';
  aiPersonalizationEnabled?: boolean;
  followUpDays?: string;
}

export type MessageStatus = 'Chưa tạo' | 'Đã tạo' | 'Đã duyệt' | 'Đã gửi';
export type ContactQueueStatus = 'Chưa liên hệ' | 'Ready to Contact' | 'Contacted' | 'Cần Follow-up' | 'Đã phản hồi';
export type PersonalizationLevel = 'Thấp' | 'Vừa' | 'Cao';

export interface ProductCampaignInfo {
  productName: string;
  productUrl?: string;
  productImage?: string;
  productPrice?: number | string;
  category?: string;
  shortDescription?: string;
  usp?: string; // USP / Điểm nổi bật
  targetCustomer?: string; // Đối tượng khách hàng
  bookingTarget?: number; // Booking Target
  collaborationPolicy?: string; // Chính sách hợp tác (optional)
  compensationType?: CompensationType;
  commissionRate?: number | string; // e.g. "12%" or 12
  tiktokOrganicCommissionRate?: number | string;
  tiktokAdsCommissionRate?: number | string;
  shopeeCommissionRate?: number | string;
  otherPlatformCompensation?: string;
  includeCommissionInOutreach?: boolean;
  bookingFee?: number | string; // e.g. "500.000 VND" or 500000
  compensationNote?: string; // Ghi chú cho Custom
}

export interface OutreachQueueItem {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorUsername: string;
  creatorAvatar: string;
  creatorNiche: string;
  creatorCategory?: string;
  companyId: string;
  companyName: string;
  campaignId: string;
  campaignName: string;
  productName: string;
  productPrice?: number | string;
  compensationType?: CompensationType | string;
  commissionRate?: number | string;
  tiktokOrganicCommissionRate?: number | string;
  tiktokAdsCommissionRate?: number | string;
  shopeeCommissionRate?: number | string;
  otherPlatformCompensation?: string;
  includeCommissionInOutreach?: boolean;
  bookingFee?: number | string;
  compensationNote?: string;
  channel: 'Zalo' | 'TikTok' | 'Email' | 'Instagram' | 'Không có kênh';
  availableChannels: ('Zalo' | 'TikTok' | 'Email' | 'Instagram')[];
  contactInfo: {
    zalo?: string;
    tiktok?: string;
    email?: string;
    instagram?: string;
    phone?: string;
  };
  hasContact: boolean;
  messageStatus: MessageStatus;
  contactStatus: ContactQueueStatus;
  originalTemplate: string;
  originalMessage?: string;
  personalizedMessage: string;
  aiMessage?: string;
  personalizationLevel: PersonalizationLevel;
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  sentAt?: string;
  sentBy?: string;
  followUpDays?: string;
  followUpDueDate?: string;
  note?: string;
}

export interface ActivityLogItem {
  id: string;
  creatorId: string;
  creatorName: string;
  userName: string;
  channel: string;
  action: string;
  timestamp: string;
  campaignName?: string;
  productName?: string;
}

export interface OutreachMessageItem {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorUsername: string;
  creatorAvatar: string;
  companyId: string;
  campaignId: string;
  campaignName: string;
  channel: 'Zalo' | 'TikTok' | 'Email';
  content: string;
  lastContact: string;
  status: 'ready_to_send' | 'sent' | 'replied' | 'follow_up_needed';
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type?: 'success' | 'info' | 'warning' | 'error';
}

export interface SmartFilterState {
  search: string;
  platform: string;
  category: string;
  minGmv: number;
  minFollowers: number;
  minAiScore: number;
  contactStatus: string;
  status: string;
  location: string;
}

export type UserRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type AccountStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type PermissionModule = 
  | 'creators'
  | 'campaigns'
  | 'outreach'
  | 'kanban'
  | 'analytics'
  | 'data-hub'
  | 'companies'
  | 'products'
  | 'agents'
  | 'settings'
  | 'booking-operations';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  initials: string;
  role: UserRole | null;
  status: AccountStatus;
  title?: string;
  workspaceMembership: string;
  requestedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  lastActive?: string;
  permissions: Record<PermissionModule, boolean>;
  phone?: string;
  rejectionReason?: string;
  isOwner?: boolean;
  /** Quản trị nền tảng: chủ cả hệ thống, có quyền như chủ ở mọi công ty. */
  isSystemOwner?: boolean;
}

export interface AccessRequest {
  id: string;
  userId: string;
  userName: string;
  email: string;
  avatar?: string;
  initials: string;
  workspaceName: string;
  requestedAt: string;
  status: AccountStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  roleGranted?: UserRole;
  note?: string;
}

export interface CurrentUser {
  id?: string;
  name: string;
  role: string;
  initials: string;
  email: string;
  title: string;
  avatar?: string;
  status?: AccountStatus;
  workspaceMembership?: string;
  permissions?: Partial<Record<PermissionModule, boolean>>;
  isOwner?: boolean;
}

export interface AIAgent {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  iconName: string;
  category: 'discovery' | 'analysis' | 'outreach' | 'tracking' | 'campaign';
  status: 'ready' | 'running' | 'waiting_review' | 'idle';
  sampleInput: string;
  lastRun?: string;
  metrics?: {
    label: string;
    value: string;
  };
}

export interface AgentActivityItem {
  id: string;
  time: string;
  agentName: string;
  action: string;
  campaign: string;
  result: string;
  status: 'Completed' | 'Waiting Review' | 'In Progress' | 'Action Needed';
}

export interface DataLineage {
  source: 'Google Sheet' | 'Excel / CSV' | 'Kalodata' | 'Manual' | string;
  sourceFile?: string;
  sourceSheet?: string;
  sourceRow?: number;
  importedAt?: string;
  updatedAt?: string;
  lastSynced?: string;
  enrichedBy?: string;
  lastUpdatedBy: string;
}

export interface ImportErrorItem {
  row: number;
  field: string;
  value: string;
  reason: string;
}

export interface ImportSession {
  id: string;
  sourceType: 'excel' | 'sheets' | 'csv' | 'manual';
  fileName: string;
  sheetName: string;
  importedAt: string;
  importedBy: string;
  totalRows: number;
  createdRows: number;
  updatedRows: number;
  skippedRows: number;
  errorRows: number;
  status: 'Completed' | 'Failed' | 'Partial';
  errorDetails?: ImportErrorItem[];
}

export interface DataSource {
  id: 'excel' | 'sheets' | 'kalodata';
  name: string;
  status: 'Connected' | 'Not connected' | 'Manual import';
  lastSync: string;
  recordsCount: number;
  description: string;
  badgeColor?: string;
}

export interface SyncHistoryItem {
  id: string;
  timestamp: string;
  source: string;
  records: number;
  updated: number;
  skipped: number;
  errors: number;
  status: 'Completed' | 'In Progress' | 'Failed';
  duration?: string;
  syncedBy?: string;
}

export interface ColumnMappingItem {
  fileField: string;
  systemField: string;
  sampleValue: string;
  required: boolean;
  status: 'matched' | 'unmapped' | 'ignored';
}

export interface KalodataCreator {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  category: string;
  followers: string;
  gmv: string;
  engagement: string;
  salesVolume?: string;
  views?: string;
  videos?: string;
  source?: string;
  creatorType: string;
  enrichStatus: 'updated' | 'not_found' | 'need_review' | 'pending';
  lastEnriched?: string;
}

export interface GoogleSheetSyncConfig {
  sheetUrl: string;
  sheetName: string;
  mappingProfile: string;
  autoSyncInterval: string;
  twoWaySyncEnabled: boolean;
}

export interface GoogleSheetMappingProfile {
  id: string;
  name: string;
  description: string;
  targetType: 'booking' | 'creators';
  mappings: Record<string, string>; // systemKey -> sheetColumn
}

// ==========================================
// BOOKING OPERATIONS MODULE DATA MODEL
// ==========================================

export type BookingStatus =
  | 'Accepted' // Đã đồng ý
  | 'Shipping Pending' // Chờ vận đơn
  | 'In Transit' // Đang vận chuyển
  | 'Delivered' // Đã nhận hàng
  | 'Waiting Content' // Chờ nội dung
  | 'Waiting Leader Approval' // Chờ Leader duyệt
  | 'Ready to Air' // Sẵn sàng Air
  | 'Posted' // Đã Air
  | 'Completed'; // Hoàn thành

export type BookingSyncStatus = 'synced' | 'syncing' | 'needs_sync' | 'conflict' | 'error';

export interface BookingConflictField {
  field: string;
  label: string;
  appValue: string | number;
  sheetValue: string | number;
}

export interface BookingRecord {
  bookingRecordId: string; // Stable unique ID (e.g. 'BK-2026-001')
  ownerPic: string; // PIC (Người phụ trách)
  creatorId: string; // ID nhà sáng tạo (e.g. '@linh.chaau' or 'c-1')
  creatorName?: string; // Tên hiển thị
  creatorAvatar?: string;
  avatar_url?: string | null;
  avatar_source?: AvatarSource;
  avatar_updated_at?: string | null;
  creatorUrl: string; // Link Creator
  creatorInfoRaw: string; // Thông tin Creator
  gmv: string | number; // GMV 30 days
  quote: string | number; // Báo giá
  castingDate: string; // Ngày báo cast
  bookingQuantity: number; // Số lượng chốt Booking
  productName: string; // Mẫu sản phẩm chọn
  productVariant: string; // Màu sắc chọn
  shippingQuantity: number; // Số lượng gửi
  item: string; // Item
  creatorGroup: string; // Nhóm Creator
  firstContactDate: string; // Ngày bắt đầu trao đổi
  trackingCode: string; // Mã vận đơn GHTK / Bưu cục
  progressTrackingUrl?: string; // Link bảng/portal theo dõi tiến độ booking
  shippingDate: string; // Ngày gửi hàng
  receivedDate: string; // Ngày nhận hàng
  plannedPostDate: string; // Ngày air dự kiến
  videoDemoUrl: string; // Video demo
  leaderConfirmation: string; // Xác nhận từ leader
  publishedContentUrl: string; // Link video Air
  actualPostDate: string; // Ngày Air Thực tế
  adsCode: string; // Code Ads
  ordersAfter15Days?: number | null; // Số đơn KOC (update sau 15 ngày kể từ khi video được air) - OPTIONAL!
  leaderApproval: string; // Duyệt từ leader
  leaderNote: string; // Note leader
  companyId: string; // Workspace ID
  campaignId: string; // Campaign ID
  campaignName?: string;
  commissionRate?: string;
  productId?: string; // Product ID
  colorKey?: string; // Stored Product Color Key
  creatorProfileId?: string; // Links to Creator ID in database
  createdAt: string;
  updatedAt: string;
  lastSyncedAt?: string;
  lastUpdatedBy?: string; // e.g. "Xuân Huyền"
  bookingStatus: BookingStatus;
  shippingStatus?: 'pending' | 'shipped' | 'delivered' | 'returned' | string;
  contentStatus?: 'not_started' | 'draft_submitted' | 'leader_approved' | 'posted' | string;
  leaderStatus?: 'pending' | 'approved' | 'changes_requested' | 'rejected' | string;
  syncStatus: BookingSyncStatus;
  accessLevel?: 'admin_only'; // chỉ OWNER/ADMIN xem được
  /** Trạng thái xử lý việc ở trang AI Agents: đã xong một loại việc, hoặc hoãn tới ngày (YYYY-MM-DD). */
  agentTask?: { doneKind?: string; snoozeUntil?: string };
  conflictData?: BookingConflictField;
}
