import type { Candidate } from '../framework/core/schema';
import type { ChannelBlockKind } from '../framework/core/campaign/model';

/** Gom ứng viên đã duyệt thành các cột trạng thái cho màn theo dõi booking (thuần, test được). */

export type BoardKey = 'contacted' | 'replied' | 'confirmed' | 'no_response' | 'over_budget' | 'declined';
export interface BoardColumn<T> { key: BoardKey; label: string; group: 'main' | 'drop'; items: T[] }

const COLUMNS: Array<{ key: BoardKey; label: string; group: 'main' | 'drop' }> = [
  { key: 'contacted', label: 'Đã liên hệ', group: 'main' },
  { key: 'replied', label: 'Đã phản hồi', group: 'main' },
  { key: 'confirmed', label: 'Đồng ý', group: 'main' },
  { key: 'no_response', label: 'Không trả lời', group: 'drop' },
  { key: 'over_budget', label: 'Vượt ngân sách', group: 'drop' },
  { key: 'declined', label: 'Từ chối', group: 'drop' }
];

export const buildBoard = <T extends Pick<Candidate, 'status'>>(candidates: T[]): { columns: Array<BoardColumn<T>>; waiting: number; dropped: number } => {
  const columns = COLUMNS.map((c) => ({ ...c, items: candidates.filter((x) => x.status === c.key) }));
  return {
    columns,
    waiting: candidates.filter((x) => x.status === 'pending').length,
    dropped: columns.filter((c) => c.group === 'drop').reduce((n, c) => n + c.items.length, 0)
  };
};

/** Lời nhắc thân thiện khi một kênh bị dừng (không lộ chi tiết kỹ thuật). */
export const blockMessage = (channelName: string, kind: ChannelBlockKind): string =>
  kind === 'session'
    ? `Cần đăng nhập lại ${channelName}. Agent đã dừng gửi trên kênh này và không tự đăng nhập.`
    : kind === 'restricted'
      ? `${channelName} đang hạn chế gửi tin. Agent đã dừng kênh này để tránh bị khóa tài khoản.`
      : `${channelName} đang gặp lỗi liên tục nên agent tạm dừng kênh này.`;
