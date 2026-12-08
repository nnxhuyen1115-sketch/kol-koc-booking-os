import {
  OutreachQueueItem,
  PersonalizationLevel,
  ProductCampaignInfo,
  Creator,
  ActivityLogItem
} from '../types';
import { getCreatorRelationshipData } from './mockCollaborations';

export const DEFAULT_OUTREACH_TEMPLATE = `Chào {{creator_name}}, mình là Xuân Huyền bên {{company_name}}.
Hiện bên mình đang triển khai chiến dịch {{campaign_name}} cho sản phẩm {{product_name}} (giá niêm yết {{product_price}}, rất phù hợp với tệp khán giả {{creator_category}} của bạn).
Bên mình gửi lời mời hợp tác hình thức {{compensation_type}} với mức hoa hồng {{commission_rate}}.
Nếu bạn quan tâm, hãy phản hồi để mình gửi chi tiết kịch bản và gửi sản phẩm trải nghiệm nhé!`;

export const TEMPLATE_VARIABLES = [
  { key: '{{creator_name}}', label: 'Tên Creator', example: 'Linh Châu' },
  { key: '{{company_name}}', label: 'Tên Công ty', example: 'SAKOS' },
  { key: '{{product_name}}', label: 'Tên Sản phẩm', example: 'STARGO GARDIS' },
  { key: '{{campaign_name}}', label: 'Tên Chiến dịch', example: 'Travel Creator September' },
  { key: '{{creator_category}}', label: 'Ngành / Niche', example: 'Du lịch & Trải nghiệm' },
  { key: '{{product_price}}', label: 'Giá sản phẩm', example: '890.000 VND' },
  { key: '{{commission_rate}}', label: 'Hoa hồng theo sàn', example: 'Hoa hồng tự nhiên 8% và hoa hồng quảng cáo 2%' },
  { key: '{{tiktok_organic_rate}}', label: 'TikTok Tự nhiên (%)', example: '8%' },
  { key: '{{tiktok_ads_rate}}', label: 'TikTok Ads (%)', example: '2%' },
  { key: '{{shopee_commission_rate}}', label: 'Shopee (%)', example: '5%' },
  { key: '{{booking_fee}}', label: 'Booking Fee', example: '500.000 VND' },
  { key: '{{compensation_type}}', label: 'Hình thức hợp tác', example: 'Affiliate Commission' }
];

/**
 * Helper to build multi-platform commission text without summing
 * e.g. "Hoa hồng tự nhiên 8% và hoa hồng quảng cáo 2%"
 */
export function buildPlatformCommissionText(info: {
  tiktokOrganicCommissionRate?: number | string;
  tiktokAdsCommissionRate?: number | string;
  shopeeCommissionRate?: number | string;
  otherPlatformCompensation?: string;
  commissionRate?: number | string;
}): string {
  const organic = info.tiktokOrganicCommissionRate;
  const ads = info.tiktokAdsCommissionRate;
  const hasOrganic = organic !== undefined && organic !== null && organic !== '' && organic !== '—';
  const hasAds = ads !== undefined && ads !== null && ads !== '' && ads !== '—';

  const parts: string[] = [];
  if (hasOrganic && hasAds) {
    parts.push(`Hoa hồng tự nhiên ${formatCommissionRate(organic)} và hoa hồng quảng cáo ${formatCommissionRate(ads)}`);
  } else if (hasOrganic) {
    parts.push(`Hoa hồng tự nhiên ${formatCommissionRate(organic)}`);
  } else if (hasAds) {
    parts.push(`Hoa hồng quảng cáo ${formatCommissionRate(ads)}`);
  }

  if (
    info.shopeeCommissionRate !== undefined &&
    info.shopeeCommissionRate !== null &&
    info.shopeeCommissionRate !== '' &&
    info.shopeeCommissionRate !== '—'
  ) {
    parts.push(`Hoa hồng sàn Shopee ${formatCommissionRate(info.shopeeCommissionRate)}`);
  }

  if (parts.length > 0) {
    return parts.join('; ');
  }

  if (info.otherPlatformCompensation) {
    return info.otherPlatformCompensation;
  }

  if (info.commissionRate && info.commissionRate !== '—') {
    return `hoa hồng affiliate ${formatCommissionRate(info.commissionRate)}`;
  }

  return '';
}

