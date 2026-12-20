import type { CampaignSuggestion } from '../framework/core/campaign/suggest';
import type { SeasonalEventConfig } from '../framework/core/config/tenantConfig';
import { tt } from '../i18n';

/**
 * Lịch gợi ý chiến dịch 12 tháng, dựng từ gợi ý của framework (lịch mùa vụ RIÊNG của công ty).
 * Thuần hàm để test được; không gọi mạng.
 */

export type SuggestionView = CampaignSuggestion & { alreadyCreated?: boolean };
export type Timing = 'now' | 'soon' | 'later';
export interface CalendarItem extends SuggestionView { timing: Timing; daysToStart: number }
export interface CalendarMonth { key: string; label: string; isCurrent: boolean; items: CalendarItem[] }

const DAY_MS = 86_400_000;
const utcDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const parseIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Bắt đầu booking từ hôm nay trở về trước → "now"; trong 30 ngày tới → "soon". */
export const timingOf = (s: CampaignSuggestion, today: Date): { timing: Timing; daysToStart: number } => {
  const daysToStart = Math.round((parseIso(s.period.start) - utcDay(today)) / DAY_MS);
  return { timing: daysToStart <= 0 ? 'now' : daysToStart <= 30 ? 'soon' : 'later', daysToStart };
};

/** Gợi ý cần bắt đầu booking trong `days` ngày tới (cột bên trái). */
export const startingWithin = <T extends CampaignSuggestion>(list: T[], today: Date, days: number) =>
  list.filter((s) => timingOf(s, today).daysToStart <= days);

/** 12 tháng tính từ tháng hiện tại; mỗi gợi ý xếp vào tháng của ngày cao điểm. */
export const buildCampaignCalendar = (suggestions: SuggestionView[], today: Date, months = 12): CalendarMonth[] => {
  const out: CalendarMonth[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({ key, label: tt(`Tháng ${d.getMonth() + 1}/${d.getFullYear()}`, `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`), isCurrent: i === 0, items: [] });
  }
  const byKey = new Map(out.map((m) => [m.key, m]));
  for (const s of [...suggestions].sort((a, b) => a.peakDate.localeCompare(b.peakDate))) {
    byKey.get(s.peakDate.slice(0, 7))?.items.push({ ...s, ...timingOf(s, today) });
  }
  return out;
};

/** Khóa ổn định cho mốc mới do người dùng thêm (không trùng mốc có sẵn). */
export const eventKeyFor = (name: string, month: number, day: number, taken: Set<string>) => {
  const base =
    name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || `moc-${month}-${day}`;
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}-${i}`;
  return key;
};

/** Kiểm tra một dòng trong bảng sửa lịch; trả về câu lỗi tiếng Việt hoặc null. */
export const validateEvent = (e: Pick<SeasonalEventConfig, 'name' | 'month' | 'day' | 'targetConfirmed' | 'leadDays'>): string | null => {
  if (!e.name.trim()) return tt('Thiếu tên mốc.', 'The event name is missing.');
  if (!Number.isInteger(e.month) || e.month < 1 || e.month > 12) return tt(`"${e.name}": tháng phải từ 1 đến 12.`, `"${e.name}": month must be 1–12.`);
  const maxDay = new Date(2024, e.month, 0).getDate();
  if (!Number.isInteger(e.day) || e.day < 1 || e.day > maxDay) return tt(`"${e.name}": ngày không hợp lệ cho tháng ${e.month}.`, `"${e.name}": invalid day for month ${e.month}.`);
  if (!Number.isInteger(e.targetConfirmed) || e.targetConfirmed < 1) return tt(`"${e.name}": số KOC cần đồng ý phải ≥ 1.`, `"${e.name}": the number of creators needed must be ≥ 1.`);
  if (!Number.isInteger(e.leadDays) || e.leadDays < 1 || e.leadDays > 180) return tt(`"${e.name}": số ngày chuẩn bị phải từ 1 đến 180.`, `"${e.name}": lead days must be 1–180.`);
  return null;
};
