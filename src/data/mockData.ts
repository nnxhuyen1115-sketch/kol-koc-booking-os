import { Company, Product, Campaign, Creator, OutreachMessageItem } from '../types';
export { currentUser } from './currentUser';

export const INITIAL_COMPANIES: Company[] = [
  {
    id: 'travel-gear',
    name: 'SAKOS',
    industry: 'Travel & Outdoor',
    tagline: 'Thiết bị & phụ kiện du lịch khám phá thế hệ mới',
    description: 'Thương hiệu chuyên sản xuất balo du lịch siêu nhẹ, vali chống va đập, túi phụ kiện trekking và đồ dùng cắm trại phong cách tối giản.',
    logo: 'TG',
    activeCampaignsCount: 3,
    creatorsCount: 648,
    membersCount: 8,
    currency: 'VND',
    aiBrandKnowledge: {
      brandVoice: 'Tràn đầy năng lượng, đáng tin cậy, yêu thiên nhiên, đề cao trải nghiệm thực tế',
      targetAudience: 'Người trẻ 20–35 tuổi, dân văn phòng thích xê dịch cuối tuần, phượt thủ, travel blogger',
      coreValues: ['Bền bỉ', 'Tiện dụng', 'Thân thiện môi trường', 'Thiết kế thông minh'],
      sampleBudgetMonthly: '₫150,000,000',
      preferredPlatforms: ['TikTok', 'Instagram Reels', 'YouTube Shorts']
    }
  },
  {
    id: 'beauty-house',
    name: 'Beauty House',
    industry: 'Beauty & Personal Care',
    tagline: 'Mỹ phẩm thuần chay & chăm sóc da khoa học',
    description: 'Chuỗi sản phẩm chăm sóc da dịu nhẹ chuẩn da liễu, serum phục hồi, kem chống nắng kiềm dầu và son tint dưỡng ẩm.',
    logo: 'BH',
    activeCampaignsCount: 2,
    creatorsCount: 412,
    membersCount: 6,
    currency: 'VND',
    aiBrandKnowledge: {
      brandVoice: 'Nhẹ nhàng, chân thành, khoa học, thẩm mỹ và tích cực',
      targetAudience: 'Nữ 18–32 tuổi quan tâm skincare an toàn, sinh viên và nhân viên văn phòng',
      coreValues: ['Thuần chay 100%', 'Không thử nghiệm trên động vật', 'Minh bạch thành phần'],
      sampleBudgetMonthly: '₫120,000,000',
      preferredPlatforms: ['TikTok', 'Instagram', 'Shopee Live']
    }
  },
  {
    id: 'home-living',
    name: 'Home Living VN',
    industry: 'Home & Living',
    tagline: 'Nâng tầm không gian sống ấm cúng và tiện nghi',
    description: 'Đồ gia dụng thông minh, đèn ngủ decor khuếch tán tinh dầu, ga gối cotton tự nhiên và giải pháp sắp xếp nhà bếp thông minh.',
    logo: 'HL',
    activeCampaignsCount: 2,
    creatorsCount: 188,
    membersCount: 4,
    currency: 'VND',
    aiBrandKnowledge: {
      brandVoice: 'Ấm cúng, thanh lịch, tinh tế, truyền cảm hứng sống chậm',
      targetAudience: 'Gia đình trẻ, người độc thân thích decor nhà, gen Z làm việc từ xa',
      coreValues: ['Tiện ích tối ưu', 'Thẩm mỹ Scandinavian', 'Giá cả hợp lý'],
      sampleBudgetMonthly: '₫80,000,000',
      preferredPlatforms: ['TikTok', 'YouTube', 'Facebook Reels']
    }
  }
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'p-1',
    companyId: 'travel-gear',
    name: 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    productName: 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    category: 'Balo & Túi',
    price: 1250000,
    listPrice: 1250000,
    commissionRate: 8,
    tiktokOrganicCommissionRate: 8,
    tiktokAdsCommissionRate: 2,
    shopeeCommissionRate: 5,
    includeCommissionInOutreach: true,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1546938576-6e6a64f317cc?w=800&auto=format&fit=crop&q=80'
    ],
    tiktokShopUrl: 'https://shop.tiktok.com/view/product/17294829103849',
    shopeeUrl: 'https://shopee.vn/product/18294012/982147102',
    websiteUrl: 'https://travelgear.vn/products/stargo-gardis-35l',
    bookingNote: 'USP chính: Chống thấm IPX5 + Ngăn mở 180 độ. Khi nhắn tin cho KOC phượt/trekking, hãy nhấn mạnh tính năng đựng laptop an toàn và đệm lưng trợ lực không mỏi vai.',
    activeCampaigns: ['Travel Creator September', 'Summer Travel 2026'],
    campaignName: 'Travel Creator September',
    bookingTarget: 50,
    bookingAccepted: 42,
    bookingStatus: 'Đang booking',
    aiKnowledgeStatus: 'indexed',
    description: 'Balo chuyên dụng dung tích 35L có ngăn laptop chống sốc riêng, đệm lưng công thái học thoáng khí, chống nước chuẩn IPX5.',
    usp: 'Chống thấm nước vượt trội, ngăn mở 180 độ dạng vali, đệm lưng chống mỏi đường dài',
    targetCustomer: 'Traveler thích đi phượt 3-5 ngày, dân trekking, nomad digital',
    samplePolicy: 'Gửi miễn phí 01 sản phẩm cho creator có trên 50K followers và engagement > 3.5%',
    keyFeatures: ['Khóa kéo YKK chống rạch', 'Cổng sạc Type-C âm tường', 'Ngăn chống ẩm riêng cho giày']
  },
  {
    id: 'p-2',
    companyId: 'travel-gear',
    name: 'Vali Khung Nhôm Chống Va Đập 24 Inch',
    productName: 'Vali Khung Nhôm Chống Va Đập 24 Inch',
    category: 'Vali cao cấp',
    price: 2450000,
    listPrice: 2450000,
    commissionRate: 10,
    tiktokOrganicCommissionRate: 10,
    tiktokAdsCommissionRate: undefined,
    shopeeCommissionRate: 8,
    includeCommissionInOutreach: true,
    image: 'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=500&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=800&auto=format&fit=crop&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1581553680321-4fffae59fccd?w=800&auto=format&fit=crop&q=80'
    ],
    tiktokShopUrl: 'https://shop.tiktok.com/view/product/17294829108888',
    shopeeUrl: 'https://shopee.vn/product/18294012/847291039',
    websiteUrl: 'https://travelgear.vn/products/vali-khung-nhom-24in',
    bookingNote: 'Target creator: KOC review lifestyle/du lịch sang trọng hoặc gia đình. Hook: Thử thách dẫm lên vali hoặc ném từ trên cao không vỡ.',
    activeCampaigns: ['Travel Creator September', 'Back To School Adventure'],
    campaignName: 'Back To School Adventure',
    bookingTarget: 30,
    bookingAccepted: 30,
    bookingStatus: 'Đã đủ booking',
    aiKnowledgeStatus: 'indexed',
    description: 'Chất liệu nhựa PC nguyên sinh dẻo dai kết hợp khung viền hợp kim nhôm máy bay, khóa TSA kép quốc tế.',
    usp: 'Bánh xe bọc cao su giảm ồn 360 độ, bảo hành vỡ nứt 5 năm đổi mới',
    targetCustomer: 'Gia đình du lịch, người đi công tác thường xuyên, du học sinh',
    samplePolicy: 'Hỗ trợ mượn quay hoặc tặng kèm cam kết đạt tối thiểu 30K views',
    keyFeatures: ['Khung nhôm anodized', 'Tay kéo 3 nấc', 'Lót vải kháng khuẩn khử mùi']
  },
  {
    id: 'p-3',
    companyId: 'travel-gear',
    name: 'Túi Phụ Kiện Du Lịch Đa Năng ModPack',
    productName: 'Túi Phụ Kiện Du Lịch Đa Năng ModPack',
    category: 'Phụ kiện',
    price: 390000,
    listPrice: 390000,
    commissionRate: 15,
    tiktokOrganicCommissionRate: 15,
    tiktokAdsCommissionRate: 5,
    shopeeCommissionRate: 12,
    otherPlatformCompensation: 'Thỏa thuận theo deal booking độc quyền hoặc quà tặng PR package',
    includeCommissionInOutreach: true,
    image: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=500&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&auto=format&fit=crop&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&auto=format&fit=crop&q=80'
    ],
    tiktokShopUrl: 'https://shop.tiktok.com/view/product/17294829107777',
    shopeeUrl: 'https://shopee.vn/product/18294012/736192841',
    websiteUrl: 'https://travelgear.vn/products/modpack-organizer',
    bookingNote: 'Sản phẩm dễ bán, hoa hồng cao 20%. Rất hợp với tech reviewer và KOC đóng gói đồ vali.',
    activeCampaigns: ['Travel Creator September'],
    campaignName: 'Travel Creator September',
    bookingTarget: 50,
    bookingAccepted: 25,
    bookingStatus: 'Đang booking',
    aiKnowledgeStatus: 'indexed',
    description: 'Túi mini phân loại dây cáp sạc, sạc dự phòng, mỹ phẩm travel size siêu gọn gàng.',
    usp: 'Kích thước chuẩn lọt vali, móc treo 360 độ linh hoạt trong phòng tắm khách sạn',
    targetCustomer: 'Bất kỳ ai hay mang theo nhiều đồ điện tử khi di chuyển',
    samplePolicy: 'Tặng kèm không điều kiện trong combo sample',
    keyFeatures: ['Kháng nước bề mặt', 'Chun giữ co giãn cao cấp', 'Thiết kế unisex']
  },
  {
    id: 'p-4',
    companyId: 'beauty-house',
    name: 'Serum Phục Hồi Cấp Ẩm B5 + Ceramide',
    productName: 'Serum Phục Hồi Cấp Ẩm B5 + Ceramide',
    category: 'Chăm sóc da',
    price: 420000,
    listPrice: 420000,
    commissionRate: 18,
    tiktokOrganicCommissionRate: 18,
    tiktokAdsCommissionRate: 4,
    shopeeCommissionRate: 15,
    includeCommissionInOutreach: true,
    image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=500&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800&auto=format&fit=crop&q=80'
    ],
    tiktokShopUrl: 'https://shop.tiktok.com/view/product/17294829104444',
    shopeeUrl: 'https://shopee.vn/product/18294012/555192841',
    websiteUrl: 'https://beautyhouse.vn/products/b5-ceramide-serum',
    bookingNote: 'Sản phẩm chủ lực ngành làm đẹp. Hướng dẫn KOC quay cận cảnh chất serum lỏng nhẹ thấm nhanh.',
    activeCampaigns: ['Beauty Creator Launch'],
    campaignName: 'Beauty Creator Launch',
    bookingTarget: 40,
    bookingAccepted: 40,
    bookingStatus: 'Đã đủ booking',
    aiKnowledgeStatus: 'indexed',
    description: 'Serum tinh khiết dịu da, phục hồi hàng rào bảo vệ da sau treatment hoặc tổn thương do nắng.',
    usp: '5% Panthenol nguyên chất + 3 loại Ceramide thiết yếu, thấm ngay sau 10 giây không nhờn dính',
    targetCustomer: 'Da dầu mụn, da sau peel, da nhạy cảm dễ kích ứng',
    samplePolicy: 'Gửi trọn bộ fullsize + mini size tặng kèm minigame cho followers',
    keyFeatures: ['Không cồn', 'Không hương liệu nhân tạo', 'pH sinh lý 5.5']
  },
  {
    id: 'p-5',
    companyId: 'home-living',
    name: 'Đèn Ngủ Tinh Dầu Siêu Âm AromaWood',
    productName: 'Đèn Ngủ Tinh Dầu Siêu Âm AromaWood',
    category: 'Decor & Gia dụng',
    price: 580000,
    listPrice: 580000,
    commissionRate: 14,
    tiktokOrganicCommissionRate: 14,
    tiktokAdsCommissionRate: 5,
    shopeeCommissionRate: 10,
    includeCommissionInOutreach: false,
    image: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&auto=format&fit=crop&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&auto=format&fit=crop&q=80'
    ],
    tiktokShopUrl: 'https://shop.tiktok.com/view/product/17294829103333',
    shopeeUrl: 'https://shopee.vn/product/18294012/333192841',
    websiteUrl: 'https://homeliving.vn/products/aromawood-diffuser',
    bookingNote: 'Phù hợp KOC nội thất, vlog chill, ASMR về phòng ban đêm.',
    activeCampaigns: ['Home Living Cozy Room'],
    campaignName: 'Home Living Cozy Room',
    bookingTarget: 50,
    bookingAccepted: 35,
    bookingStatus: 'Đang booking',
    aiKnowledgeStatus: 'indexed',
    description: 'Máy khuếch tán tinh dầu vỏ vân gỗ sồi kết hợp ánh sáng hoàng hôn ấm áp giúp ngủ sâu giấc.',
    usp: 'Độ ồn < 25dB siêu êm, tự ngắt khi cạn nước, ánh sáng dịu mắt',
    targetCustomer: 'Dân văn phòng stress, người khó ngủ, người thích decor phòng ngủ',
    samplePolicy: 'Gửi máy kèm 2 lọ tinh dầu nguyên chất (Oải hương & Tràm trà)',
    keyFeatures: ['Hẹn giờ 3 chế độ', 'Bình chứa 300ml', 'Bảo hành 12 tháng']
  }
];

