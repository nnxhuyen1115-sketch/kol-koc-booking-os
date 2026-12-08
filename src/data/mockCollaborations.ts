import { Creator, CollaborationRecord, ProductCollaboration, CreatorRelationshipSummary, RelationshipStatus } from '../types';

export const CREATOR_COLLABORATIONS_MAP: Record<string, CollaborationRecord[]> = {
  // Linh Châu (c-1): 4 collaborations across SAKOS and Beauty House
  'c-1': [
    {
      id: 'collab-1-1',
      period: '09/2026',
      date: '12/09/2026',
      companyName: 'SAKOS',
      companyId: 'travel-gear',
      campaignName: 'Travel Creator September',
      productName: 'STARGO GARDIS',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@linh.chaau/video/7391823901',
      compensationType: 'Affiliate Commission',
      commissionRate: '12%',
      bookingFee: '—',
      note: 'Video review vali mở màn rất ấn tượng, đạt 145K views trong 48h đầu.'
    },
    {
      id: 'collab-1-2',
      period: '06/2026',
      date: '18/06/2026',
      companyName: 'SAKOS',
      companyId: 'travel-gear',
      campaignName: 'Summer Travel',
      productName: 'Vali Horizon Trek 24',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@linh.chaau/video/7382718290',
      compensationType: 'Hybrid',
      commissionRate: '10%',
      bookingFee: '1.000.000 VND',
      note: 'Video unbox combo vali size 24 + phụ kiện trekking, giữ nhịp nội dung tốt.'
    },
    {
      id: 'collab-1-3',
      period: '04/2026',
      date: '25/04/2026',
      companyName: 'Beauty House',
      companyId: 'beauty-house',
      campaignName: 'Beauty Creator Launch',
      productName: 'Serum Cấp Ẩm Phục Hồi B5',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@linh.chaau/video/7361529401',
      compensationType: 'Affiliate Commission',
      commissionRate: '15%',
      bookingFee: '—',
      note: 'Tích hợp skincare vào routine đi du lịch, phản hồi từ follower rất tự nhiên.'
    },
    {
      id: 'collab-1-4',
      period: '12/2025',
      date: '10/12/2025',
      companyName: 'SAKOS',
      companyId: 'travel-gear',
      campaignName: 'Winter Escape 2025',
      productName: 'STARGO GARDIS',
      bookingStatus: 'Completed',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@linh.chaau/video/7319827361',
      compensationType: 'Fixed Fee',
      commissionRate: '—',
      bookingFee: '1.500.000 VND',
      note: 'Nội dung cắm trại Đà Lạt, trả brief đúng hạn, không cần sửa đổi kịch bản.'
    }
  ],

  // Hoàng Nam (c-2): 2 collaborations across SAKOS and Home Living VN
  'c-2': [
    {
      id: 'collab-2-1',
      period: '08/2026',
      date: '22/08/2026',
      companyName: 'SAKOS',
      companyId: 'travel-gear',
      campaignName: 'Back To School Adventure',
      productName: 'Balo Solo Trekker 45L',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@hoangnam.vlog/video/7389102834',
      compensationType: 'Affiliate Commission',
      commissionRate: '12%',
      bookingFee: '—',
      note: 'Quay thực tế leo Fansipan, hình ảnh sắc nét, CTR đạt 5.2%.'
    },
    {
      id: 'collab-2-2',
      period: '05/2026',
      date: '14/05/2026',
      companyName: 'Home Living VN',
      companyId: 'home-living',
      campaignName: 'Cozy Workspace Summer',
      productName: 'Đèn Ngủ Tinh Dầu Scandinavian',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@hoangnam.vlog/video/7371928401',
      compensationType: 'Freecast',
      commissionRate: '—',
      bookingFee: '—',
      note: 'Nội dung decor bàn làm việc tối giản phong cách Bắc Âu.'
    }
  ],

  // Mai Anh Skincare (c-3): 3 collaborations with Beauty House and Home Living VN
  'c-3': [
    {
      id: 'collab-3-1',
      period: '08/2026',
      date: '02/08/2026',
      companyName: 'Beauty House',
      companyId: 'beauty-house',
      campaignName: 'Beauty Creator Launch',
      productName: 'Kem Chống Nắng Kiềm Dầu Pure Vegan',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@maianh.skincare/video/7385920194',
      compensationType: 'Hybrid',
      commissionRate: '15%',
      bookingFee: '1.200.000 VND',
      note: 'Video so sánh kết cấu kem khi thoa dưới nắng gắt, doanh số affiliate cao.'
    },
    {
      id: 'collab-3-2',
      period: '06/2026',
      date: '19/06/2026',
      companyName: 'Beauty House',
      companyId: 'beauty-house',
      campaignName: 'Summer Glow 2026',
      productName: 'Serum Cấp Ẩm Phục Hồi B5',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@maianh.skincare/video/7376519283',
      compensationType: 'Affiliate Commission',
      commissionRate: '15%',
      bookingFee: '—',
      note: 'Test độ pH và review thành phần khoa học, uy tín chuyên môn cao.'
    },
    {
      id: 'collab-3-3',
      period: '03/2026',
      date: '10/03/2026',
      companyName: 'Home Living VN',
      companyId: 'home-living',
      campaignName: 'Relaxing Night Routine',
      productName: 'Đèn Ngủ Tinh Dầu Scandinavian',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@maianh.skincare/video/7354920192',
      note: 'Góc quay skincare buổi tối kết hợp xông tinh dầu ấm cúng.'
    }
  ],

  // Minh Tuấn Tech (c-4): 1 collaboration
  'c-4': [
    {
      id: 'collab-4-1',
      period: '07/2026',
      date: '28/07/2026',
      companyName: 'SAKOS',
      companyId: 'travel-gear',
      campaignName: 'Digital Nomad Essentials',
      productName: 'Balo Chống Nước TechPack Pro',
      bookingStatus: 'Accepted',
      contentStatus: 'Posted',
      trackingStatus: 'Delivered',
      publishedLink: 'https://www.tiktok.com/@minhtuan.tech/video/7381928401',
      note: 'Test khả năng chống sốc laptop khi đi mưa và va đập xe máy.'
    }
  ]
};

