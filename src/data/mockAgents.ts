import { AIAgent, AgentActivityItem } from '../types';

export const mockAgentsList: AIAgent[] = [
  {
    id: 'agent-discovery',
    name: 'Creator Discovery',
    subtitle: 'Tìm kiếm & sàng lọc KOC đa tiêu chí',
    description: 'Tự động quét và lọc creator theo ngành hàng, ngưỡng GMV 30D, AI Fit, nền tảng và mục tiêu chiến dịch.',
    iconName: 'Search',
    category: 'discovery',
    status: 'ready',
    sampleInput: 'Tìm 50 creator Travel có GMV >= 100M, AI Fit > 80%',
    lastRun: '10:32 hôm nay',
    metrics: {
      label: 'Khả dụng',
      value: '185 qualified'
    }
  },
  {
    id: 'agent-fit',
    name: 'Creator Fit Analyzer',
    subtitle: 'Đánh giá độ tương thích thương hiệu',
    description: 'Phân tích đa chiều Product Fit, Brand Fit, lịch sử hợp tác, phong cách nội dung và rủi ro truyền thông.',
    iconName: 'Sparkles',
    category: 'analysis',
    status: 'ready',
    sampleInput: 'Phân tích độ phù hợp của 42 KOC cho dòng Balo Du Lịch Stargo',
    lastRun: '09:15 hôm nay',
    metrics: {
      label: 'Độ chính xác AI',
      value: '94.2%'
    }
  },
  {
    id: 'agent-outreach',
    name: 'Outreach Agent',
    subtitle: 'Cá nhân hóa kịch bản mời hợp tác',
    description: 'Kết hợp thông tin sản phẩm, mức hoa hồng, phong cách KOC để tạo thông điệp Zalo/TikTok/Email riêng biệt.',
    iconName: 'Send',
    category: 'outreach',
    status: 'ready',
    sampleInput: 'Tạo 20 tin nhắn Zalo kèm hoa hồng 15% và link combo mẫu',
    lastRun: '11:05 hôm nay',
    metrics: {
      label: 'Quy trình',
      value: 'Cần Duyệt (Human-in-the-loop)'
    }
  },
  {
    id: 'agent-followup',
    name: 'Follow-up Agent',
    subtitle: 'Rà soát tin nhắn chưa phản hồi',
    description: 'Tìm creator đã gửi lời mời (Contacted) nhưng chưa trả lời quá 48h để gợi ý thời điểm nhắn lại tối ưu.',
    iconName: 'Clock',
    category: 'outreach',
    status: 'waiting_review',
    sampleInput: 'Quét toàn bộ KOC đã liên hệ quá 48h tại Travel Creator September',
    lastRun: '10:40 hôm nay',
    metrics: {
      label: 'Cần xử lý',
      value: '18 creator'
    }
  },
  {
    id: 'agent-shipping',
    name: 'Shipping Data Agent',
    subtitle: 'Giám sát mã vận đơn mẫu trải nghiệm',
    description: 'Kiểm tra các KOC đã đồng ý hợp tác (Accepted) nhưng chưa được bộ phận kho cập nhật mã vận đơn J&T/Viettel.',
    iconName: 'Truck',
    category: 'tracking',
    status: 'ready',
    sampleInput: 'Kiểm tra mã vận đơn gửi mẫu cho đợt booking tháng 9',
    lastRun: '11:20 hôm nay',
    metrics: {
      label: 'Thiếu vận đơn',
      value: '7 creator'
    }
  },
  {
    id: 'agent-content',
    name: 'Content Tracking Agent',
    subtitle: 'Kiểm soát hạn Air và link video đăng tải',
    description: 'Đối soát ngày đăng dự kiến so với thực tế, cảnh báo bài trễ hạn Air và kiểm tra mã Ads Spark Video.',
    iconName: 'Video',
    category: 'tracking',
    status: 'waiting_review',
    sampleInput: 'Kiểm tra tiến độ đăng bài tuần 3 tháng 9',
    lastRun: '08:50 hôm nay',
    metrics: {
      label: 'Quá hạn Air',
      value: '5 creator'
    }
  },
  {
    id: 'agent-campaign',
    name: 'Campaign Analyst',
    subtitle: 'Tóm tắt & dự báo tiến độ chiến dịch',
    description: 'Tổng hợp tỷ lệ đạt booking target, phễu chuyển đổi từ Contacted sang Accepted và dự báo số lượng bài đã Air.',
    iconName: 'BarChart3',
    category: 'campaign',
    status: 'ready',
    sampleInput: 'Tóm tắt chiến dịch Travel Creator September - STARGO GARDIS',
    lastRun: '08:00 hôm nay',
    metrics: {
      label: 'Tiến độ mục tiêu',
      value: '84% (42/50)'
    }
  }
];