export const INITIAL_CAMPAIGNS: Campaign[] = [
  {
    id: 'camp-1',
    companyId: 'travel-gear',
    name: 'Travel Creator September - STARGO GARDIS',
    productCategory: 'Travel & Outdoor',
    status: 'active',
    startDate: '01/09/2026',
    endDate: '31/10/2026',
    targetCreators: 50,
    acceptedCount: 42,
    qualifiedCount: 185,
    contactedCount: 120,
    repliedCount: 68,
    replyRate: 35,
    acceptedRate: 84,
    shippingUpdatedCount: 31,
    sampleSentCount: 31,
    postedCount: 18,
    completedCount: 14,
    bookingStatus: 'Đang booking',
    hasSalesData: false, // Chưa có dữ liệu bán hàng
    bookingPerformance: {
      contactRate: 64.9, // 120 / 185
      replyRate: 56.7,   // 68 / 120
      acceptedRate: 61.8, // 42 / 68
      postCompletionRate: 42.9 // 18 / 42
    },
    description: 'Chiến dịch booking KOC du lịch tập trung trải nghiệm thực tế với STARGO GARDIS - Balo Du Lịch Pro Ultra 35L. Mục tiêu 50 KOCs đồng ý.',
    productsAssigned: ['p-1', 'p-2', 'p-3']
  },
  {
    id: 'camp-2',
    companyId: 'travel-gear',
    name: 'Back To School Adventure',
    productCategory: 'Student & Youth Gear',
    status: 'planning',
    startDate: '15/07/2026',
    endDate: '15/09/2026',
    targetCreators: 30,
    acceptedCount: 30,
    qualifiedCount: 95,
    contactedCount: 75,
    repliedCount: 42,
    replyRate: 34,
    acceptedRate: 100,
    shippingUpdatedCount: 26,
    sampleSentCount: 26,
    postedCount: 18,
    completedCount: 12,
    bookingStatus: 'Đã đủ booking',
    hasSalesData: false, // Chưa có dữ liệu bán hàng
    bookingPerformance: {
      contactRate: 78.9,
      replyRate: 56.0,
      acceptedRate: 71.4,
      postCompletionRate: 60.0
    },
    description: 'Đánh vào nhóm sinh viên năm nhất và các bạn trẻ chuẩn bị nhập học với balo thời trang bền bỉ.',
    productsAssigned: ['p-1', 'p-3']
  },
  {
    id: 'camp-3',
    companyId: 'beauty-house',
    name: 'Beauty Creator Launch',
    productCategory: 'Skincare & Daily Beauty',
    status: 'active',
    startDate: '10/04/2026',
    endDate: '30/06/2026',
    targetCreators: 40,
    acceptedCount: 40,
    qualifiedCount: 210,
    contactedCount: 160,
    repliedCount: 95,
    replyRate: 41,
    acceptedRate: 100,
    shippingUpdatedCount: 36,
    sampleSentCount: 36,
    postedCount: 28,
    completedCount: 22,
    bookingStatus: 'Đã đủ booking',
    hasSalesData: false, // Chưa có dữ liệu bán hàng
    bookingPerformance: {
      contactRate: 76.2,
      replyRate: 59.4,
      acceptedRate: 42.1,
      postCompletionRate: 70.0
    },
    description: 'Booking KOC da liễu và review mỹ phẩm chân thật với dòng Serum B5 + Ceramide phục hồi.',
    productsAssigned: ['p-4']
  },
  {
    id: 'camp-4',
    companyId: 'home-living',
    name: 'Home Living Cozy Room',
    productCategory: 'Home Decor & Relax',
    status: 'active',
    startDate: '01/04/2026',
    endDate: '30/06/2026',
    targetCreators: 50,
    acceptedCount: 35,
    qualifiedCount: 145,
    contactedCount: 90,
    repliedCount: 52,
    replyRate: 32,
    acceptedRate: 70,
    shippingUpdatedCount: 30,
    sampleSentCount: 30,
    postedCount: 20,
    completedCount: 16,
    bookingStatus: 'Đang booking',
    hasSalesData: false, // Chưa có dữ liệu bán hàng
    bookingPerformance: {
      contactRate: 62.1,
      replyRate: 57.8,
      acceptedRate: 67.3,
      postCompletionRate: 57.1
    },
    description: 'Chiến dịch biến đổi góc phòng ngủ chill cho dân làm việc tại nhà, kết hợp decor tinh dầu.',
    productsAssigned: ['p-5']
  }
];

