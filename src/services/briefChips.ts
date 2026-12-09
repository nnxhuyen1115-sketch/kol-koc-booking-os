import type { BriefQuestionConfig } from '../framework/core/config/tenantConfig';
import { formatVnd } from '../framework/core/campaign/brief';

/** Gợi ý bấm-chọn cho từng câu brief (thuần, test được). Luôn kèm ô gõ tay ở giao diện. */

export interface ChipContext { category?: string | null; budgetPerKolVnd?: number | null; productName?: string | null }

const COLLAB = ['hoa hồng', 'có phí', 'gửi sản phẩm', 'hoa hồng, gửi sản phẩm'];

const unique = (xs: string[]) => [...new Set(xs.filter(Boolean))];

export const chipsFor = (q: BriefQuestionConfig, ctx: ChipContext = {}): string[] => {
  if (q.id === 'products') return unique([ctx.productName ?? '']);
  switch (q.field ?? q.kind) {
    case 'ageRange':
      return ['18-24', '18-30', '25-35', '30-45'];
    case 'gmvMin':
    case 'gmv':
      return ['20tr', '50tr', '100tr', '300tr'];
    case 'gmvWindowDays':
    case 'days':
      return ['7', '30', '60', '90'];
    case 'category':
      return unique([ctx.category ?? '']);
    case 'budgetPerKolMax':
    case 'money': {
      const b = ctx.budgetPerKolVnd;
      return b && b > 0 ? unique([0.5, 1, 1.5, 2].map((m) => formatVnd(Math.round((b * m) / 50_000) * 50_000))) : ['500k', '1tr', '3tr', '5tr'];
    }
    case 'collaborationTypes':
    case 'collaboration':
      return COLLAB;
    default:
      return [];
  }
};

/** Câu cần hỏi: chưa có câu trả lời (câu đã điền sẵn chỉ hiện ở phần tóm tắt để sửa). */
export const pendingQuestionIds = (questions: BriefQuestionConfig[], answers: Record<string, string>): string[] =>
  questions.filter((q) => !(answers[q.id] ?? '').trim()).map((q) => q.id);
