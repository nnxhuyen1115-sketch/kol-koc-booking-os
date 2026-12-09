import type { Campaign } from '../framework/core/campaign/model';
import type { SuggestionView } from './campaignCalendar';

/** Logic thuần cho màn chính "chọn tháng + sản phẩm" (không gọi mạng, test được). */

export interface MonthOption { value: string; label: string; events: string[] }

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Từ ngày 20 trở đi thì tháng hiện tại gần hết, mặc định sang tháng kế tiếp. */
export const defaultMonth = (today: Date): string =>
  monthKey(new Date(today.getFullYear(), today.getMonth() + (today.getDate() >= 20 ? 1 : 0), 1));

/** 12 tháng tính từ tháng hiện tại, kèm các mốc mùa vụ của công ty rơi vào tháng đó. */
export const monthOptions = (today: Date, calendar: SuggestionView[], months = 12): MonthOption[] =>
  Array.from({ length: months }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    const value = monthKey(d);
    return {
      value,
      label: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`,
      events: calendar.filter((s) => s.peakDate.startsWith(value)).sort((a, b) => a.peakDate.localeCompare(b.peakDate)).map((s) => s.name)
    };
  });

export interface Progress {
  approved: number;
  contacted: number;
  replied: number;
  confirmed: number;
  noResponse: number;
  overBudget: number;
  declined: number;
  needsHuman: number;
}

export const EMPTY_PROGRESS: Progress = { approved: 0, contacted: 0, replied: 0, confirmed: 0, noResponse: 0, overBudget: 0, declined: 0, needsHuman: 0 };

/** Một dòng "việc đang chờ bạn" cho thẻ campaign; null nếu không có gì cần làm. */
export const waitingFor = (c: Pick<Campaign, 'status'>, p: Progress, who: { isApprover: boolean; canWrite: boolean }): string | null => {
  switch (c.status) {
    case 'SUGGESTED':
      return who.isApprover ? 'Chờ bạn duyệt đề xuất' : 'Chờ người duyệt đề xuất';
    case 'APPROVED':
    case 'BRIEFING':
      return who.canWrite ? 'Cần trả lời vài câu brief' : 'Đang chờ brief';
    case 'RESEARCHING':
      return 'Đang tìm KOC';
    case 'LIST_REVIEW':
      return who.isApprover ? 'Chờ bạn duyệt danh sách KOC' : 'Chờ người duyệt danh sách';
    case 'BOOKING':
      return p.needsHuman > 0 ? `${p.needsHuman} phản hồi cần bạn xử lý` : null;
    default:
      return null;
  }
};

/** Số người đã drop (không trả lời + vượt ngân sách + từ chối). */
export const droppedCount = (p: Progress) => p.noResponse + p.overBudget + p.declined;