export const INITIAL_CREATORS: Creator[] = [
  {
    id: 'c-1',
    username: 'linh.chaau',
    fullName: 'Linh Châu',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
    bio: 'Sống nhẹ hơn mỗi chuyến đi 🌿 Chia sẻ hành trình khám phá, tips chuẩn bị đồ & cắm trại chill.',
    niche: 'Travel',
    location: 'Hà Nội / Đà Lạt',
    tags: ['Travel', 'Lifestyle', 'Outdoor', 'Vlog', 'Solo Trip'],
    platforms: ['TikTok', 'Instagram', 'YouTube'],
    metrics: {
      followers: 285000,
      followersDisplay: '285K',
      gmv30D: 320000000,
      gmv30DDisplay: '₫320M',
      engagementRate: 4.8,
      avgViews: 145000,
      avgViewsDisplay: '145K',
      postsCount: 18
    },
    contact: {
      zalo: '0988 234 112',
      phone: '0988 234 112',
      email: 'linhchau.work@gmail.com',
      instagram: '@linh.chaau',
      tiktok: '@linh.chaau',
      hasFullContact: true
    },
    status: 'replied',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    priority: 'High',
    lastContactDate: '19/09/2026',
    plannedPostDate: '25/09/2026',
    contentTracking: {
      expectedAirDate: '25/09/2026',
      contentStatus: 'Chờ Air',
      status: 'waiting_air'
    },
    aiAnalysis: {
      productFitScore: 92,
      brandFitScore: 88,
      overallScore: 92,
      riskLevel: 'Thấp',
      summary: 'Creator có nội dung phù hợp cao với nhóm sản phẩm du lịch, phong cách nội dung tự nhiên và có khả năng tiếp cận tốt nhóm khách hàng quan tâm đến trải nghiệm thực tế.',
      strengths: [
        'Nội dung chân thật, gần gũi, không mang cảm giác quảng cáo lộ liễu',
        'Tệp khán giả trẻ 22–32 tuổi có khả năng chi trả cho đồ du lịch cao',
        'Tỷ lệ tương tác bình luận thảo luận về địa điểm và đồ dùng rất cao (4.8%)'
      ],
      cautions: [
        'Lịch trình di chuyển liên tục, phản hồi tin nhắn vào buổi tối',
        'Nên gửi đề xuất booking trước ít nhất 10 ngày để kịp xếp lịch'
      ],
      suggestedAngles: 'Trải nghiệm thực tế khi đi trekking 3 ngày chỉ với 1 balo 35L, review chân thật cách xếp đồ thông minh, storytelling chuyến đi.',
      collaborationProposal: '1 video TikTok dài > 60s + 3 ảnh Instagram kèm story đính kèm bio link',
      bestOutreachTime: 'Thứ 3 – Thứ 5 lúc 10:00 – 12:00'
    },
    recentVideos: [
      {
        id: 'v-1',
        title: '3 ngày ở Tà Xùa chỉ mang đúng 1 balo: Bí kíp xếp đồ không ngờ!',
        thumbnail: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=400&auto=format&fit=crop&q=80',
        views: '420.5K',
        likes: '34.2K',
        date: '3 ngày trước',
        category: 'Packing Tips',
        link: '#',
        duration: '01:15'
      },
      {
        id: 'v-2',
        title: 'Chuyến cắm trại tự túc một mình giữa rừng thông Đà Lạt',
        thumbnail: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=400&auto=format&fit=crop&q=80',
        views: '280.9K',
        likes: '22.8K',
        date: '1 tuần trước',
        category: 'Solo Camping',
        link: '#',
        duration: '02:04'
      },
      {
        id: 'v-3',
        title: 'Top 5 món đồ du lịch bắt buộc phải có cho mùa hè này',
        thumbnail: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=400&auto=format&fit=crop&q=80',
        views: '315.0K',
        likes: '29.1K',
        date: '2 tuần trước',
        category: 'Gear Review',
        link: '#',
        duration: '00:58'
      },
      {
        id: 'v-4',
        title: 'Bí mật chọn balo chống thấm đi mưa rào không sợ ướt laptop',
        thumbnail: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=400&auto=format&fit=crop&q=80',
        views: '198.4K',
        likes: '16.5K',
        date: '3 tuần trước',
        category: 'Product Review',
        link: '#',
        duration: '01:30'
      }
    ],
    notes: 'Creator rất hào hứng với sản phẩm chống nước. Đang chờ xác nhận size balo màu Xám Khói để gửi sample.'
  },
  {
    id: 'c-2',
    username: 'viet.hoanggg',
    fullName: 'Việt Hoàng',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
    bio: 'Chinh phục các cung đường trekking & camping Việt Nam 🏔️',
    niche: 'Outdoor',
    location: 'TP. Hồ Chí Minh',
    tags: ['Outdoor', 'Trekking', 'Camping', 'Survival'],
    platforms: ['TikTok', 'YouTube'],
    metrics: {
      followers: 124000,
      followersDisplay: '124K',
      gmv30D: 210000000,
      gmv30DDisplay: '₫210M',
      engagementRate: 3.9,
      avgViews: 86000,
      avgViewsDisplay: '86K',
      postsCount: 12
    },
    contact: {
      zalo: '0912 345 678',
      phone: '0912 345 678',
      email: 'hoang.trekking@gmail.com',
      tiktok: '@viet.hoanggg',
      hasFullContact: true
    },
    status: 'shipping_updated',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    priority: 'High',
    lastContactDate: '18/05/2026',
    sampleTrackingCode: '849201384729',
    shippingInfo: {
      carrier: 'J&T Express',
      trackingCode: '849201384729',
      shippingStatus: 'Đang vận chuyển',
      updatedDate: '21/09/2026',
      notes: 'Mã vận đơn do bộ phận fulfillment cung cấp'
    },
    contentTracking: {
      expectedAirDate: '28/09/2026',
      demoVideoUrl: 'https://tiktok.com/@viet.hoanggg/video/demo-review',
      leaderApproved: true,
      contentStatus: 'Chờ duyệt'
    },
    optionalPerformance: {
      adsCode: 'ADS-VN-TRV-8942',
      leaderNote: 'KOC làm video chân thực, chất lượng âm thanh tốt, tương tác cao.'
    },
    aiAnalysis: {
      productFitScore: 88,
      brandFitScore: 85,
      overallScore: 88,
      riskLevel: 'Thấp',
      summary: 'KOC có chuyên môn cao về đồ dã ngoại kỹ thuật, các đánh giá rất chi tiết và được cộng đồng phượt thủ tin tưởng.',
      strengths: [
        'Kỹ năng test độ bền thực tế ngoài hiện trường',
        'Uy tín cao về dụng cụ chuyên nghiệp',
        'Tỷ lệ click link mua hàng cao (CTR 6.2%)'
      ],
      cautions: [
        'Đòi hỏi sản phẩm chất lượng cao, từ chối review nếu đồ bị lỗi',
        'Thời gian ra video phụ thuộc vào chuyến đi thực tế'
      ],
      suggestedAngles: 'Test độ chịu lực và chống thấm nước dưới trời mưa to tại Bidoup, so sánh với các dòng balo nhập khẩu đắt tiền.',
      collaborationProposal: '1 video review trải nghiệm thực tế trên cung trek 2 ngày 1 đêm',
      bestOutreachTime: 'Thứ 4 lúc 14:00 – 16:00'
    },
    recentVideos: [
      {
        id: 'v-21',
        title: 'Thử thách dầm mưa rừng 4 tiếng với balo chống nước: Có khô thật không?',
        thumbnail: 'https://images.unsplash.com/photo-1517824806704-9040b037703b?w=400&auto=format&fit=crop&q=80',
        views: '210K',
        likes: '18.4K',
        date: '5 ngày trước',
        category: 'Trek Test',
        link: '#',
        duration: '02:30'
      }
    ]
  },
  {
    id: 'c-3',
    username: 'hienn.daily',
    fullName: 'Hiền Daily',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80',
    bio: 'Cuộc sống màu pastel của cô gái mê cafe & du lịch tự túc ✨',
    niche: 'Lifestyle',
    location: 'Đà Nẵng',
    tags: ['Lifestyle', 'Travel', 'Cafe', 'Fashion'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 512000,
      followersDisplay: '512K',
      gmv30D: 480000000,
      gmv30DDisplay: '₫480M',
      engagementRate: 5.1,
      avgViews: 320000,
      avgViewsDisplay: '320K',
      postsCount: 22
    },
    contact: {
      email: 'hien.booking@me.com',
      instagram: '@hienn.daily',
      tiktok: '@hienn.daily',
      hasFullContact: false
    },
    status: 'posted',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    priority: 'High',
    lastContactDate: '15/09/2026',
    plannedPostDate: '10/09/2026',
    actualPostDate: '12/09/2026',
    publishedContentUrl: 'https://tiktok.com/@hienn.daily/video/72819230',
    collaborationLink: 'https://tiktok.com/@hienn.daily/video/72819230',
    postPlatform: 'TikTok',
    codeAds: 'SPARK-HD-2026',
    contentTracking: {
      scheduledAirDate: '10/09/2026',
      actualAirDate: '12/09/2026',
      publishedVideoUrl: 'https://tiktok.com/@hienn.daily/video/72819230',
      liveVideoUrl: 'https://tiktok.com/@hienn.daily/video/72819230',
      adsCode: 'SPARK-HD-2026',
      contentStatus: 'Đã air',
      status: 'live'
    },
    aiAnalysis: {
      productFitScore: 85,
      brandFitScore: 90,
      overallScore: 85,
      riskLevel: 'Thấp',
      summary: 'Hình ảnh thẩm mỹ cao, màu sắc sang xịn, phù hợp mạnh với dòng vali và túi phụ kiện du lịch thời trang.',
      strengths: [
        'Visual video cực kỳ thu hút, chuyển cảnh mượt mà',
        'Tập trung vào tệp khán giả nữ thích chụp ảnh sống ảo và sắm đồ đẹp'
      ],
      cautions: ['Giá booking cao hơn mặt bằng chung', 'Không phù hợp với nội dung trekking khắc nghiệt'],
      suggestedAngles: 'Cách phối đồ sân bay cùng vali thời thượng, OOTD du lịch biển.',
      collaborationProposal: '1 TikTok Video ngắn + 1 bộ ảnh Instagram Carousel',
      bestOutreachTime: 'Thứ 2 – Thứ 6 lúc 09:00 – 11:00'
    },
    recentVideos: [
      {
        id: 'v-31',
        title: 'Check-in sân bay cùng set vali mới tậu: Xịn xò bất ngờ!',
        thumbnail: 'https://images.unsplash.com/photo-1527631746610-bca00a040d60?w=400&auto=format&fit=crop&q=80',
        views: '540K',
        likes: '45.1K',
        date: '2 ngày trước',
        category: 'Airport OOTD',
        link: '#',
        duration: '00:45'
      }
    ]
  },
  {
    id: 'c-4',
    username: 'mnam.travels',
    fullName: 'Nam Trần',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
    bio: 'Chàng trai văn phòng trốn việc đi phượt cuối tuần 🎒',
    niche: 'Travel',
    location: 'Hà Nội',
    tags: ['Travel', 'Short Trip', 'Weekend', 'Budget Travel'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 98000,
      followersDisplay: '98K',
      gmv30D: 120000000,
      gmv30DDisplay: '₫120M',
      engagementRate: 3.4,
      avgViews: 52000,
      avgViewsDisplay: '52K',
      postsCount: 14
    },
    contact: {
      zalo: '0977 123 456',
      email: 'namtran.travel@gmail.com',
      tiktok: '@mnam.travels',
      hasFullContact: true
    },
    status: 'late_air',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    priority: 'Medium',
    lastContactDate: '16/09/2026',
    plannedPostDate: '20/09/2026',
    contentTracking: {
      expectedAirDate: '20/09/2026',
      contentStatus: 'Trễ lịch Air',
      status: 'late_air'
    },
    aiAnalysis: {
      productFitScore: 78,
      brandFitScore: 82,
      overallScore: 78,
      riskLevel: 'Thấp',
      summary: 'KOC phân khúc micro lý tưởng cho các sản phẩm balo tầm trung và phụ kiện du lịch tiết kiệm chi phí.',
      strengths: ['Chi phí hợp tác phải chăng', 'Phong cách gần gũi với dân văn phòng'],
      cautions: ['Quy mô tương tác trung bình, cần đẩy mạnh CTA'],
      suggestedAngles: 'Gợi ý lịch trình du lịch 2 ngày 1 đêm gọn nhẹ chi phí dưới 1 triệu với balo đa năng.',
      collaborationProposal: '1 video TikTok gắn link affiliate',
      bestOutreachTime: 'Thứ 4 lúc 11:30'
    },
    recentVideos: []
  },
  {
    id: 'c-5',
    username: 'mey.beauty',
    fullName: 'Mỹ Trần',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
    bio: 'Skincare chân thật • Không quảng cáo tâng bốc • Chuyên da dầu mụn 🧴',
    niche: 'Beauty',
    location: 'TP. Hồ Chí Minh',
    tags: ['Beauty', 'Skincare', 'Da dầu mụn', 'Review'],
    platforms: ['TikTok', 'Instagram', 'YouTube'],
    metrics: {
      followers: 360000,
      followersDisplay: '360K',
      gmv30D: 390000000,
      gmv30DDisplay: '₫390M',
      engagementRate: 4.2,
      avgViews: 210000,
      avgViewsDisplay: '210K',
      postsCount: 16
    },
    contact: {
      zalo: '0903 999 888',
      email: 'meybeauty.mgmt@gmail.com',
      instagram: '@mey.beauty',
      tiktok: '@mey.beauty',
      hasFullContact: true
    },
    status: 'new',
    companyId: 'beauty-house',
    campaignId: 'camp-3',
    campaignName: 'Beauty Creator Launch',
    priority: 'High',
    aiAnalysis: {
      productFitScore: 94,
      brandFitScore: 91,
      overallScore: 94,
      riskLevel: 'Thấp',
      summary: 'KOC hàng đầu trong nhóm phục hồi da dầu mụn, thành phần mỹ phẩm phân tích rất kỹ và có khả năng thuyết phục khách hàng cao.',
      strengths: [
        'Khán giả tin tưởng tuyệt đối',
        'Khả năng chốt đơn mỹ phẩm phục hồi cực mạnh'
      ],
      cautions: ['Yêu cầu xem đầy đủ giấy tờ kiểm nghiệm da liễu trước khi nhận hàng mẫu'],
      suggestedAngles: 'Thử nghiệm phục hồi da mụn đỏ sau 7 ngày dùng Serum B5 + Ceramide.',
      collaborationProposal: '1 video TikTok review trước & sau 7 ngày sử dụng thực tế',
      bestOutreachTime: 'Thứ 3 – Thứ 5 lúc 14:00 – 17:00'
    },
    recentVideos: []
  },
  {
    id: 'c-6',
    username: 'khoa.homedecor',
    fullName: 'Đăng Khoa Decor',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=200&auto=format&fit=crop&q=80',
    bio: 'Biến góc phòng trọ thành studio chill ấm cúng 🛋️ Mê decor tối giản.',
    niche: 'Home & Living',
    location: 'Hà Nội',
    tags: ['Home', 'Decor', 'Cozy Room', 'Minimalism'],
    platforms: ['TikTok', 'YouTube'],
    metrics: {
      followers: 215000,
      followersDisplay: '215K',
      gmv30D: 275000000,
      gmv30DDisplay: '₫275M',
      engagementRate: 4.6,
      avgViews: 130000,
      avgViewsDisplay: '130K',
      postsCount: 15
    },
    contact: {
      zalo: '0933 555 123',
      email: 'dangkhoa.decor@gmail.com',
      tiktok: '@khoa.homedecor',
      hasFullContact: true
    },
    status: 'qualified',
    companyId: 'home-living',
    campaignId: 'camp-4',
    campaignName: 'Home Living Cozy Room',
    priority: 'High',
    aiAnalysis: {
      productFitScore: 89,
      brandFitScore: 93,
      overallScore: 89,
      riskLevel: 'Thấp',
      summary: 'Nội dung quay góc phòng ban đêm rất chill, ánh sáng hoàng hôn và máy khuếch tán tinh dầu là góc decor chủ lực.',
      strengths: ['Ánh sáng và âm thanh ASMR thư giãn', 'Tỷ lệ lưu video cao'],
      cautions: ['Ít xuất hiện mặt, tập trung sản phẩm trong không gian'],
      suggestedAngles: 'Cải tạo bàn làm việc buổi tối kết hợp đèn tinh dầu tạo cảm hứng sáng tạo.',
      collaborationProposal: '1 video ASMR decor phòng ngủ + unbox sản phẩm',
      bestOutreachTime: 'Thứ 2 hoặc Thứ 5 lúc 20:00'
    },
    recentVideos: []
  },
  {
    id: 'c-7',
    username: 'thao.outdoor',
    fullName: 'Phương Thảo',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80',
    bio: 'Nữ phượt thủ thích trekking và chèo SUP 🏕️',
    niche: 'Outdoor',
    location: 'Quảng Ninh',
    tags: ['Outdoor', 'Trekking', 'SUP', 'Nature'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 165000,
      followersDisplay: '165K',
      gmv30D: 195000000,
      gmv30DDisplay: '₫195M',
      engagementRate: 3.7,
      avgViews: 90000,
      avgViewsDisplay: '90K',
      postsCount: 10
    },
    contact: {
      zalo: '0966 888 123',
      tiktok: '@thao.outdoor',
      hasFullContact: true
    },
    status: 'ready_to_contact',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    priority: 'Medium',
    aiAnalysis: {
      productFitScore: 84,
      brandFitScore: 86,
      overallScore: 84,
      riskLevel: 'Thấp',
      summary: 'Nội dung năng động, hình ảnh chèo SUP và cắm trại trên bãi biển rất hợp với túi chống nước và balo dã ngoại.',
      strengths: ['Năng lượng tích cực', 'Cảnh quay tự nhiên đẹp mắt'],
      cautions: ['Tần suất ra video không cố định'],
      suggestedAngles: 'Trải nghiệm mang túi phụ kiện và balo chống nước khi đi chèo thuyền.',
      collaborationProposal: '1 video trải nghiệm thực tế ngoài đảo',
      bestOutreachTime: 'Thứ 4 lúc 10:00'
    },
    recentVideos: [
      {
        id: 'v-7-1',
        title: 'Chèo SUP đón bình minh tại vịnh Lan Hạ với túi chống nước',
        thumbnail: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&auto=format&fit=crop&q=80',
        views: '115.4K',
        likes: '9.8K',
        engagement: '4.2%',
        platform: 'TikTok',
        date: '4 ngày trước',
        category: 'Water Sports',
        link: '#',
        duration: '00:58'
      },
      {
        id: 'v-7-2',
        title: 'Setup đồ cắm trại ven hồ: Những món đồ không thể thiếu',
        thumbnail: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=400&auto=format&fit=crop&q=80',
        views: '92.1K',
        likes: '7.5K',
        engagement: '3.8%',
        platform: 'Instagram',
        date: '10 ngày trước',
        category: 'Camping',
        link: '#',
        duration: '01:12'
      }
    ]
  },
  {
    id: 'c-8',
    username: 'tuan.packsmart',
    fullName: 'Tuấn Anh Packing',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
    bio: 'Master xếp đồ du lịch & review vali công nghệ ✈️',
    niche: 'Travel',
    location: 'TP. Hồ Chí Minh',
    tags: ['Travel', 'Packing', 'Luggage', 'Gadgets'],
    platforms: ['TikTok', 'YouTube'],
    metrics: {
      followers: 240000,
      followersDisplay: '240K',
      gmv30D: 310000000,
      gmv30DDisplay: '₫310M',
      engagementRate: 4.1,
      avgViews: 160000,
      avgViewsDisplay: '160K',
      postsCount: 14
    },
    contact: {
      zalo: '0977 444 888',
      phone: '0977 444 888',
      email: 'tuan.packsmart@gmail.com',
      tiktok: '@tuan.packsmart',
      instagram: '@tuan.packing',
      hasFullContact: true
    },
    status: 'interested',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    priority: 'High',
    lastContactDate: '19/05/2026',
    aiAnalysis: {
      productFitScore: 95,
      brandFitScore: 92,
      overallScore: 95,
      riskLevel: 'Thấp',
      summary: 'Độ khớp sản phẩm tuyệt đối cho các dòng vali và balo du lịch nhờ chuyên môn sắp xếp hành lý thông minh.',
      strengths: ['Tỷ lệ chuyển đổi đơn vali cực cao', 'Video có tính ứng dụng tức thì'],
      cautions: ['Cần cung cấp trước thông số kỹ thuật chi tiết của sản phẩm'],
      suggestedAngles: 'Thử thách nhét 20 món đồ du lịch vào vali 24 inch khung nhôm mà không phồng rách.',
      collaborationProposal: '1 video dài TikTok + video Shorts hướng dẫn packing',
      bestOutreachTime: 'Thứ 3 lúc 14:00'
    },
    recentVideos: [
      {
        id: 'v-8-1',
        title: 'Cách xếp 20 bộ đồ vào vali 24 inch không lo quá cân',
        thumbnail: 'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=400&auto=format&fit=crop&q=80',
        views: '245.8K',
        likes: '19.4K',
        engagement: '4.5%',
        platform: 'TikTok',
        date: '2 ngày trước',
        category: 'Packing Tips',
        link: '#',
        duration: '01:30'
      },
      {
        id: 'v-8-2',
        title: 'Review test độ chịu lực vali khung nhôm máy bay: Có đáng mua?',
        thumbnail: 'https://images.unsplash.com/photo-1581553680321-4fffae59fccd?w=400&auto=format&fit=crop&q=80',
        views: '188.0K',
        likes: '14.2K',
        engagement: '4.1%',
        platform: 'YouTube',
        date: '1 tuần trước',
        category: 'Luggage Test',
        link: '#',
        duration: '03:10'
      }
    ]
  },
  {
    id: 'c-9',
    username: 'chau.decorhome',
    fullName: 'Châu Bùi Decor',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80',
    bio: 'Biến căn phòng nhỏ thành không gian chữa lành ấm cúng 🕯️',
    niche: 'Home & Living',
    location: 'Hà Nội',
    tags: ['Home Decor', 'Minimalist', 'Cozy Room', 'Aroma'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 195000,
      followersDisplay: '195K',
      gmv30D: 240000000,
      gmv30DDisplay: '₫240M',
      engagementRate: 5.2,
      avgViews: 125000,
      avgViewsDisplay: '125K',
      postsCount: 16
    },
    contact: {
      zalo: '0912 345 678',
      phone: '0912 345 678',
      email: 'chaubui.decor@gmail.com',
      tiktok: '@chau.decorhome',
      instagram: '@chau.homeliving',
      hasFullContact: true
    },
    status: 'shipping_updated',
    companyId: 'home-living',
    campaignId: 'camp-4',
    campaignName: 'Home Living Cozy Room',
    priority: 'High',
    lastContactDate: '18/05/2026',
    sampleTrackingCode: '1767368624',
    shippingInfo: {
      carrier: 'GHTK',
      trackingCode: '1767368624',
      shippingStatus: 'Đã giao hàng',
      updatedDate: '21/09/2026',
      receivedDate: '22/09/2026',
      notes: 'Đã giao thành công cho KOC'
    },
    contentTracking: {
      expectedAirDate: '26/09/2026',
      demoVideoUrl: 'https://tiktok.com/@chau.decorhome/video/demo-diffuser',
      leaderApproved: true,
      actualAirDate: '26/09/2026',
      publishedVideoUrl: 'https://tiktok.com/@chau.decorhome/video/cozy-bedroom-night',
      adsCode: 'ADS-VN-HL-5521',
      contentStatus: 'Đã air'
    },
    optionalPerformance: {
      adsCode: 'ADS-VN-HL-5521',
      leaderNote: 'Chuyển đổi rất cao từ góc setup bàn làm việc buổi tối.'
    },
    aiAnalysis: {
      productFitScore: 94,
      brandFitScore: 96,
      overallScore: 94,
      riskLevel: 'Thấp',
      summary: 'Hình ảnh video thẩm mỹ cực cao theo phong cách Scandinavian, ánh sáng hoàng hôn và âm thanh ASMR rất khớp với máy khuếch tán tinh dầu.',
      strengths: ['Tỷ lệ tương tác cao (5.2%)', 'Thẩm mỹ quay dựng chuẩn decor'],
      cautions: ['Yêu cầu sản phẩm phải nguyên seal và hộp bao bì đẹp'],
      suggestedAngles: 'Góc làm việc ban đêm với ánh sáng đèn ngủ tinh dầu thư giãn sau ngày bận rộn.',
      collaborationProposal: 'Tặng trọn bộ máy AromaWood + tinh dầu & 1 video review TikTok',
      bestOutreachTime: 'Thứ 2 lúc 15:00'
    },
    recentVideos: [
      {
        id: 'v-9-1',
        title: 'Cải tạo góc bàn làm việc tối giản phong cách Bắc Âu',
        thumbnail: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=400&auto=format&fit=crop&q=80',
        views: '290.4K',
        likes: '28.1K',
        engagement: '5.4%',
        platform: 'TikTok',
        date: '3 ngày trước',
        category: 'Room Decor',
        link: '#',
        duration: '01:05'
      },
      {
        id: 'v-9-2',
        title: 'Thói quen buổi tối 30 phút giúp ngủ sâu không mộng mị',
        thumbnail: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=400&auto=format&fit=crop&q=80',
        views: '165.2K',
        likes: '14.7K',
        engagement: '4.8%',
        platform: 'Instagram',
        date: '8 ngày trước',
        category: 'Night Routine',
        link: '#',
        duration: '00:54'
      }
    ]
  },
  {
    id: 'c-10',
    username: 'dr.thuytrang.derm',
    fullName: 'Bác sĩ Thùy Trang',
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=200&auto=format&fit=crop&q=80',
    bio: 'Bác sĩ Da liễu chia sẻ kiến thức khoa học, phục hồi da treatment 🩺',
    niche: 'Beauty',
    location: 'TP. Hồ Chí Minh',
    tags: ['Dermatology', 'Skincare Science', 'B5 Serum', 'Acne Care'],
    platforms: ['TikTok', 'YouTube', 'Facebook'],
    metrics: {
      followers: 350000,
      followersDisplay: '350K',
      gmv30D: 480000000,
      gmv30DDisplay: '₫480M',
      engagementRate: 3.9,
      avgViews: 210000,
      avgViewsDisplay: '210K',
      postsCount: 12
    },
    contact: {
      zalo: '0903 999 111',
      phone: '0903 999 111',
      email: 'dr.thuytrang@clinic.vn',
      tiktok: '@dr.thuytrang.derm',
      instagram: '@dr.thuytrang',
      hasFullContact: true
    },
    status: 'contacted',
    companyId: 'beauty-house',
    campaignId: 'camp-3',
    campaignName: 'Beauty Creator Launch',
    priority: 'High',
    lastContactDate: '20/05/2026',
    aiAnalysis: {
      productFitScore: 97,
      brandFitScore: 95,
      overallScore: 97,
      riskLevel: 'Thấp',
      summary: 'KOL có uy tín chuyên môn y khoa cao. Rất phù hợp để bảo chứng cho công thức Serum B5 + Ceramide phục hồi da tổn thương.',
      strengths: ['Độ tin cậy chuyên môn cao', 'Khán giả có niềm tin lớn vào đơn thuốc review'],
      cautions: ['Yêu cầu chứng nhận kiểm nghiệm lâm sàng và COA thành phần'],
      suggestedAngles: 'Phân tích cơ chế phục hồi tế bào da của Ceramide và B5 sinh lý dưới góc nhìn bác sĩ.',
      collaborationProposal: 'Gửi trọn bộ tài liệu lâm sàng + sample & booking 1 video chuyên sâu',
      bestOutreachTime: 'Thứ 4 lúc 11:30'
    },
    recentVideos: [
      {
        id: 'v-10-1',
        title: 'Phục hồi da đỏ rát sau peel: Sai lầm 90% bạn gặp phải',
        thumbnail: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&auto=format&fit=crop&q=80',
        views: '410.0K',
        likes: '35.6K',
        engagement: '4.2%',
        platform: 'TikTok',
        date: '2 ngày trước',
        category: 'Medical Advice',
        link: '#',
        duration: '01:45'
      },
      {
        id: 'v-10-2',
        title: 'So sánh bảng thành phần 3 loại serum phục hồi hot nhất hiện nay',
        thumbnail: 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=400&auto=format&fit=crop&q=80',
        views: '320.5K',
        likes: '26.8K',
        engagement: '3.9%',
        platform: 'YouTube',
        date: '1 tuần trước',
        category: 'Ingredient Deep Dive',
        link: '#',
        duration: '04:12'
      }
    ]
  },
  {
    id: 'c-11',
    username: 'tuanphuotbui',
    fullName: 'Tuấn Phượt Bụi',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
    bio: 'Chinh phục 63 tỉnh thành bằng xe máy & cắm trại dã ngoại 🏔️',
    niche: 'Travel',
    location: 'Đà Nẵng',
    tags: ['Phượt', 'Motorbike', 'Extreme Outdoor', 'Balo'],
    platforms: ['TikTok', 'YouTube', 'Facebook'],
    metrics: {
      followers: 410000,
      followersDisplay: '410K',
      gmv30D: 520000000,
      gmv30DDisplay: '₫520M',
      engagementRate: 4.4,
      avgViews: 280000,
      avgViewsDisplay: '280K',
      postsCount: 20
    },
    contact: {
      zalo: '0935 123 999',
      phone: '0935 123 999',
      email: 'tuanphuotbui.work@gmail.com',
      tiktok: '@tuanphuotbui',
      instagram: '@tuan.phuotbui',
      hasFullContact: true
    },
    status: 'posted',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    priority: 'High',
    lastContactDate: '18/09/2026',
    plannedPostDate: '15/09/2026',
    actualPostDate: '18/09/2026',
    publishedContentUrl: 'https://tiktok.com/@tuanphuotbui/video/73881920',
    collaborationLink: 'https://tiktok.com/@tuanphuotbui/video/73881920',
    postPlatform: 'TikTok',
    codeAds: 'SPARK-TPB-8831',
    contentTracking: {
      scheduledAirDate: '15/09/2026',
      actualAirDate: '18/09/2026',
      publishedVideoUrl: 'https://tiktok.com/@tuanphuotbui/video/73881920',
      liveVideoUrl: 'https://tiktok.com/@tuanphuotbui/video/73881920',
      adsCode: 'SPARK-TPB-8831',
      contentStatus: 'Đã air',
      status: 'live'
    },
    aiAnalysis: {
      productFitScore: 96,
      brandFitScore: 90,
      overallScore: 96,
      riskLevel: 'Thấp',
      summary: 'KOC có khả năng tạo chuyển đổi đơn hàng cực mạnh nhờ các video kiểm tra độ bền thực chiến trong thời tiết mưa bão khắc nghiệt.',
      strengths: ['Lượng fan trung thành, tỉ lệ mua hàng cao', 'Video chân thực, không diễn xuất'],
      cautions: ['Cần hướng dẫn KOC ghim giỏ hàng đúng cách'],
      suggestedAngles: 'Test chống nước balo dưới cơn mưa rào Tây Bắc suốt 4 tiếng đi đường đèo.',
      collaborationProposal: 'Đã hoàn thành 1 video TikTok đạt 450K views, đang bàn đợt 2',
      bestOutreachTime: 'Thứ 2 lúc 09:00'
    },
    recentVideos: [
      {
        id: 'v-11-1',
        title: 'Thử nghiệm balo trong cơn mưa đèo Hải Vân: Laptop có bị ướt?',
        thumbnail: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&auto=format&fit=crop&q=80',
        views: '458.2K',
        likes: '41.2K',
        engagement: '4.9%',
        platform: 'TikTok',
        date: '5 ngày trước',
        category: 'Durability Test',
        link: '#',
        duration: '01:28'
      },
      {
        id: 'v-11-2',
        title: 'Chuyến độc hành Hà Giang 4 ngày 3 đêm tự túc toàn bộ',
        thumbnail: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=400&auto=format&fit=crop&q=80',
        views: '340.1K',
        likes: '31.0K',
        engagement: '4.3%',
        platform: 'YouTube',
        date: '2 tuần trước',
        category: 'Travel Vlog',
        link: '#',
        duration: '06:40'
      }
    ]
  },
  {
    id: 'c-12',
    username: 'lanhuong.lifestyle',
    fullName: 'Lan Hương Living',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=200&auto=format&fit=crop&q=80',
    bio: 'Chia sẻ lối sống lành mạnh, chăm sóc tổ ấm & nấu ăn 🌿',
    niche: 'Home & Living',
    location: 'Hà Nội',
    tags: ['Lifestyle', 'Cooking', 'Cozy Living', 'Home Organizer'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 145000,
      followersDisplay: '145K',
      gmv30D: 175000000,
      gmv30DDisplay: '₫175M',
      engagementRate: 4.6,
      avgViews: 85000,
      avgViewsDisplay: '85K',
      postsCount: 15
    },
    contact: {
      zalo: '0981 777 222',
      tiktok: '@lanhuong.lifestyle',
      instagram: '@lanhuong.life',
      hasFullContact: true
    },
    status: 'ready_to_contact',
    companyId: 'home-living',
    campaignId: 'camp-4',
    campaignName: 'Home Living Cozy Room',
    priority: 'Medium',
    lastContactDate: '20/05/2026',
    aiAnalysis: {
      productFitScore: 89,
      brandFitScore: 92,
      overallScore: 89,
      riskLevel: 'Thấp',
      summary: 'Hình ảnh gia đình ấm cúng, tệp theo dõi là phụ nữ 24–35 tuổi rất chuộng mua đồ decor và máy tinh dầu.',
      strengths: ['Tệp phụ nữ trẻ yêu thích gia đình', 'Hình ảnh chỉn chu, tươi sáng'],
      cautions: ['Phản hồi tin nhắn nhanh hơn khi liên hệ qua Zalo'],
      suggestedAngles: 'Góc phòng khách thơm mát đón bạn bè đến chơi cuối tuần.',
      collaborationProposal: 'Gửi 1 máy AromaWood kèm 2 tinh dầu tặng kèm mini gift',
      bestOutreachTime: 'Thứ 5 lúc 14:00'
    },
    recentVideos: [
      {
        id: 'v-12-1',
        title: 'Bí quyết giữ nhà luôn thơm như spa 5 sao suốt cả ngày',
        thumbnail: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=400&auto=format&fit=crop&q=80',
        views: '142.0K',
        likes: '12.5K',
        engagement: '4.7%',
        platform: 'TikTok',
        date: '4 ngày trước',
        category: 'Home Fragrance',
        link: '#',
        duration: '00:59'
      }
    ]
  },
  {
    id: 'c-13',
    username: 'quynhnga.glow',
    fullName: 'Quỳnh Nga Glow',
    avatar: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=200&auto=format&fit=crop&q=80',
    bio: 'Chăm da tối giản, nói không với kem trộn & quảng cáo sai sự thật ✨',
    niche: 'Beauty',
    location: 'Đà Nẵng',
    tags: ['Skincare Routine', 'B5 Serum', 'Honest Review', 'Vegan Beauty'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 210000,
      followersDisplay: '210K',
      gmv30D: 280000000,
      gmv30DDisplay: '₫280M',
      engagementRate: 5.1,
      avgViews: 135000,
      avgViewsDisplay: '135K',
      postsCount: 16
    },
    contact: {
      zalo: '0905 444 333',
      phone: '0905 444 333',
      email: 'quynhnga.glow@gmail.com',
      tiktok: '@quynhnga.glow',
      instagram: '@quynhnga.glow',
      hasFullContact: true
    },
    status: 'replied',
    companyId: 'beauty-house',
    campaignId: 'camp-3',
    campaignName: 'Beauty Creator Launch',
    priority: 'High',
    lastContactDate: '19/05/2026',
    aiAnalysis: {
      productFitScore: 91,
      brandFitScore: 94,
      overallScore: 91,
      riskLevel: 'Thấp',
      summary: 'KOC có phong cách review trung thực, kiểm tra thành phần kỹ lưỡng, đã đồng ý thử nghiệm Serum B5.',
      strengths: ['Độ tin cậy cao với cộng đồng skincare', 'Tỷ lệ xem hết video trên 50%'],
      cautions: ['KOC chỉ nhận review nếu tự trải nghiệm thấy hiệu quả sau 7 ngày'],
      suggestedAngles: 'Nhật ký 7 ngày cấp ẩm và phục hồi da bong tróc do thời tiết nắng gắt.',
      collaborationProposal: 'Gửi 2 chai fullsize + 1 voucher giảm 15% cho follower',
      bestOutreachTime: 'Thứ 3 lúc 16:00'
    },
    recentVideos: [
      {
        id: 'v-13-1',
        title: 'Đánh giá thật lòng serum phục hồi B5 giá học sinh sinh viên',
        thumbnail: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=400&auto=format&fit=crop&q=80',
        views: '198.5K',
        likes: '16.9K',
        engagement: '5.2%',
        platform: 'TikTok',
        date: '2 ngày trước',
        category: 'Skincare Review',
        link: '#',
        duration: '01:15'
      }
    ]
  },
  {
    id: 'c-14',
    username: 'huy.khampha',
    fullName: 'Huy Khám Phá',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
    bio: 'Tìm kiếm những cung đường trekking hoang sơ nhất Việt Nam 🏕️',
    niche: 'Outdoor',
    location: 'Lào Cai',
    tags: ['Trekking', 'Hiking', 'Wilderness', 'Survival'],
    platforms: ['TikTok', 'YouTube'],
    metrics: {
      followers: 110000,
      followersDisplay: '110K',
      gmv30D: 130000000,
      gmv30DDisplay: '₫130M',
      engagementRate: 4.8,
      avgViews: 75000,
      avgViewsDisplay: '75K',
      postsCount: 11
    },
    contact: {
      tiktok: '@huy.khampha',
      hasFullContact: false
    },
    status: 'new',
    companyId: 'travel-gear',
    priority: 'Low',
    aiAnalysis: {
      productFitScore: 82,
      brandFitScore: 85,
      overallScore: 82,
      riskLevel: 'Trung bình',
      summary: 'KOC tiềm năng mới nổi trong mảng trekking Fansipan và Putaleng, rất hợp đồ dã ngoại nhưng thiếu thông tin liên hệ Zalo/SĐT.',
      strengths: ['Cảnh quay thiên nhiên ngoạn mục', 'Tệp người theo dõi nam giới thích phượt'],
      cautions: ['Chưa có thông tin Zalo, cần outreach qua TikTok DM'],
      suggestedAngles: 'Mang balo du lịch 35L leo đỉnh Tà Chì Nhù ngắm mây.',
      collaborationProposal: 'Nhắn TikTok DM gửi tặng sample thử nghiệm',
      bestOutreachTime: 'Thứ 6 lúc 18:00'
    },
    recentVideos: [
      {
        id: 'v-14-1',
        title: 'Chinh phục đỉnh Lảo Thẩn săn mây 2 ngày 1 đêm',
        thumbnail: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=400&auto=format&fit=crop&q=80',
        views: '88.0K',
        likes: '7.1K',
        engagement: '4.8%',
        platform: 'TikTok',
        date: '1 tuần trước',
        category: 'Trekking Vlog',
        link: '#',
        duration: '01:10'
      }
    ]
  },
  {
    id: 'c-15',
    username: 'ngocthao.routine',
    fullName: 'Ngọc Thảo Routine',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80',
    bio: 'Tips làm đẹp thông minh mỗi ngày cho cô nàng công sở 💄',
    niche: 'Beauty',
    location: 'Hà Nội',
    tags: ['Office Skincare', 'Minimal Makeup', 'Sunscreen', 'Clean Beauty'],
    platforms: ['TikTok', 'Instagram'],
    metrics: {
      followers: 178000,
      followersDisplay: '178K',
      gmv30D: 215000000,
      gmv30DDisplay: '₫215M',
      engagementRate: 4.3,
      avgViews: 98000,
      avgViewsDisplay: '98K',
      postsCount: 14
    },
    contact: {
      zalo: '0978 111 555',
      email: 'ngocthao.work@gmail.com',
      tiktok: '@ngocthao.routine',
      instagram: '@ngocthao.routine',
      hasFullContact: true
    },
    status: 'qualified',
    companyId: 'beauty-house',
    campaignId: 'camp-3',
    campaignName: 'Beauty Creator Launch',
    priority: 'Medium',
    aiAnalysis: {
      productFitScore: 88,
      brandFitScore: 90,
      overallScore: 88,
      riskLevel: 'Thấp',
      summary: 'Phù hợp tệp nhân viên văn phòng ngồi điều hòa cả ngày bị khô da cần serum cấp ẩm dịu nhẹ.',
      strengths: ['Tệp dân công sở có thu nhập ổn định', 'Tương tác comment chất lượng cao'],
      cautions: ['Cần nhấn mạnh kết cấu thấm nhanh không bết dính'],
      suggestedAngles: 'Cấp ẩm da khô 8 tiếng ngồi phòng máy lạnh với serum thuần chay.',
      collaborationProposal: '1 video TikTok ngắn 45s lồng ghép routine sáng',
      bestOutreachTime: 'Thứ 2 lúc 12:30'
    },
    recentVideos: [
      {
        id: 'v-15-1',
        title: 'Routine 3 bước sáng cho nàng văn phòng vội đi làm',
        thumbnail: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop&q=80',
        views: '135.0K',
        likes: '11.8K',
        engagement: '4.4%',
        platform: 'TikTok',
        date: '3 ngày trước',
        category: 'Morning Routine',
        link: '#',
        duration: '00:48'
      }
    ]
  },
  {
    id: 'c-16',
    username: 'duy.reviewhang',
    fullName: 'Duy Gia Dụng',
    avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=200&auto=format&fit=crop&q=80',
    bio: 'Test đồ gia dụng linh tinh trên mạng: Món nào lừa đảo? 🔍',
    niche: 'Home & Living',
    location: 'Hải Phòng',
    tags: ['Tech Gadgets', 'Unboxing', 'Scam Test', 'Electronics'],
    platforms: ['TikTok', 'YouTube'],
    metrics: {
      followers: 290000,
      followersDisplay: '290K',
      gmv30D: 95000000,
      gmv30DDisplay: '₫95M',
      engagementRate: 2.1,
      avgViews: 180000,
      avgViewsDisplay: '180K',
      postsCount: 9
    },
    contact: {
      email: 'duyreview@gmail.com',
      tiktok: '@duy.reviewhang',
      hasFullContact: false
    },
    status: 'rejected',
    companyId: 'home-living',
    priority: 'Low',
    aiAnalysis: {
      productFitScore: 48,
      brandFitScore: 42,
      overallScore: 48,
      riskLevel: 'Cao',
      summary: 'Kênh chuyên review tiêu cực và giật tít drama, tỷ lệ chuyển đổi đơn hàng decor rất thấp và có nguy cơ ảnh hưởng uy tín thương hiệu.',
      strengths: ['Lượt xem video khá cao'],
      cautions: ['Tone giọng tiêu cực, hay chê sản phẩm để câu view', 'Rủi ro brand safety cao'],
      suggestedAngles: 'Không phù hợp hợp tác trong giai đoạn xây dựng nhận diện thương hiệu ấm cúng.',
      collaborationProposal: 'Tạm ngưng tiếp cận trong chiến dịch này',
      bestOutreachTime: 'Không đề xuất'
    },
    recentVideos: [
      {
        id: 'v-16-1',
        title: 'Bóc phốt máy xông tinh dầu giá rẻ trên mạng: Có thơm như quảng cáo?',
        thumbnail: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
        views: '220.5K',
        likes: '14.1K',
        engagement: '2.3%',
        platform: 'TikTok',
        date: '2 tuần trước',
        category: 'Drama Review',
        link: '#',
        duration: '01:18'
      }
    ]
  }
];

