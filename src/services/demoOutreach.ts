import type { ActivityLogItem, Campaign, Creator, MessageStatus, ContactQueueStatus, OutreachMessageItem, OutreachQueueItem } from '../types';

type Channel = 'Zalo' | 'TikTok' | 'Email' | 'Instagram';
const CHANNELS: Channel[] = ['Zalo', 'TikTok', 'Email', 'Zalo', 'TikTok', 'Instagram'];
const PRODUCTS = ['Balo laptop chống sốc Urban Go', 'Ví da Slim Wallet', 'Túi đeo chéo Mini Daily', 'Vali kéo Cabin Air 20"'];
// Mỗi dòng: trạng thái tin nhắn, trạng thái liên hệ, mức cá nhân hóa, số ngày trước
const STEPS: Array<[MessageStatus, ContactQueueStatus, 'Thấp' | 'Vừa' | 'Cao', number]> = [
  ['Đã gửi', 'Đã phản hồi', 'Cao', 5], ['Đã gửi', 'Cần Follow-up', 'Vừa', 4], ['Đã gửi', 'Contacted', 'Cao', 2], ['Đã duyệt', 'Ready to Contact', 'Cao', 0],
  ['Đã tạo', 'Chưa liên hệ', 'Vừa', 0], ['Đã gửi', 'Đã phản hồi', 'Cao', 6], ['Đã duyệt', 'Ready to Contact', 'Vừa', 0], ['Đã tạo', 'Chưa liên hệ', 'Cao', 0],
  ['Đã gửi', 'Cần Follow-up', 'Thấp', 3], ['Đã gửi', 'Contacted', 'Vừa', 1], ['Đã tạo', 'Chưa liên hệ', 'Vừa', 0], ['Đã duyệt', 'Ready to Contact', 'Cao', 0],
  ['Đã gửi', 'Đã phản hồi', 'Vừa', 7], ['Chưa tạo', 'Chưa liên hệ', 'Thấp', 0]
];
const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const handle = (c: Creator) => c.username.replace(/^@/, '');

export const buildDemoOutreach = (creators: Creator[], campaigns: Campaign[], company: { id: string; name: string }, userName: string) => {
  const pool = creators.slice(0, STEPS.length);
  const camps = campaigns.length ? campaigns : [{ id: 'demo-camp', name: 'Chiến dịch demo' } as Campaign];
  const queue: OutreachQueueItem[] = [];
  const messages: OutreachMessageItem[] = [];
  const logs: ActivityLogItem[] = [];
  pool.forEach((c, i) => {
    const [messageStatus, contactStatus, level, ago] = STEPS[i % STEPS.length];
    const channel = CHANNELS[i % CHANNELS.length];
    const camp = camps[i % camps.length];
    const product = PRODUCTS[i % PRODUCTS.length];
    const text = messageStatus === 'Chưa tạo' ? '' : `Chào ${c.fullName}, bên mình là ${company.name}. Mình thấy nội dung ${c.niche || 'lifestyle'} của bạn rất hợp với ${product}, bạn có muốn nhận sản phẩm dùng thử và cùng hợp tác trong chiến dịch "${camp.name}" không ạ?`;
    const sent = messageStatus === 'Đã gửi';
    const id = `demo-q-${i + 1}`;
    queue.push({
      id, creatorId: c.id, creatorName: c.fullName, creatorUsername: c.username, creatorAvatar: c.avatar, creatorNiche: c.niche, creatorCategory: c.category,
      companyId: company.id, companyName: company.name, campaignId: camp.id, campaignName: camp.name, productName: product, productPrice: 189000 + (i % 4) * 60000,
      compensationType: i % 3 === 0 ? 'Hoa hồng' : i % 3 === 1 ? 'Sample + Hoa hồng' : 'Booking fee', commissionRate: 10 + (i % 4) * 2, bookingFee: i % 3 === 2 ? 1500000 : undefined,
      channel, availableChannels: ['Zalo', 'TikTok', 'Email'], contactInfo: { zalo: `09${(10000000 + i * 7311).toString().slice(0, 8)}`, tiktok: c.username, email: `${handle(c)}@mail.com` }, hasContact: true,
      messageStatus, contactStatus, originalTemplate: 'Mẫu mời hợp tác KOC', originalMessage: text, personalizedMessage: text, aiMessage: text, personalizationLevel: level,
      approved: messageStatus === 'Đã duyệt' || sent, approvedBy: messageStatus === 'Đã duyệt' || sent ? userName : undefined, approvedAt: messageStatus === 'Đã duyệt' || sent ? day(ago) : undefined,
      sentAt: sent ? day(ago) : undefined, sentBy: sent ? userName : undefined,
      followUpDays: contactStatus === 'Cần Follow-up' ? '3' : undefined, followUpDueDate: contactStatus === 'Cần Follow-up' ? day(-1) : undefined,
      note: contactStatus === 'Đã phản hồi' ? 'Creator quan tâm, đang hỏi thêm về hoa hồng.' : undefined
    } as OutreachQueueItem);
    if (messageStatus !== 'Chưa tạo') {
      messages.push({
        id: `demo-m-${i + 1}`, creatorId: c.id, creatorName: c.fullName, creatorUsername: c.username, creatorAvatar: c.avatar, companyId: company.id, campaignId: camp.id, campaignName: camp.name,
        channel: channel === 'Instagram' ? 'Email' : channel, content: text, lastContact: day(ago),
        status: contactStatus === 'Đã phản hồi' ? 'replied' : contactStatus === 'Cần Follow-up' ? 'follow_up_needed' : sent ? 'sent' : 'ready_to_send'
      });
    }
    if (sent) logs.push({ id: `demo-l-${i + 1}`, creatorId: c.id, creatorName: c.fullName, userName, channel, action: 'Đã gửi tin nhắn tiếp cận', timestamp: day(ago), campaignName: camp.name, productName: product });
    if (contactStatus === 'Đã phản hồi') logs.push({ id: `demo-r-${i + 1}`, creatorId: c.id, creatorName: c.fullName, userName, channel, action: 'Creator đã phản hồi', timestamp: day(Math.max(0, ago - 1)), campaignName: camp.name, productName: product });
  });
  logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return { queue, messages, logs };
};