/**
 * Helper to format price/commission display strings cleanly
 */
export function formatCommissionRate(rate?: number | string): string {
  if (rate === undefined || rate === null || rate === '' || rate === '—') return '—';
  const str = String(rate).trim();
  return str.endsWith('%') ? str : `${str}%`;
}

export function formatCurrencyDisplay(amount?: number | string): string {
  if (amount === undefined || amount === null || amount === '' || amount === '—') return '—';
  if (typeof amount === 'number') {
    return `${amount.toLocaleString('vi-VN')} VND`;
  }
  const str = String(amount).trim();
  return str.includes('VND') || str.includes('đ') ? str : `${str} VND`;
}

/**
 * Replaces base variables in a template
 */
export function fillTemplateVariables(
  template: string,
  params: {
    creatorName: string;
    companyName: string;
    productName: string;
    campaignName: string;
    creatorCategory: string;
    productPrice?: number | string;
    commissionRate?: number | string;
    tiktokOrganicCommissionRate?: number | string;
    tiktokAdsCommissionRate?: number | string;
    shopeeCommissionRate?: number | string;
    bookingFee?: number | string;
    compensationType?: string;
  }
): string {
  const priceStr = formatCurrencyDisplay(params.productPrice);
  const platformComm = buildPlatformCommissionText({
    tiktokOrganicCommissionRate: params.tiktokOrganicCommissionRate,
    tiktokAdsCommissionRate: params.tiktokAdsCommissionRate,
    shopeeCommissionRate: params.shopeeCommissionRate,
    commissionRate: params.commissionRate
  });
  const commStr = platformComm || formatCommissionRate(params.commissionRate);
  const feeStr = formatCurrencyDisplay(params.bookingFee);
  const compTypeStr = params.compensationType || '—';

  return template
    .replace(/\{\{creator_name\}\}/g, params.creatorName || '')
    .replace(/\{\{company_name\}\}/g, params.companyName || '')
    .replace(/\{\{product_name\}\}/g, params.productName || '')
    .replace(/\{\{campaign_name\}\}/g, params.campaignName || '')
    .replace(/\{\{creator_category\}\}/g, params.creatorCategory || '')
    .replace(/\{\{product_price\}\}/g, priceStr)
    .replace(/\{\{commission_rate\}\}/g, commStr)
    .replace(/\{\{tiktok_organic_rate\}\}/g, formatCommissionRate(params.tiktokOrganicCommissionRate))
    .replace(/\{\{tiktok_ads_rate\}\}/g, formatCommissionRate(params.tiktokAdsCommissionRate))
    .replace(/\{\{shopee_commission_rate\}\}/g, formatCommissionRate(params.shopeeCommissionRate))
    .replace(/\{\{booking_fee\}\}/g, feeStr)
    .replace(/\{\{compensation_type\}\}/g, compTypeStr);
}

/**
 * AI Personalization Engine (Mock)
 * Strictly keeps the core essence of the user-provided template,
 * while seamlessly infusing creator background, recent content style, collaboration history,
 * and optional compensation details (strictly no hallucination if unconfigured).
 */