export const INITIAL_OUTREACH_ITEMS: OutreachMessageItem[] = [
  {
    id: 'out-1',
    creatorId: 'c-1',
    creatorName: 'Linh Châu',
    creatorUsername: '@linh.chaau',
    creatorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    channel: 'Zalo',
    content: 'Chào bạn Linh Châu, mình là Xuân Huyền từ SAKOS. Mình rất thích những nội dung du lịch và khám phá của bạn, đặc biệt là cách bạn chia sẻ trải nghiệm rất tự nhiên. Hiện bên mình đang triển khai chiến dịch Summer Travel 2026 và thấy phong cách của bạn rất phù hợp với dòng Balo Pro Ultra 35L. Bên mình muốn gửi sản phẩm để bạn trải nghiệm và trao đổi thêm về cơ hội hợp tác nhé!',
    lastContact: '19/05/2026',
    status: 'replied'
  },
  {
    id: 'out-2',
    creatorId: 'c-7',
    creatorName: 'Phương Thảo',
    creatorUsername: '@thao.outdoor',
    creatorAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    channel: 'Zalo',
    content: 'Chào Phương Thảo! Mình là Xuân Huyền từ SAKOS. Mình theo dõi các chuyến chèo SUP và camping của bạn thấy rất năng lượng và truyền cảm hứng. Bên SAKOS vừa ra mắt dòng túi phụ kiện chống nước ModPack và balo dã ngoại cực nhẹ. Mình muốn gửi tặng bạn 1 set để trải nghiệm trong chuyến đi sắp tới. Nếu bạn quan tâm mình trao đổi nhanh qua Zalo nhé!',
    lastContact: '20/05/2026',
    status: 'ready_to_send'
  },
  {
    id: 'out-3',
    creatorId: 'c-4',
    creatorName: 'Nam Trần',
    creatorUsername: '@mnam.travels',
    creatorAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    channel: 'Email',
    content: 'Chào Nam Trần, mình là Xuân Huyền từ SAKOS gửi lời chào bạn. Bên mình đã gửi đề xuất qua email hôm qua về việc hợp tác trong chiến dịch đồ du lịch hè. Không biết bạn đã có dịp check qua chưa ạ? Nếu có bất kỳ điều chỉnh nào về quyền lợi hãy phản hồi mình nhé!',
    lastContact: '20/05/2026',
    status: 'sent'
  },
  {
    id: 'out-4',
    creatorId: 'c-8',
    creatorName: 'Tuấn Anh Packing',
    creatorUsername: '@tuan.packsmart',
    creatorAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
    companyId: 'travel-gear',
    campaignId: 'camp-1',
    campaignName: 'Summer Travel 2026',
    channel: 'TikTok',
    content: 'Chào anh Tuấn Anh, em là Xuân Huyền bên SAKOS. Rất mê các video test vali và xếp đồ thông minh của anh! Bên em vừa có mẫu vali khung nhôm 24 inch bản mới cực kỳ tối ưu diện tích. Bên em rất mong muốn gửi tặng anh 1 chiếc để anh lên một video review chân thực cho các bạn follower ạ.',
    lastContact: '19/05/2026',
    status: 'follow_up_needed'
  }
];

