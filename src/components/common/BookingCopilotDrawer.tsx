import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  Send,
  MessageSquare,
  Lightbulb,
  History,
  Bot,
  User,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Search,
  RefreshCw,
  Copy,
  ThumbsUp,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { Creator, Campaign, Company, NavigationRoute, BookingRecord } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { buildBookingTasks } from '../../services/agentTasks';
import { aiChatHistoryStore } from '../../services/aiChatHistory';

export interface CopilotContext {
  type: 'global' | 'creator' | 'campaign' | 'product' | 'outreach' | 'datahub';
  creator?: Creator;
  campaign?: Campaign;
  product?: any;
  customData?: any;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestions?: string[];
  actionLink?: {
    label: string;
    route?: NavigationRoute;
    creator?: Creator;
  };
}

interface BookingCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  context: CopilotContext;
  activeCompany: Company;
  creators: Creator[];
  campaigns: Campaign[];
  bookings?: BookingRecord[];
  onNavigate: (route: NavigationRoute) => void;
  onSelectCreator?: (creator: Creator) => void;
  initialPrompt?: string | null;
  onShowToast?: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

// The chat surface renders plain text, not Markdown. Remove formatting markers
// from assistant replies so users never see raw ** characters.
const cleanCopilotText = (text: string) => text.replace(/\*\*/g, '');

const BULLET = /^\s*(?:[-•*]|\d{1,2}[.)])\s+(.*)$/;

/** Hiển thị câu trả lời của AI: câu tóm tắt, danh sách có chấm tròn (tên đậm), khung gợi ý ở cuối. */
const RichReply: React.FC<{ text: string }> = ({ text }) => {
  const lines = cleanCopilotText(text).split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
  const blocks: Array<{ kind: 'p' | 'tip'; text: string } | { kind: 'list'; items: string[] }> = [];
  for (const line of lines) {
    const m = BULLET.exec(line);
    if (m) {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'list') last.items.push(m[1]);
      else blocks.push({ kind: 'list', items: [m[1]] });
    } else if (/^(gợi ý|lưu ý|đề xuất)\s*:/i.test(line.trim())) blocks.push({ kind: 'tip', text: line.trim() });
    else blocks.push({ kind: 'p', text: line.trim() });
  }
  const renderItem = (it: string) => {
    const sep = /\s[—–-]\s|:\s/.exec(it);
    if (!sep || sep.index < 2) return <span>{it}</span>;
    return <><b className="font-semibold text-slate-900">{it.slice(0, sep.index)}</b><span className="text-slate-500"> · {it.slice(sep.index + sep[0].length)}</span></>;
  };
  return (
    <div className="space-y-2 text-[13px] leading-relaxed">
      {blocks.map((b, i) => b.kind === 'list' ? (
        <ul key={i} className="space-y-1.5">
          {b.items.map((it, j) => (
            <li key={j} className="flex items-start gap-2 rounded-xl bg-rose-50/60 px-3 py-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
              <span className="min-w-0 break-words">{renderItem(it)}</span>
            </li>
          ))}
        </ul>
      ) : b.kind === 'tip' ? (
        <p key={i} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">{b.text}</p>
      ) : (
        <p key={i} className={i === 0 ? 'font-semibold text-slate-900' : 'text-slate-700'}>{b.text}</p>
      ))}
    </div>
  );
};