/**
 * Computes relationship status based on total collaboration count
 */
export function getRelationshipStatus(count: number): RelationshipStatus {
  if (count === 0) return 'New Creator';
  if (count <= 2) return 'Returning Creator';
  return 'Frequent Collaborator';
}

/**
 * Resolves full relationship data for any creator, multi-company ready
 */
export function getCreatorRelationshipData(creator: Creator): {
  history: CollaborationRecord[];
  summary: CreatorRelationshipSummary;
  products: ProductCollaboration[];
  aiInsight: string;
} {
  const history = creator.collaborationHistory || [];
  const totalCollaborations = history.length;
  const relationshipStatus = getRelationshipStatus(totalCollaborations);

  // Latest date
  const lastCollaborationDate = history.length > 0 ? history[0].date || history[0].period : 'Chưa có';

  // Distinct campaigns count
  const campaignsSet = new Set<string>();
  history.forEach((h) => campaignsSet.add(h.campaignName));
  const campaignsCount = campaignsSet.size;

  // Distinct products count and breakdown
  const productMap = new Map<string, { count: number; lastDate: string; companyName: string }>();
  history.forEach((h) => {
    const key = `${h.productName}-${h.companyName}`;
    const existing = productMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      productMap.set(key, {
        count: 1,
        lastDate: h.date || h.period,
        companyName: h.companyName
      });
    }
  });

  const products: ProductCollaboration[] = Array.from(productMap.entries()).map(([key, value]) => {
    const [productName] = key.split('-');
    return {
      productName,
      companyName: value.companyName,
      collaborationCount: value.count,
      lastDate: value.lastDate
    };
  });

  const productsCount = products.length;

  const summary: CreatorRelationshipSummary = {
    totalCollaborations,
    lastCollaborationDate,
    campaignsCount,
    productsCount,
    relationshipStatus
  };

  // AI Creator Intelligence insight according to prompt rule
  const aiInsight =
    totalCollaborations > 0
      ? `Creator đã từng hợp tác ${totalCollaborations} lần và có lịch sử hoàn thành nội dung tốt.`
      : 'Creator mới, chưa có lịch sử hợp tác.';

  return {
    history,
    summary,
    products,
    aiInsight
  };
}