export const FUNNEL_STAGES = [
  { label: 'Tổng Creator', count: 1248, percentage: 100, color: 'bg-slate-600' },
  { label: 'Đủ điều kiện', count: 892, percentage: 71.5, color: 'bg-rose-400' },
  { label: 'Đã liên hệ', count: 640, percentage: 51.3, color: 'bg-pink-500' },
  { label: 'Đã phản hồi', count: 280, percentage: 22.4, color: 'bg-purple-500' },
  { label: 'Đã đồng ý', count: 198, percentage: 15.9, color: 'bg-emerald-500' },
  { label: 'Đã cập nhật vận đơn', count: 168, percentage: 13.5, color: 'bg-teal-500' },
  { label: 'Đã đăng bài', count: 102, percentage: 8.2, color: 'bg-rose-500' }
];

export const WEEKLY_PERFORMANCE = [
  { week: 'T1', processed: 45, replied: 14, accepted: 9, posts: 5, gmv: 85, label: 'Tuần 1' },
  { week: 'T2', processed: 65, replied: 22, accepted: 15, posts: 8, gmv: 110, label: 'Tuần 2' },
  { week: 'T3', processed: 80, replied: 32, accepted: 21, posts: 10, gmv: 140, label: 'Tuần 3' },
  { week: 'T4', processed: 95, replied: 40, accepted: 28, posts: 12, gmv: 165, label: 'Tuần 4' },
  { week: 'T5', processed: 110, replied: 48, accepted: 34, posts: 14, gmv: 195, label: 'Tuần 5' },
  { week: 'T6', processed: 130, replied: 58, accepted: 42, posts: 16, gmv: 230, label: 'Tuần 6' },
  { week: 'T7', processed: 155, replied: 70, accepted: 50, posts: 18, gmv: 280, label: 'Tuần 7' },
  { week: 'T8', processed: 180, replied: 82, accepted: 60, posts: 19, gmv: 340, label: 'Tuần 8' }
];