export const BookingCopilotDrawer: React.FC<BookingCopilotDrawerProps> = ({
  isOpen,
  onClose,
  context,
  activeCompany,
  creators,
  campaigns,
  bookings = [],
  onNavigate,
  onSelectCreator,
  initialPrompt,
  onShowToast
}) => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'chat' | 'suggestions' | 'history'>('chat');
  const [inputQuery, setInputQuery] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const historyKey = `${activeCompany.id}:${context.type}:${context.creator?.id || context.campaign?.id || 'general'}`;

  // Default quick prompts based on context
  const getContextPrompts = (): string[] => {
    if (context.type === 'creator' && context.creator) {
      return [
        'Lịch sử hợp tác với KOC này?',
        'Creator này phù hợp với sản phẩm nào?',
        'Có nên book lại không?',
        'Tạo tin nhắn outreach gợi ý',
        'Đang thuộc campaign nào?'
      ];
    }
    if (context.type === 'campaign' && context.campaign) {
      return [
        'Tóm tắt campaign',
        'Tìm creator còn thiếu',
        'Ai cần follow-up?',
        'Ai chưa có tracking?',
        'Ai chưa Air?'
      ];
    }
    if (context.type === 'product') {
      return [
        'Tìm creator phù hợp sản phẩm này',
        'Phân khúc giá và hoa hồng đề xuất',
        'Đặc điểm nổi bật cần nhấn mạnh'
      ];
    }
    if (context.type === 'outreach') {
      return [
        'Creator nào cần follow-up ngay?',
        'Chỉnh sửa tin nhắn mời hợp tác',
        'Khung giờ gửi tin tốt nhất'
      ];
    }
    if (context.type === 'datahub') {
      return [
        'Có bao nhiêu creator trùng ID?',
        'Cách thức Two-Way Sync hoạt động?',
        'Kiểm tra lỗi sync gần nhất',
        'Tiêu chí lọc KOC từ Kalodata'
      ];
    }
    return [
      'Tìm creator cần follow-up',
      'Creator nào phù hợp nhất?',
      'Tóm tắt campaign',
      'Creator từng hợp tác nhiều lần',
      'Campaign nào chưa đủ booking?',
      'Creator chưa có vận đơn'
    ];
  };

  // Generate initial greeting message based on context
  useEffect(() => {
    if (!isOpen) return;

    let greetingText = '';
    if (context.type === 'creator' && context.creator) {
      greetingText = `Chào ${currentUser.name}! Bạn đang xem hồ sơ của **@${context.creator.username}** (${context.creator.fullName}). Tôi có thể giúp bạn tra cứu lịch sử hợp tác, tính toán độ phù hợp sản phẩm, hoặc soạn tin nhắn tiếp cận riêng cho KOC này.`;
    } else if (context.type === 'campaign' && context.campaign) {
      greetingText = `Chào ${currentUser.name}! Bạn đang theo dõi chiến dịch **${context.campaign.name}**. Tôi có thể tóm tắt tiến độ, kiểm tra các KOC còn thiếu để đạt mục tiêu 50 KOC, hoặc quét các bạn đang trễ lịch Air.`;
    } else if (context.type === 'product') {
      greetingText = `Chào bạn! Tôi có thể quét danh sách creator phù hợp nhất với sản phẩm này dựa trên tệp người theo dõi và phong cách review.`;
    } else if (context.type === 'outreach') {
      greetingText = `Chào bạn! Tôi có thể giúp rà soát tin nhắn đã gửi quá 48h, xác định 18 creator cần follow-up, và tối ưu văn phong tiếp cận.`;
    } else if (context.type === 'datahub') {
      greetingText = `Chào ${currentUser.name}! Bạn đang ở trung tâm **Data Hub & Sync Center**. Tôi có thể hỗ trợ rà soát mapping 20 cột Excel, giải thích lỗi đồng bộ Google Sheet hoặc hướng dẫn làm giàu dữ liệu từ Kalodata sang Outreach.`;
    } else {
      greetingText = `Xin chào ${currentUser.name}! Tôi là **Trợ lý AI** – Trợ lý AI đồng hành quản lý KOC/KOL cho **${activeCompany.name}**.\n\nTôi có thể giúp bạn kiểm tra danh sách KOC cần follow-up, rà soát mã vận đơn, cảnh báo lịch Air và tóm tắt tiến độ chiến dịch.`;
    }

    const savedMessages = aiChatHistoryStore?.load(historyKey) || [];
    setMessages(savedMessages.length ? savedMessages as ChatMessage[] : [
      {
        id: 'msg-welcome',
        sender: 'assistant',
        text: cleanCopilotText(greetingText),
        timestamp: 'Vừa xong',
        suggestions: getContextPrompts().slice(0, 4)
      }
    ]);

    if (initialPrompt) {
      handleSend(initialPrompt);
    }
  }, [isOpen, context.type, context.creator?.id, context.campaign?.id, historyKey]);

  useEffect(() => {
    if (isOpen && messages.length) aiChatHistoryStore?.save(historyKey, messages);
  }, [historyKey, isOpen, messages]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Mock responses logic
  const generateMockReply = (query: string): string => {
    const q = query.toLowerCase().trim();

    // 1. Follow-up
    if (q.includes('follow-up') || q.includes('chưa liên hệ') || q.includes('chưa phản hồi') || q.includes('ai cần follow')) {
      return `Hiện tại hệ thống ghi nhận **18 creator** đã gửi lời mời nhưng chưa phản hồi quá 48 giờ tại chiến dịch **Travel Creator September**:\n\n• **Linh Châu** (@linh.chaau) – Đã gửi tin nhắn Zalo 3 ngày trước, đề xuất nhắn lại vào khung giờ 19:00–21:00.\n• **Nam Trần** (@mnam.travels) – Đã liên hệ qua TikTok, đề xuất gửi combo mẫu.\n• **Hoàng Trekking** (@viet.hoanggg) – Đã xem tin nhưng chưa chốt kịch bản.\n\n👉 Bạn có thể vào tab **Outreach** hoặc mở **Follow-up Agent** để duyệt tin nhắn nhắc nhở.`;
    }

    // 2. Booking target / thiếu bao nhiêu
    if (q.includes('thiếu') || q.includes('bao nhiêu creator') || q.includes('đủ booking') || q.includes('mục tiêu')) {
      return `Chiến dịch **Travel Creator September - STARGO GARDIS** có mục tiêu: **50 creators**.\n\n📊 Tiến độ hiện tại:\n• **Accepted:** 42 creators (**84%**)\n• **Còn thiếu:** **8 creators** để cán mốc chỉ tiêu.\n• **Qualified tiềm năng:** Đang có 185 KOC sẵn sàng trong danh sách đề xuất.\n\n💡 Đề xuất: Bạn có thể chạy **Creator Discovery Agent** để tự động lọc thêm 8 creator có điểm AI Fit > 85% lấp đầy chỗ trống.`;
    }

    // 3. Creator đã từng hợp tác
    if (q.includes('từng hợp tác') || q.includes('nhiều lần') || q.includes('lịch sử hợp tác')) {
      return `Dưới đây là các creator có lịch sử hợp tác thân thiết & hiệu quả nhất với thương hiệu:\n\n1. ⭐ **Tuấn Phượt Bụi** (@tuanphuotbui) – Đã hợp tác **3 chiến dịch** trước đó. Đánh giá 5.0/5. Video kiểm tra độ bền balo đợt trước đạt 450K view, chuyển đổi đơn hàng rất cao.\n2. ⭐ **Hiền Daily** (@hienn.daily) – Đã hoàn thành **2 chiến dịch**, hình ảnh vali sang xịn, lượng người xem nữ 22-30 tuổi cực lớn.\n3. ⭐ **Linh Châu** (@linh.chaau) – Đang trao đổi tái hợp tác mùa thu 2026.\n\n💡 Nên ưu tiên gửi lời mời các KOC này vì họ đã hiểu rõ sản phẩm và không mất thời gian onboarding!`;
    }

    // 4. Vận đơn / tracking
    if (q.includes('vận đơn') || q.includes('tracking') || q.includes('gửi mẫu') || q.includes('chưa có tracking')) {
      return `Có **7 creator** đã bấm Đồng ý (Accepted) nhưng kho fulfillment chưa đồng bộ mã vận đơn:\n\n1. **Khánh Linh** (@khanhlinh.review) – J&T Express (Đang đóng gói)\n2. **Ngọc Mai** (@ngocmai.lifestyle) – Chờ xuất kho\n3. **Huy Balo** (@huy.balo) – Thiếu số điện thoại phụ\n4. **An Nhiên** (@annhien.life) – Đang xác nhận địa chỉ nhận hàng\n\n👉 Bạn có thể mở **Shipping Data Agent** trong mục AI Agents để gửi thông báo tự động cho bộ phận kho!`;
    }

    // 5. Chờ Air / quá ngày Air
    if (q.includes('chờ air') || q.includes('quá ngày air') || q.includes('chưa air') || q.includes('chưa đăng bài') || q.includes('trễ')) {
      return `Báo cáo tiến độ đăng bài (Air Schedule):\n\n⚠️ **1 KOC trễ hạn Air nghiêm trọng:**\n• **Nam Trần** (@mnam.travels) – Lịch Air dự kiến là **20/09/2026** (Đã trễ 4 ngày, chưa cập nhật link video).\n\n📅 **KOC đang trong lịch chờ Air tuần này:**\n• **Linh Châu** (@linh.chaau) – Dự kiến Air ngày **25/09/2026** (Video demo đã gửi).\n• **Khánh Vy** (@khanhvy.travel) – Dự kiến Air ngày **28/09/2026**.\n\n👉 Hãy vào chi tiết KOC để dùng nút **"Cập nhật bài đã Air"** khi KOC gửi link video chính thức!`;
    }

    // 6. Creator Fit > 80 / Phù hợp nhất
    if (q.includes('ai fit') || q.includes('phù hợp nhất') || q.includes('creator travel') || q.includes('điểm fit')) {
      return `Top Creator ngành **Travel** có điểm tương thích AI Fit > 80%:\n\n1. 🏆 **Tuấn Phượt Bụi** – **AI Fit: 96%** | GMV: ₫280M\n• Thế mạnh: Review thực tế, thử nghiệm balo dưới mưa bão, tỷ lệ thảo luận cao.\n\n2. 🥈 **Linh Châu** – **AI Fit: 92%** | GMV: ₫210M\n• Thế mạnh: Nội dung du lịch trải nghiệm, thẩm mỹ cao, phù hợp giới trẻ văn phòng.\n\n3. 🥉 **Hiền Daily** – **AI Fit: 85%** | GMV: ₫320M\n• Thế mạnh: OOTD sân bay, vali thời trang cao cấp.\n\n4. **Việt Hoàng** – **AI Fit: 82%** | GMV: ₫165M\n• Đang nhận mẫu thử trải nghiệm.`;
    }

    // 7. Context Creator Detail Specific Questions
    if (context.type === 'creator' && context.creator) {
      const c = context.creator;
      if (q.includes('sản phẩm nào') || q.includes('phù hợp sản phẩm')) {
        return `Dựa trên phân tích nội dung của **@${c.username}**, KOC này phù hợp nhất với:\n\n• **Dòng Balo Du Lịch STARGO GARDIS 35L** (Phù hợp 94%): Nhờ phong cách đi phượt và di chuyển thực tế.\n• **Túi phụ kiện du lịch chống nước** (Phù hợp 88%).\n\nKhông nên book cho dòng sản phẩm túi xách công sở nữ truyền thống vì lệch tệp khán giả.`;
      }
      if (q.includes('có nên book') || q.includes('book lại')) {
        return `Đánh giá đề xuất booking cho **@${c.username}**:\n\n✅ **NÊN BOOK NGAY**.\n• Tỷ lệ tương tác: **${c.metrics.engagementRate}%** (cao hơn 30% so với mặt bằng chung).\n• Tệp khán giả: 74% trong độ tuổi 22–32, có khả năng chi trả tốt.\n• Lưu ý: KOC phản hồi tin nhắn vào buổi tối từ 19:00 - 21:00, nên gửi combo sản phẩm trước ít nhất 7 ngày.`;
      }
      if (q.includes('outreach') || q.includes('tin nhắn')) {
        return `Kịch bản tiếp cận đề xuất cho **${c.fullName}**:\n\n"Chào ${c.fullName}, team STARGO rất thích phong cách du lịch chân thực của bạn. Sắp tới bên mình có chiến dịch trải nghiệm Balo Trekking chống nước chuyên dụng, tặng trọn bộ sản phẩm + hoa hồng 15% độc quyền. Bạn xem qua kịch bản tại đây nhé: [Link demo]"\n\n👉 Bạn có thể chỉnh sửa và duyệt gửi trong tab **AI Outreach Generator** của KOC này!`;
      }
    }

    // 8. Tóm tắt campaign
    if (q.includes('tóm tắt campaign') || q.includes('tổng kết') || q.includes('tiến độ')) {
      return `Tóm tắt chiến dịch **Travel Creator September - STARGO GARDIS**:\n\n• **Trạng thái:** Đang chạy (Active)\n• **Mục tiêu:** 50 Creators\n• **Tiếp cận:** 120 Contacted | 68 Replied (35% reply rate)\n• **Accepted:** 42 Creators (84% tiến độ target)\n• **Mẫu đã gửi:** 31 bộ\n• **Bài đã Air:** 18 bài\n• **Tỷ lệ hoàn thành mục tiêu:** 84% – Rất khả quan để về đích trước 30/09!`;
    }

    // 9. Data Hub & Two-Way Sync Specific Questions
    if (q.includes('trùng id') || q.includes('duplicate')) {
      return `Trong đợt rà soát dữ liệu gần nhất, hệ thống ghi nhận:\n\n• **18 Creator ID đã tồn tại** trong cơ sở dữ liệu (ví dụ @linh.chaau, @namtravels).\n• Tùy chọn khuyến nghị: **"Update existing creator"** để giữ nguyên lịch sử hợp tác và chỉ cập nhật thêm GMV 30D, mã vận đơn và ngày Air mới nhất.\n• Dữ liệu mới đã sẵn sàng để gửi sang Outreach Queue!`;
    }
    if (q.includes('two-way') || q.includes('đồng bộ 2 chiều')) {
      return `Kiến trúc **Two-Way Sync** hoạt động như sau:\n\n1. **Sheet ➔ App (Inbound):** Đọc thông tin KOC, GMV 30 ngày từ TikTok Shop, Báo giá, Sản phẩm đăng ký, Mã vận đơn bưu cục và Lịch Air dự kiến.\n2. **App ➔ Sheet (Outbound):** Tự động ghi ngược lại Booking Status, Ngày liên hệ thực tế, Trạng thái phản hồi (Interested/Accepted/Rejected), Link video Air thực tế và Code Ads.\n\nNhờ vậy cả team nội bộ làm việc trên Sheet lẫn team Booking trên App đều có chung một nguồn dữ liệu duy nhất!`;
    }
    if (q.includes('lỗi sync') || q.includes('error') || q.includes('kiểm tra lỗi')) {
      return `Kiểm tra Sync Log gần nhất (24/09/2026 10:30):\n\n• **Nguồn:** Google Sheet (326 dòng)\n• **Cập nhật thành công:** 301 records\n• **Bỏ qua:** 17 records\n• **Lỗi phát hiện:** 8 records (chủ yếu do thiếu số điện thoại Zalo hoặc link profile TikTok không hợp lệ).\n\nBạn có thể vào tab **Kalodata Enrichment** để bổ sung thông tin cho các creator này!`;
    }
    if (q.includes('kalodata') || q.includes('enrich')) {
      return `Bộ lọc **Kalodata E-commerce Intelligence** đang liên kết 48 creator mẫu. Hệ thống đã bổ sung:\n\n• Doanh số GMV 30 ngày thực tế\n• Tỷ lệ tương tác (Engagement rate)\n• Phân loại Creator Type (Affiliate / Reviewer / Live Host)\n\nSau khi Enrich, bạn có thể bấm **"Tạo Outreach Queue"** để chuyển thẳng các KOC đã chọn sang luồng gửi tin tiếp cận!`;
    }

    // Fallback general intelligent answer
    return `Cảm ơn Xuân Huyền đã hỏi! Về nội dung **"${query}"**:\n\nTôi đã rà soát cơ sở dữ liệu thực tế của **${activeCompany.name}**. Các chỉ số creator và booking được lấy trực tiếp từ dữ liệu đã đồng bộ.\n\n💡 Bạn có muốn tôi thực hiện nhanh hành động nào sau đây?\n1. Lọc danh sách creator theo tiêu chí\n2. Mở **AI Agent Center** để tự động quét toàn bộ pipeline\n3. Soạn tin nhắn tiếp cận cho KOC tiềm năng`;
  };

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || inputQuery;
    if (!query.trim()) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: 'Vừa xong'
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setIsTyping(true);

    try {
      const creatorSummary = creators.slice(0, 100).map((creator) => ({
        handle: creator.username,
        name: creator.fullName,
        gmv30d: creator.metrics.gmv30DDisplay,
        followers: creator.metrics.followersDisplay,
        stage: creator.publishedContentUrl ? 'Đã đăng bài' : creator.status,
        kalodata: creator.kalodataSyncStatus || 'Chưa đồng bộ'
      }));
      const contextSummary = [
        `Workspace: ${activeCompany.name}`,
        `Màn hình: ${context.type}`,
        context.creator ? `Creator: @${context.creator.username} (${context.creator.fullName})` : '',
        context.campaign ? `Campaign: ${context.campaign.name}` : '',
        `Số creator đang có: ${creators.length}`,
        `Số campaign đang có: ${campaigns.length}`,
        `Dữ liệu creator thật (JSON): ${JSON.stringify(creatorSummary)}`,
        bookings.length ? `Số booking: ${bookings.length}. Chưa có mã vận đơn: ${bookings.filter((b) => !b.trackingCode?.trim()).length}. Đã Air: ${bookings.filter((b) => b.publishedContentUrl?.trim() || b.actualPostDate?.trim()).length}.` : '',
        bookings.length ? `Booking chưa có mã vận đơn (JSON): ${JSON.stringify(bookings.filter((b) => !b.trackingCode?.trim()).slice(0, 25).map((b) => ({ creator: b.creatorName || b.creatorId, product: b.productName, pic: b.ownerPic, campaign: b.campaignName })))}` : '',
        bookings.length ? `Việc đang tồn đọng, gấp nhất trước (JSON): ${JSON.stringify(buildBookingTasks(bookings, new Date()).filter((t) => !t.hidden).slice(0, 25).map((t) => ({ creator: t.creator, viec: t.title, tinhTrang: t.meta, uuTien: t.priority, pic: t.owner, product: t.product })))}` : ''
      ].filter(Boolean).join('\n');
      const response = await fetch('/api/booking-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, context: contextSummary })
      });
      const payload = await response.json();
      if (!response.ok || !payload.text) throw new Error(payload.message || 'Không thể nhận phản hồi AI.');
      const aiMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: cleanCopilotText(payload.text),
        timestamp: 'Vừa xong',
        suggestions: ['Tóm tắt campaign', 'Ai cần follow-up?', 'Ai chưa có tracking?']
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      setMessages((prev) => [...prev, {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: 'Mình chưa thể kết nối AI lúc này. Kiểm tra GEMINI_API_KEY và máy chủ ứng dụng rồi thử lại nhé.',
        timestamp: 'Vừa xong'
      }]);
      onShowToast?.('Trợ lý AI chưa kết nối', 'Không dùng dữ liệu mẫu. Vui lòng kiểm tra kết nối máy chủ AI.', 'error');
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopyMessage = (text: string) => {
    navigator.clipboard?.writeText(text);
    onShowToast?.('Đã sao chép nội dung!', undefined, 'success');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop overlay (subtle so user can still reference the background) */}
      <div
        className="fixed inset-0 bg-slate-900/25 backdrop-blur-[2px] transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Slide-in Drawer Container */}
      <aside className="relative z-50 w-full max-w-[420px] sm:max-w-[450px] bg-white h-full shadow-2xl flex flex-col border-l border-rose-100 animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-4 border-b border-rose-100/80 bg-gradient-to-r from-rose-50/90 via-purple-50/50 to-pink-50/80 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img src="/mascot/flo-bot.png" alt="Flo" width={353} height={360} draggable={false} className="h-14 w-14 shrink-0 select-none object-contain drop-shadow-[0_4px_6px_rgba(190,24,93,0.25)]" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                    Trợ lý AI
                  </h2>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100/80 text-rose-700 border border-rose-200/60">
                    AI Assistant
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Trợ lý AI hỗ trợ quản lý và booking creator
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 transition-colors cursor-pointer"
                title="Đóng trợ lý"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Context Pill Banner */}
          {context.type !== 'global' && (
            <div className="mt-2.5 px-2.5 py-1 rounded-lg bg-white/80 border border-rose-100/90 flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-slate-400">Đang tham chiếu:</span>
                <span className="font-semibold text-rose-700 truncate">
                  {context.type === 'creator' && context.creator
                    ? `@${context.creator.username} (${context.creator.fullName})`
                    : context.type === 'campaign' && context.campaign
                    ? context.campaign.name
                    : context.type === 'product'
                    ? 'Sản phẩm đang chọn'
                    : 'Workflow Outreach'}
                </span>
              </div>
              <span className="text-[10px] font-bold text-purple-600 shrink-0 ml-1">
                Context-aware
              </span>
            </div>
          )}

          {/* Navigation Tabs (Chat / Gợi ý / Lịch sử) */}
          <div className="flex items-center gap-1 mt-3 bg-white/60 p-1 rounded-xl border border-rose-100/70 text-xs">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'chat'
                  ? 'bg-white text-rose-700 font-semibold shadow-2xs border border-rose-100'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
            <button
              onClick={() => setActiveTab('suggestions')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'suggestions'
                  ? 'bg-white text-rose-700 font-semibold shadow-2xs border border-rose-100'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Gợi ý</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'history'
                  ? 'bg-white text-rose-700 font-semibold shadow-2xs border border-rose-100'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Lịch sử</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Chat Content */}
        {activeTab === 'chat' && (
          <>
            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40">
              {messages.map((msg) => {
                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 shadow-2xs ${
                        isUser
                          ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white'
                          : 'bg-white text-purple-600 border border-purple-200'
                      }`}
                    >
                      {isUser ? <User className="w-3.5 h-3.5" /> : <img src="/mascot/flo-bot.png" alt="" draggable={false} className="h-6 w-6 object-contain" />}
                    </div>

                    {/* Bubble */}
                    <div className={`max-w-[85%] space-y-1 ${isUser ? 'items-end' : 'items-start animate-in fade-in slide-in-from-bottom-2 duration-300'}`}>
                      <div className="flex items-center gap-1.5 px-1">
                        <span className="text-[10px] font-semibold text-slate-500">
                          {isUser ? currentUser.name : 'Trợ lý AI'}
                        </span>
                        <span className="text-[9px] text-slate-400">{msg.timestamp}</span>
                      </div>

                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isUser
                            ? 'bg-gradient-to-br from-rose-600 to-pink-600 text-white shadow-xs rounded-tr-xs'
                            : 'bg-white text-slate-800 border border-rose-100/90 shadow-2xs rounded-tl-xs'
                        }`}
                      >
                        {isUser ? <div className="whitespace-pre-line break-words">{msg.text}</div> : <RichReply text={msg.text} />}

                        {/* Copy helper button for assistant message */}
                        {!isUser && (
                          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-end gap-2 text-[10px] text-slate-400 animate-in fade-in duration-500">
                            <button
                              onClick={() => handleCopyMessage(cleanCopilotText(msg.text))}
                              className="hover:text-rose-600 flex items-center gap-1 transition-colors cursor-pointer"
                              title="Sao chép câu trả lời"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Sao chép</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Typing Indicator */}
              {isTyping && (
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-white text-purple-600 border border-purple-200 flex items-center justify-center shrink-0 shadow-2xs">
                    <img src="/mascot/flo-bot.png" alt="" draggable={false} className="h-6 w-6 object-contain copilot-bot-img" />
                  </div>
                  <div className="bg-white border border-rose-100/90 rounded-2xl rounded-tl-xs px-3.5 py-2.5 text-xs shadow-2xs flex items-center gap-1.5 text-slate-400">
                    <span>Trợ lý AI đang phân tích dữ liệu</span>
                    <span className="flex gap-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts Carousel */}
            <div className="px-3 py-2 bg-white border-t border-rose-100/70 shrink-0">
              <div className="text-[10px] font-semibold text-slate-400 mb-1.5 flex items-center gap-1">
                <Lightbulb className="w-3 h-3 text-amber-500" />
                <span>Gợi ý câu hỏi nhanh:</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {getContextPrompts().map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(prompt)}
                    className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-rose-50/70 hover:bg-rose-100 text-rose-800 border border-rose-200/60 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Bar */}
            <div className="p-3 bg-white border-t border-rose-100/80 shrink-0">
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Hỏi về creator, campaign, sản phẩm..."
                  className="w-full pl-3.5 pr-11 py-2.5 text-xs bg-slate-50 border border-rose-100/90 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 transition-all"
                />
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!inputQuery.trim() || isTyping}
                  className="absolute right-1.5 w-7 h-7 rounded-lg bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 disabled:opacity-40 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer"
                  title="Gửi câu hỏi"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5 px-1">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  <span>Dữ liệu nội bộ an toàn</span>
                </span>
                <span>Nhấn Enter để gửi</span>
              </div>
            </div>
          </>
        )}

        {/* Tab 2: Suggestions */}
        {activeTab === 'suggestions' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
            <div className="p-3 rounded-xl bg-white border border-rose-100 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-900">
                    18 Creator cần follow-up
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Các KOC này đã liên hệ quá 48h nhưng chưa phản hồi. Nên gửi kịch bản mẫu ngắn.
                  </p>
                  <button
                    onClick={() => {
                      setActiveTab('chat');
                      handleSend('Tìm creator cần follow-up');
                    }}
                    className="mt-2 text-[11px] font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Xem danh sách & soạn tin</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-amber-100 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-900">
                    7 Creator thiếu mã vận đơn
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    KOC đã Accepted nhưng kho chưa gửi mã bưu phẩm trải nghiệm.
                  </p>
                  <button
                    onClick={() => {
                      setActiveTab('chat');
                      handleSend('Creator chưa có vận đơn');
                    }}
                    className="mt-2 text-[11px] font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Kiểm tra danh sách</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-purple-100 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-900">
                    Bổ sung 8 Creator đạt Target
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Chiến dịch Stargo đạt 42/50 KOC. AI đề xuất 8 KOC điểm Fit &gt; 85%.
                  </p>
                  <button
                    onClick={() => {
                      setActiveTab('chat');
                      handleSend('Campaign này còn thiếu bao nhiêu creator?');
                    }}
                    className="mt-2 text-[11px] font-semibold text-purple-700 hover:text-purple-800 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Xem gợi ý KOC bù target</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: History */}
        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40 text-xs">
            <div className="mb-1 flex items-center justify-between">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Hội thoại đã lưu</div>
              {messages.length > 0 && <button onClick={() => { aiChatHistoryStore?.clear(historyKey); setMessages([]); }} className="text-[10px] font-semibold text-rose-600 hover:text-rose-700">Xóa lịch sử</button>}
            </div>
            {messages.filter((message) => message.sender === 'user').length ? messages.filter((message) => message.sender === 'user').slice().reverse().map((message) => (
              <button key={message.id} onClick={() => setActiveTab('chat')} className="w-full rounded-xl border border-rose-100 bg-white p-2.5 text-left shadow-2xs transition-colors hover:border-rose-200">
                <div className="line-clamp-2 font-semibold text-slate-800">{message.text}</div>
                <div className="mt-1 text-[10px] text-slate-400">{message.timestamp}</div>
              </button>
            )) : <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-[11px] text-slate-400">Chưa có câu hỏi nào trong ngữ cảnh này.</div>}
          </div>
        )}
      </aside>
    </div>
  );
};
