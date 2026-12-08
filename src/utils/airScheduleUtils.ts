import { Creator, Campaign, CreatorStatus } from '../types';

export interface WeeklyAirItem {
  week: string; // 'T1', 'T2', etc.
  label: string; // 'Tuần 1', 'Tuần 2', etc.
  posts: number; // Strictly actual posts with actualPostDate != null
  gmv?: number;
}

/**
 * Parses date string in either DD/MM/YYYY or YYYY-MM-DD format
 */
export function parseDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  // DD/MM/YYYY
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
        return new Date(y, m, d);
      }
    }
  }

  // YYYY-MM-DD
  if (trimmed.includes('-')) {
    const parts = trimmed.split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
        return new Date(y, m, d);
      }
    }
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Formats a Date object or string to DD/MM/YYYY
 */
export function formatDateToDisplay(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? parseDate(date) : date;
  if (!d) return typeof date === 'string' ? date : '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Formats a Date object or DD/MM/YYYY string to YYYY-MM-DD for input[type="date"]
 */
export function formatDateToInput(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = parseDate(dateStr);
  if (!d) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${year}-${month}-${day}`;
}

/**
 * Calculates which week of the campaign an actual post date belongs to (1-indexed).
 * Example:
 * Campaign Start: 01/09/2026
 * Actual Post: 23/09/2026 -> 22 days diff -> Week 4 (Tuần 4)
 */
export function getCampaignWeek(actualDateStr: string, campaignStartDateStr?: string): {
  weekNumber: number;
  weekKey: string;
  weekLabel: string;
} {
  const actualDate = parseDate(actualDateStr);
  if (!actualDate) {
    return { weekNumber: 1, weekKey: 'T1', weekLabel: 'Tuần 1' };
  }

  // Default to September 1, 2026 if campaign start date is not provided
  const startDate = parseDate(campaignStartDateStr) || new Date(2026, 8, 1);
  const diffTime = actualDate.getTime() - startDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  let weekNumber = 1;
  if (diffDays >= 0) {
    weekNumber = Math.min(8, Math.floor(diffDays / 7) + 1);
  }

  return {
    weekNumber,
    weekKey: `T${weekNumber}`,
    weekLabel: `Tuần ${weekNumber}`
  };
}

/**
 * Calculates weekly air data strictly from records with actualPostDate != null.
 * Planned Post Date, Booking Date, Contact Date, Shipping Date are NEVER used.
 */
export function calculateWeeklyAirData(
  creators: Creator[] = [],
  campaign?: Campaign
): {
  weeklyData: WeeklyAirItem[];
  totalAirPosts: number;
  hasData: boolean;
} {
  // Initialize standard 8 campaign weeks with 0 posts
  const weeks: WeeklyAirItem[] = [
    { week: 'T1', label: 'Tuần 1', posts: 0 },
    { week: 'T2', label: 'Tuần 2', posts: 0 },
    { week: 'T3', label: 'Tuần 3', posts: 0 },
    { week: 'T4', label: 'Tuần 4', posts: 0 },
    { week: 'T5', label: 'Tuần 5', posts: 0 },
    { week: 'T6', label: 'Tuần 6', posts: 0 },
    { week: 'T7', label: 'Tuần 7', posts: 0 },
    { week: 'T8', label: 'Tuần 8', posts: 0 },
  ];

  // Filter creators for the specific campaign if provided
  const relevantCreators = campaign
    ? creators.filter((c) => !c.campaignId || c.campaignId === campaign.id)
    : creators;

  // STRICT RULE: Only count creators with actualPostDate != null
  const airedRecords = relevantCreators.filter((c) => {
    const actualDate = c.actualPostDate || c.contentTracking?.actualAirDate;
    return Boolean(actualDate && actualDate.trim() !== '');
  });

  const campaignStartDate = campaign?.startDate || '01/09/2026';

  for (const creator of airedRecords) {
    const actualDate = creator.actualPostDate || creator.contentTracking?.actualAirDate;
    if (actualDate) {
      const { weekNumber } = getCampaignWeek(actualDate, campaignStartDate);
      const weekIndex = Math.max(0, Math.min(7, weekNumber - 1));
      weeks[weekIndex].posts += 1;
    }
  }

  const totalAirPosts = airedRecords.length;

  return {
    weeklyData: weeks,
    totalAirPosts,
    hasData: totalAirPosts > 0
  };
}

/**
 * Checks air status against current simulated date (23/09/2026)
 */
export function getCreatorAirScheduleStatus(
  creator: Creator,
  referenceDateStr = '2026-09-23'
): {
  status: CreatorStatus;
  label: string;
  isAired: boolean;
  isLate: boolean;
  daysLate?: number;
  plannedPostDate?: string;
  actualPostDate?: string;
} {
  const actualDate = creator.actualPostDate || creator.contentTracking?.actualAirDate;
  const plannedDateStr = creator.plannedPostDate || creator.contentTracking?.expectedAirDate || creator.contentTracking?.scheduledAirDate;

  // 1. If actual post date exists -> Aired
  if (actualDate && actualDate.trim() !== '') {
    return {
      status: 'posted',
      label: 'Đã đăng bài',
      isAired: true,
      isLate: false,
      plannedPostDate: plannedDateStr,
      actualPostDate: actualDate
    };
  }

  // 2. If planned post date exists -> Check deadline
  if (plannedDateStr && plannedDateStr.trim() !== '') {
    const plannedDate = parseDate(plannedDateStr);
    const refDate = parseDate(referenceDateStr) || new Date(2026, 8, 23);
    if (plannedDate) {
      const diffTime = refDate.getTime() - plannedDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays > 0) {
        return {
          status: 'late_air',
          label: `Trễ lịch Air (${diffDays} ngày)`,
          isAired: false,
          isLate: true,
          daysLate: diffDays,
          plannedPostDate: plannedDateStr
        };
      }
      return {
        status: 'waiting_air',
        label: 'Chờ Air',
        isAired: false,
        isLate: false,
        plannedPostDate: plannedDateStr
      };
    }
  }

  // 3. Fallback
  return {
    status: creator.status === 'posted' ? 'waiting_air' : creator.status,
    label: 'Chờ Air',
    isAired: false,
    isLate: false
  };
}