export const KANBAN_COLUMNS: { id: Creator['status']; label: string; color: string }[] = [
  { id: 'new', label: 'Mới', color: 'border-slate-300 text-slate-700' },
  { id: 'qualified', label: 'Đủ điều kiện', color: 'border-blue-300 text-blue-700' },
  { id: 'ready_to_contact', label: 'Sẵn sàng liên hệ', color: 'border-indigo-300 text-indigo-700' },
  { id: 'contacted', label: 'Đã liên hệ', color: 'border-amber-300 text-amber-700' },
  { id: 'replied', label: 'Đã phản hồi', color: 'border-purple-300 text-purple-700' },
  { id: 'interested', label: 'Quan tâm', color: 'border-cyan-300 text-cyan-700' },
  { id: 'accepted', label: 'Đã đồng ý', color: 'border-emerald-400 text-emerald-700' },
  { id: 'shipping_updated', label: 'Đã cập nhật vận đơn', color: 'border-teal-400 text-teal-700' },
  { id: 'posted', label: 'Đã đăng bài', color: 'border-emerald-400 text-emerald-700' },
  { id: 'completed', label: 'Hoàn thành', color: 'border-green-500 text-green-800' }
];

export const MOCK_COMPANIES = INITIAL_COMPANIES;
export const MOCK_CAMPAIGNS = INITIAL_CAMPAIGNS;
export const MOCK_CREATORS = INITIAL_CREATORS;
// The runtime catalog contains only verified STARGO products. Older INITIAL_PRODUCTS
// remain as historical prototype fixtures and are deliberately not exported to the app.
export const STARGO_PRODUCTS: Product[] = [
  {
    id: 'product-stargo-gardis', companyId: 'travel-gear', name: 'Balo du lịch Stargo Gardis', productName: 'Balo du lịch Stargo Gardis', displayName: 'Balo du lịch Stargo Gardis', brand: 'STARGO', category: 'Balo', price: null, priceDisplay: 'Chưa cập nhật giá', tiktokOrganicCommissionRate: 8, tiktokAdsCommissionRate: 2, tiktokShopUrl: 'https://vt.tiktok.com/ZS9BNWBuNPQTq-9xnyL/', briefUrl: 'https://drive.google.com/file/d/1-RcDBi8tHzUOx01dqscB9nAdnty_7GBa/view?usp=sharing', image: 'https://sakos.vn/wp-content/uploads/2025/10/Balo-laptop-Stargo-Gardis-17-do-1.png', coverImageUrl: 'https://sakos.vn/wp-content/uploads/2025/10/Balo-laptop-Stargo-Gardis-17-do-1.png', coverImageStatus: 'external', galleryImages: ['https://sakos.vn/wp-content/uploads/2025/10/Balo-laptop-Stargo-Gardis-17-do-1.png'], activeCampaigns: [], aiKnowledgeStatus: 'pending', description: '', usp: '', targetCustomer: '', samplePolicy: '', keyFeatures: [], source: 'Real product · SAKOS image source'
  },
  {
    id: 'product-stargo-senda', companyId: 'travel-gear', name: 'Balo Stargo Senda', productName: 'Balo Stargo Senda', displayName: 'Balo Stargo Senda', brand: 'STARGO', category: 'Balo', price: null, priceDisplay: 'Chưa cập nhật giá', tiktokOrganicCommissionRate: 8, tiktokAdsCommissionRate: 2, tiktokShopUrl: 'https://vt.tiktok.com/ZS9Mb7Jwg8k2H-EmYJY/', briefUrl: 'https://drive.google.com/file/d/1Vj3DEpjt6jOgwr8GwGwNW37IxqFfkQPC/view?usp=sharing', image: 'https://sakos.vn/wp-content/uploads/2026/06/Balo-laptop-Stargo-Senda-den-0.png', coverImageUrl: 'https://sakos.vn/wp-content/uploads/2026/06/Balo-laptop-Stargo-Senda-den-0.png', coverImageStatus: 'external', galleryImages: ['https://sakos.vn/wp-content/uploads/2026/06/Balo-laptop-Stargo-Senda-den-0.png'], activeCampaigns: [], aiKnowledgeStatus: 'pending', description: '', usp: '', targetCustomer: '', samplePolicy: '', keyFeatures: [], source: 'Real product · SAKOS image source'
  },
  {
    id: 'product-stargo-paron-15-6-inch', companyId: 'travel-gear', name: 'Balo Đa Năng Stargo Paron 15.6 inch', productName: 'Balo Đa Năng Stargo Paron 15.6 inch', displayName: 'Balo Đa Năng Stargo Paron 15.6 inch', brand: 'STARGO', category: 'Balo', price: 599000, listPrice: 599000, priceDisplay: '599.000 đ', tiktokOrganicCommissionRate: 8, tiktokAdsCommissionRate: 2, briefUrl: 'https://drive.google.com/file/d/13DEhpYNhfNPKxtMDuQUA8Dq6U6dBUtnD/view?usp=sharing', productUrlStatus: 'pending', bookingNote: 'Link sản phẩm sẽ được cập nhật sau. Hoa hồng nhận về khoảng 59.000đ (chưa xác nhận).', image: 'https://sakos.vn/wp-content/uploads/2026/09/Balo-laptop-Stargo-Paron-15-xanh-reu-0.png', coverImageUrl: 'https://sakos.vn/wp-content/uploads/2026/09/Balo-laptop-Stargo-Paron-15-xanh-reu-0.png', coverImageStatus: 'external', galleryImages: ['https://sakos.vn/wp-content/uploads/2026/09/Balo-laptop-Stargo-Paron-15-xanh-reu-0.png'], activeCampaigns: [], aiKnowledgeStatus: 'pending', description: '', usp: '', targetCustomer: '', samplePolicy: '', keyFeatures: [], source: 'Real product · SAKOS image source'
  }
];
export const MOCK_OUTREACH_ITEMS = INITIAL_OUTREACH_ITEMS;