export function generatePersonalizedMessage(
  template: string,
  creator: Creator,
  productInfo: ProductCampaignInfo,
  companyName: string,
  campaignName: string,
  level: PersonalizationLevel = 'Vừa',
  includeCompensation: boolean = true
): string {
  const baseFilled = fillTemplateVariables(template, {
    creatorName: creator.fullName || creator.username,
    companyName: companyName,
    productName: productInfo.productName,
    campaignName: campaignName,
    creatorCategory: creator.category || creator.niche,
    productPrice: productInfo.productPrice,
    commissionRate: productInfo.commissionRate,
    tiktokOrganicCommissionRate: productInfo.tiktokOrganicCommissionRate,
    tiktokAdsCommissionRate: productInfo.tiktokAdsCommissionRate,
    shopeeCommissionRate: productInfo.shopeeCommissionRate,
    bookingFee: productInfo.bookingFee,
    compensationType: productInfo.compensationType
  });

  const relationship = getCreatorRelationshipData(creator);
  const isReturning = relationship.summary.totalCollaborations > 0;
  const recentVideoTitle = creator.recentVideos?.[0]?.title || 'các video chia sẻ gần đây';

  // Build compensation snippet if configured and enabled
  let compensationSnippet = '';
  const isCompensationConfigured =
    productInfo.compensationType &&
    productInfo.compensationType !== 'Chưa cấu hình';

  if (includeCompensation && isCompensationConfigured) {
    const platformComm = buildPlatformCommissionText(productInfo);
    const rateStr = formatCommissionRate(productInfo.commissionRate);
    const feeStr = formatCurrencyDisplay(productInfo.bookingFee);

    switch (productInfo.compensationType) {
      case 'Affiliate Commission':
        compensationSnippet = platformComm
          ? `với ${platformComm}`
          : (rateStr !== '—'
            ? `với mức hoa hồng affiliate ${rateStr}`
            : 'với chính sách hoa hồng affiliate hấp dẫn');
        break;
      case 'Fixed Fee':
        compensationSnippet = feeStr !== '—'
          ? `với booking fee ${feeStr} kèm sản phẩm trải nghiệm`
          : 'với mức booking fee chuyên biệt';
        break;
      case 'Hybrid':
        compensationSnippet = `với chính sách hybrid: booking fee ${feeStr}${
          platformComm ? ` cùng ${platformComm}` : (rateStr !== '—' ? ` cùng hoa hồng affiliate ${rateStr}` : '')
        }`;
        break;
      case 'Freecast':
        compensationSnippet = 'theo hình thức tặng sản phẩm trải nghiệm (freecast) cùng mã giảm giá riêng cho follower';
        break;
      case 'Custom':
        compensationSnippet =
          productInfo.compensationNote || productInfo.otherPlatformCompensation
            ? `chính sách đãi ngộ: ${productInfo.compensationNote || productInfo.otherPlatformCompensation}`
            : (platformComm
              ? `chính sách đãi ngộ: ${platformComm}`
              : 'chính sách hợp tác thỏa thuận linh hoạt theo năng lực');
        break;
    }
  }

  if (level === 'Thấp') {
    // Subtle personalization: tailored greeting and polite niche compliment
    const greeting = `Chào bạn ${creator.fullName.split(' ').slice(-1)[0] || creator.fullName},`;
    return baseFilled
      .replace(/^Chào [^,\n]+,/, greeting)
      .trim();
  }

  if (level === 'Vừa') {
    // Medium personalization: natural opener mentioning recent content & returning status
    const lastName = creator.fullName.split(' ').slice(-1)[0] || creator.fullName;
    let hook = `Chào ${lastName}, mình là Xuân Huyền bên ${companyName}.\n`;

    if (isReturning) {
      hook += `Rất vui được kết nối lại với bạn sau những chiến dịch trước bên mình đã từng hợp tác rất thành công! `;
    } else {
      hook += `Mình có theo dõi kênh @${creator.username} và rất thích góc quay chân thật của bạn trong "${recentVideoTitle}". `;
    }

    // Adapt core body
    let body = `Hiện bên mình đang khởi động chiến dịch ${campaignName} với dòng ${productInfo.productName}${
      productInfo.productPrice ? ` (giá ${formatCurrencyDisplay(productInfo.productPrice)})` : ''
    }${productInfo.usp ? `, nổi bật với: ${productInfo.usp}` : ''}. Bên mình thấy phong cách nội dung ${
      creator.category || creator.niche
    } của bạn cực kỳ ăn khớp với tinh thần sản phẩm lần này.`;

    if (compensationSnippet) {
      body += ` Chiến dịch lần này áp dụng hình thức ${productInfo.compensationType} ${compensationSnippet}.`;
    }

    const cta = `\nBên mình muốn gửi tặng bạn 01 suất trải nghiệm thực tế để cùng lên video review cho các bạn follower. Nếu bạn hứng thú, hãy phản hồi tin nhắn này để mình gửi thông tin chi tiết và chính sách nhé!`;

    return `${hook}\n${body}${cta}`;
  }

  // Level 'Cao' (High personalization): deeply contextualized hook + USP alignment + collaboration history + compensation
  const lastName = creator.fullName.split(' ').slice(-1)[0] || creator.fullName;
  let customIntro = `Chào ${lastName}, mình là Xuân Huyền đại diện cho ${companyName}.\n`;

  if (isReturning) {
    customIntro += `Thấy bạn vừa lên nội dung mới siêu cuốn hút, bên mình nhớ ngay đến lần hợp tác hiệu quả trước đây với bạn (${relationship.summary.totalCollaborations} lần hợp tác rất uy tín). `;
  } else {
    customIntro += `Theo dõi hành trình sáng tạo của bạn ở mảng ${creator.category || creator.niche}, đặc biệt là cách bạn review tỉ mỉ trong các video gần đây, team mình thực sự đánh giá rất cao chất lượng nội dung của bạn. `;
  }

  let customPitch = `Trong chiến dịch ${campaignName} này, bên mình mang đến ${productInfo.productName}${
    productInfo.productPrice ? ` (${formatCurrencyDisplay(productInfo.productPrice)})` : ''
  }. Điểm mà mình tin sẽ rất thuyết phục tệp người xem của bạn chính là ${
    productInfo.usp || 'khả năng ứng dụng thực tế cao cùng thiết kế hiện đại'
  }${productInfo.targetCustomer ? `, hướng thẳng đến nhóm ${productInfo.targetCustomer}` : ''}.`;

  if (compensationSnippet) {
    customPitch += `\nVề đãi ngộ, bên mình dành riêng cho bạn quyền lợi ${compensationSnippet}.`;
  }

  const customClose = `\nBên mình rất muốn ưu tiên gửi mẫu trải nghiệm sớm nhất cho bạn và chuẩn bị chính sách hợp tác tốt nhất. Bạn check tin nhắn và phản hồi sớm giúp mình nhé! Chúc ${lastName} một tuần nhiều năng lượng! ✨`;

  return `${customIntro}\n${customPitch}${customClose}`;
}

