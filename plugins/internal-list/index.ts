import type { PluginContext, ResearchProvider, ResearchQuery } from '../../src/framework/core/plugins/types';
import type { Creator } from '../../src/framework/core/schema';

/**
 * Nguồn research "Danh sách KOC của công ty": đọc danh sách mà chính tenant đã nhập (bảng tính/CSV).
 * Không cần API key, không gọi ra ngoài. Dữ liệu lấy theo ctx.tenantId nên không lẫn giữa các công ty.
 */
export const createInternalListProvider = (opts: { load: (tenantId: string) => Creator[] }): ResearchProvider => ({
  id: 'internal-list',
  kind: 'research',
  displayName: 'Danh sách KOC của công ty',
  async search(ctx: PluginContext, q: ResearchQuery) {
    const exclude = new Set(q.excludeExternalIds);
    const fold = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const cat = q.category ? fold(q.category) : null;
    const words = q.keywords.map(fold).filter(Boolean);
    const all = opts.load(ctx.tenantId).filter((c) => !exclude.has(c.externalId));
    const catMatch = (c: Creator) => !cat || !c.categories.length || c.categories.some((x) => fold(x).includes(cat) || cat.includes(fold(x)));
    const wordMatch = (c: Creator) => {
      if (!words.length) return true;
      const hay = fold([c.displayName, c.handle ?? '', ...c.categories].join(' '));
      return words.some((w) => hay.includes(w)) || Boolean(cat);
    };
    // Ngành chỉ để ưu tiên: nếu không ai khớp tên ngành (vd brief "Balo", danh sách ghi "Hành lý & Túi du lịch")
    // thì giữ nguyên cả danh sách, vì công ty tự nhập danh sách này đúng cho việc booking.
    const byCategory = all.filter(catMatch);
    const pool = byCategory.length ? byCategory : all;
    const creators = pool
      .filter(wordMatch)
      .filter((c) => q.followersMin == null || c.metrics.followers == null || c.metrics.followers >= q.followersMin)
      .slice(0, q.limit);
    ctx.log.info('internal-list search', { total: all.length, returned: creators.length });
    return { creators, unsupportedFilters: ['gmvMin', 'engagementMin', 'ageRange'] };
  }
});
