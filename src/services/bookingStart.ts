import type { Campaign } from '../framework/core/campaign/model';
import type { SuggestionView } from './campaignCalendar';
import { tt } from '../i18n';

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
      label: tt(`Tháng ${d.getMonth() + 1}/${d.getFullYear()}`, `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`),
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
      return who.isApprover ? tt('Chờ bạn duyệt đề xuất', 'Waiting for your approval') : tt('Chờ người duyệt đề xuất', 'Waiting for an approver');
    case 'APPROVED':
    case 'BRIEFING':
      return who.canWrite ? tt('Cần trả lời vài câu brief', 'A few brief questions need answers') : tt('Đang chờ brief', 'Waiting for the brief');
    case 'RESEARCHING':
      return tt('Đang tìm KOC', 'Finding creators');
    case 'LIST_REVIEW':
      return who.isApprover ? tt('Chờ bạn duyệt danh sách KOC', 'Waiting for your approval of the creator list') : tt('Chờ người duyệt danh sách', 'Waiting for an approver');
    case 'BOOKING':
      return p.needsHuman > 0 ? tt(`${p.needsHuman} phản hồi cần bạn xử lý`, `${p.needsHuman} replies need your attention`) : null;
    default:
      return null;
  }
};

/** Số người đã drop (không trả lời + vượt ngân sách + từ chối). */
export const droppedCount = (p: Progress) => p.noResponse + p.overBudget + p.declined;