export const mockAgentActivities: AgentActivityItem[] = [
  {
    id: 'act-1',
    time: '10:40',
    agentName: 'Follow-up Agent',
    action: 'Rà soát tin nhắn quá 48h',
    campaign: 'Travel Creator September - STARGO GARDIS',
    result: '18 creator cần follow-up hôm nay',
    status: 'Waiting Review'
  },
  {
    id: 'act-2',
    time: '10:32',
    agentName: 'Creator Discovery',
    action: 'Lọc KOC GMV >= 100M & Travel',
    campaign: 'Travel Creator September - STARGO GARDIS',
    result: '50 tìm thấy • 42 đạt điều kiện • 8 loại',
    status: 'Completed'
  },
  {
    id: 'act-3',
    time: '09:45',
    agentName: 'Shipping Data Agent',
    action: 'Đối soát mã vận đơn bộ phận kho',
    campaign: 'Travel Creator September - STARGO GARDIS',
    result: '7 creator đang thiếu mã vận đơn',
    status: 'Action Needed'
  },
  {
    id: 'act-4',
    time: '08:50',
    agentName: 'Content Tracking Agent',
    action: 'Kiểm tra hạn Air video',
    campaign: 'Travel Creator September - STARGO GARDIS',
    result: '5 creator quá ngày Air dự kiến',
    status: 'Waiting Review'
  },
  {
    id: 'act-5',
    time: '08:00',
    agentName: 'Campaign Analyst',
    action: 'Báo cáo tổng kết đầu ngày',
    campaign: 'Travel Creator September - STARGO GARDIS',
    result: 'Đạt 84% booking target (42/50)',
    status: 'Completed'
  }
];

export interface PendingHumanReviewTask {
  id: string;
  agentId: string;
  agentName: string;
  title: string;
  description: string;
  targetCount: number;
  previewItems: {
    id: string;
    creatorName: string;
    username: string;
    avatar: string;
    platform: string;
    channel: string;
    proposedAction: string;
    messageDraft?: string;
  }[];
}

export const mockPendingReviews: PendingHumanReviewTask[] = [
  {
    id: 'task-review-1',
    agentId: 'agent-followup',
    agentName: 'Follow-up Agent',
    title: 'Gợi ý nhắc nhở 18 creator chưa phản hồi sau 48 giờ',
    description: 'Agent đã soạn sẵn tin nhắn follow-up thân thiện, nhắc về quyền lợi tặng combo sản phẩm và hoa hồng 15%. Cần Xuân Huyền duyệt trước khi copy/gửi.',
    targetCount: 18,
    previewItems: [
      {
        id: 'rev-1',
        creatorName: 'Linh Châu',
        username: 'linh.chaau',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        platform: 'TikTok',
        channel: 'Zalo',
        proposedAction: 'Gửi tin nhắn Follow-up #1',
        messageDraft: 'Chào Linh Châu, bên team STARGO GARDIS có gửi bạn thông tin combo trải nghiệm du lịch hôm 19/09. Bạn xem qua kịch bản thấy thế nào nè?'
      },
      {
        id: 'rev-2',
        creatorName: 'Nam Trần',
        username: 'mnam.travels',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
        platform: 'TikTok',
        channel: 'TikTok DM',
        proposedAction: 'Gửi tin nhắn Follow-up lịch Air',
        messageDraft: 'Chào Nam ơi, bên mình thấy lịch Air dự kiến là 20/09, hiện clip của bạn đang hoàn thiện đến đâu rồi ạ?'
      },
      {
        id: 'rev-3',
        creatorName: 'Hoàng Trekking',
        username: 'viet.hoanggg',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
        platform: 'Instagram',
        channel: 'Email',
        proposedAction: 'Cập nhật mã vận đơn J&T',
        messageDraft: 'Chào Hoàng, đơn vị vận chuyển J&T thông báo gói hàng mã 849201384729 đang trên đường phát, bạn nhớ để ý điện thoại nhé!'
      }
    ]
  }
];
