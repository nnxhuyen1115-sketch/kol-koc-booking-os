import type { Candidate } from '../framework/core/schema';
import type { ChannelBlockKind } from '../framework/core/campaign/model';
import { tt } from '../i18n';

/** Gom ứng viên đã duyệt thành các cột trạng thái cho màn theo dõi booking (thuần, test được). */

export type BoardKey = 'contacted' | 'replied' | 'confirmed' | 'no_response' | 'over_budget' | 'declined';
export interface BoardColumn<T> { key: BoardKey; label: string; group: 'main' | 'drop'; items: T[] }

const columnsNow = (): Array<{ key: BoardKey; label: string; group: 'main' | 'drop' }> => [
  { key: 'contacted', label: tt('Đã liên hệ', 'Contacted'), group: 'main' },
  { key: 'replied', label: tt('Đã phản hồi', 'Replied'), group: 'main' },
  { key: 'confirmed', label: tt('Đồng ý', 'Agreed'), group: 'main' },
  { key: 'no_response', label: tt('Không trả lời', 'No response'), group: 'drop' },
  { key: 'over_budget', label: tt('Vượt ngân sách', 'Over budget'), group: 'drop' },
  { key: 'declined', label: tt('Từ chối', 'Declined'), group: 'drop' }
];

export const buildBoard = <T extends Pick<Candidate, 'status'>>(candidates: T[]): { columns: Array<BoardColumn<T>>; waiting: number; dropped: number } => {
  const columns = columnsNow().map((c) => ({ ...c, items: candidates.filter((x) => x.status === c.key) }));
  return {
    columns,
    waiting: candidates.filter((x) => x.status === 'pending').length,
    dropped: columns.filter((c) => c.group === 'drop').reduce((n, c) => n + c.items.length, 0)
  };
};

/** Lời nhắc thân thiện khi một kênh bị dừng (không lộ chi tiết kỹ thuật). */
export const blockMessage = (channelName: string, kind: ChannelBlockKind): string =>
  kind === 'session'
    ? tt(`Cần đăng nhập lại ${channelName}. Agent đã dừng gửi trên kênh này và không tự đăng nhập.`, `Sign in to ${channelName} again. The agent stopped sending on this channel and will not sign in by itself.`)
    : kind === 'restricted'
      ? tt(`${channelName} đang hạn chế gửi tin. Agent đã dừng kênh này để tránh bị khóa tài khoản.`, `${channelName} is restricting messages. The agent stopped this channel to avoid an account lock.`)
      : tt(`${channelName} đang gặp lỗi liên tục nên agent tạm dừng kênh này.`, `${channelName} keeps failing, so the agent paused this channel.`);