/**
 * Pre-seeded mock outreach queue items (multi-company ready)
 */
export const INITIAL_OUTREACH_QUEUE: OutreachQueueItem[] = [
  {
    id: 'q-1',
    creatorId: 'c-1',
    creatorName: 'Linh Châu',
    creatorUsername: '@linh.chaau',
    creatorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
    creatorNiche: 'Du lịch & Trải nghiệm',
    companyId: 'travel-gear',
    companyName: 'SAKOS',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    productName: 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    productPrice: '890.000 VND',
    compensationType: 'Affiliate Commission',
    commissionRate: '8%',
    tiktokOrganicCommissionRate: 8,
    tiktokAdsCommissionRate: 2,
    shopeeCommissionRate: 5,
    includeCommissionInOutreach: true,
    bookingFee: '—',
    channel: 'Zalo',
    availableChannels: ['Zalo', 'TikTok', 'Email', 'Instagram'],
    contactInfo: {
      zalo: '0912 345 678',
      tiktok: '@linh.chaau',
      email: 'linhchau.work@gmail.com',
      instagram: '@linhchau_travel'
    },
    hasContact: true,
    messageStatus: 'Đã duyệt',
    contactStatus: 'Ready to Contact',
    originalTemplate: DEFAULT_OUTREACH_TEMPLATE,
    personalizedMessage: `Chào chị Linh, mình là Xuân Huyền bên SAKOS.
Rất vui được kết nối lại với chị sau những chiến dịch trước bên mình đã từng hợp tác rất thành công! Hiện bên mình đang khởi động chiến dịch Travel Creator September với dòng STARGO GARDIS - Balo Du Lịch Pro Ultra 35L (giá 890.000 VND, nổi bật với: Chống thấm nước vượt trội, ngăn mở 180 độ dạng vali, đệm lưng chống mỏi đường dài). Bên mình thấy phong cách nội dung Du lịch & Trải nghiệm của chị cực kỳ ăn khớp với tinh thần sản phẩm lần này. Chiến dịch lần này áp dụng hình thức Affiliate Commission với Hoa hồng tự nhiên 8% và hoa hồng quảng cáo 2%.
Bên mình muốn gửi tặng chị 01 suất trải nghiệm thực tế để cùng lên video review cho các bạn follower. Nếu chị hứng thú, hãy phản hồi tin nhắn này để mình gửi thông tin chi tiết và chính sách nhé!`,
    personalizationLevel: 'Vừa',
    approved: true,
    approvedBy: 'Xuân Huyền',
    approvedAt: '22/09/2026 14:15',
    followUpDays: '3 ngày',
    followUpDueDate: '25/09/2026',
    note: 'KOC quen, đã hợp tác 4 lần, tỷ lệ trả lời và làm video rất chuẩn chỉ.'
  },
  {
    id: 'q-2',
    creatorId: 'c-2',
    creatorName: 'Hoàng Nam',
    creatorUsername: '@hoangnam.vlog',
    creatorAvatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=200&auto=format&fit=crop&q=80',
    creatorNiche: 'Du lịch mạo hiểm & Trekking',
    companyId: 'travel-gear',
    companyName: 'SAKOS',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    productName: 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    productPrice: '890.000 VND',
    compensationType: 'Affiliate Commission',
    commissionRate: '12%',
    bookingFee: '—',
    channel: 'TikTok',
    availableChannels: ['TikTok', 'Instagram'],
    contactInfo: {
      tiktok: '@hoangnam.vlog',
      instagram: '@namtrekker_vn'
    },
    hasContact: true,
    messageStatus: 'Đã tạo',
    contactStatus: 'Chưa liên hệ',
    originalTemplate: DEFAULT_OUTREACH_TEMPLATE,
    personalizedMessage: `Chào Nam, mình là Xuân Huyền đại diện cho SAKOS.
Theo dõi hành trình khám phá Fansipan và cung đường Tây Bắc của bạn, team mình thực sự ấn tượng với những góc quay test đồ ngoài trời cực kỳ chân thực.
Trong chiến dịch Travel Creator September lần này, bên mình gửi tới bạn STARGO GARDIS - Balo Du Lịch Pro Ultra 35L chống nước IPX5 chuẩn trekking.
Về đãi ngộ, bên mình dành riêng cho bạn quyền lợi với mức hoa hồng affiliate 12% cùng suất tài trợ trải nghiệm.
Bên mình rất muốn ưu tiên gửi balo cho Nam test trong chuyến đi sắp tới. Bạn check tin nhắn và phản hồi giúp mình nhé!`,
    personalizationLevel: 'Cao',
    approved: false,
    followUpDays: '3 ngày',
    note: 'Chờ lead duyệt tin nhắn trước khi gửi qua TikTok DM.'
  },
  {
    id: 'q-3',
    creatorId: 'c-3',
    creatorName: 'Mai Anh Skincare',
    creatorUsername: '@maianh.skincare',
    creatorAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80',
    creatorNiche: 'Làm đẹp & Chăm sóc da',
    companyId: 'beauty-house',
    companyName: 'Beauty House',
    campaignId: 'camp-3',
    campaignName: 'Beauty Creator Launch',
    productName: 'Serum Phục Hồi Cấp Ẩm B5 + Ceramide',
    productPrice: '450.000 VND',
    compensationType: 'Hybrid',
    commissionRate: '15%',
    bookingFee: '1.500.000 VND',
    channel: 'Email',
    availableChannels: ['Email', 'Zalo', 'Instagram'],
    contactInfo: {
      email: 'booking.maianh@gmail.com',
      zalo: '0988 112 233',
      instagram: '@maianh_glow'
    },
    hasContact: true,
    messageStatus: 'Đã gửi',
    contactStatus: 'Contacted',
    originalTemplate: DEFAULT_OUTREACH_TEMPLATE,
    personalizedMessage: `Chào Mai Anh, mình là Xuân Huyền bên Beauty House.
Rất vui được kết nối lại với bạn! Bên mình vừa ra mắt Serum Phục Hồi Cấp Ẩm B5 + Ceramide thuần chay, phục hồi da nhạy cảm sau nắng gắt.
Bên mình gửi tặng bạn trọn bộ sample kèm quà tặng độc quyền. Bạn xem email đề xuất mình đã gửi nhé!`,
    personalizationLevel: 'Vừa',
    approved: true,
    approvedBy: 'Xuân Huyền',
    approvedAt: '20/09/2026 10:00',
    sentAt: '21/09/2026 09:30',
    sentBy: 'Xuân Huyền',
    followUpDays: '3 ngày',
    followUpDueDate: '24/09/2026',
    note: 'Đã gửi email lúc 09:30. Cần kiểm tra phản hồi sau 3 ngày.'
  },
  {
    id: 'q-4',
    creatorId: 'c-8',
    creatorName: 'Tuấn Anh Packing',
    creatorUsername: '@tuan.packsmart',
    creatorAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
    creatorNiche: 'Mẹo xếp đồ & Du lịch',
    companyId: 'travel-gear',
    companyName: 'SAKOS',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    productName: 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    productPrice: '890.000 VND',
    compensationType: 'Affiliate Commission',
    commissionRate: '12%',
    bookingFee: '—',
    channel: 'Zalo',
    availableChannels: ['Zalo', 'TikTok'],
    contactInfo: {
      zalo: '0903 889 911',
      tiktok: '@tuan.packsmart'
    },
    hasContact: true,
    messageStatus: 'Đã gửi',
    contactStatus: 'Cần Follow-up',
    originalTemplate: DEFAULT_OUTREACH_TEMPLATE,
    personalizedMessage: `Chào anh Tuấn Anh, em là Xuân Huyền bên SAKOS.
Rất mê các video test vali và xếp đồ thông minh của anh! Bên em vừa có mẫu STARGO GARDIS 35L mở 180 độ dạng vali cực kỳ tối ưu diện tích.
Bên em rất mong muốn gửi tặng anh 1 chiếc để anh lên một video review chân thực cho các bạn follower ạ.`,
    personalizationLevel: 'Vừa',
    approved: true,
    approvedBy: 'Xuân Huyền',
    approvedAt: '18/09/2026 16:00',
    sentAt: '19/09/2026 10:15',
    sentBy: 'Xuân Huyền',
    followUpDays: '3 ngày',
    followUpDueDate: '22/09/2026',
    note: 'Đã quá 3 ngày chưa thấy KOC phản hồi Zalo. Cần nhắc lại nhẹ nhàng.'
  },
  {
    id: 'q-5',
    creatorId: 'c-6',
    creatorName: 'Phương Anh Chill',
    creatorUsername: '@phuonganh.lifestyle',
    creatorAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80',
    creatorNiche: 'Lifestyle & Homestay',
    companyId: 'travel-gear',
    companyName: 'SAKOS',
    campaignId: 'camp-1',
    campaignName: 'Travel Creator September - STARGO GARDIS',
    productName: 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    channel: 'Không có kênh',
    availableChannels: [],
    contactInfo: {},
    hasContact: false,
    messageStatus: 'Chưa tạo',
    contactStatus: 'Chưa liên hệ',
    originalTemplate: DEFAULT_OUTREACH_TEMPLATE,
    personalizedMessage: '',
    personalizationLevel: 'Vừa',
    approved: false,
    followUpDays: '5 ngày',
    note: 'Chưa tìm thấy SĐT/Zalo. Cần researcher tra cứu thêm.'
  }
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogItem[] = [
  {
    id: 'act-1',
    creatorId: 'c-3',
    creatorName: 'Mai Anh Skincare',
    userName: 'Xuân Huyền',
    channel: 'Email',
    action: 'Đã liên hệ creator qua Email',
    timestamp: '21/09/2026 09:30',
    campaignName: 'Beauty Creator Launch',
    productName: 'Serum Phục Hồi Cấp Ẩm B5'
  },
  {
    id: 'act-2',
    creatorId: 'c-8',
    creatorName: 'Tuấn Anh Packing',
    userName: 'Xuân Huyền',
    channel: 'Zalo',
    action: 'Đã liên hệ creator qua Zalo',
    timestamp: '19/09/2026 10:15',
    campaignName: 'Travel Creator September',
    productName: 'STARGO GARDIS'
  }
];
