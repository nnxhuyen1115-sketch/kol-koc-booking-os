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
    const matchesText = (c: Creator) => {
      const hay = fold([c.displayName, c.handle ?? '', ...c.categories].join(' '));
      // Danh sách không ghi ngành thì không loại (công ty thường nhập KOC đúng ngành của mình).
      if (cat && c.categories.length && !c.categories.some((x) => fold(x).includes(cat) || cat.includes(fold(x)))) return false;
      return !words.length || words.some((w) => hay.includes(w)) || Boolean(cat);
    };
    const creators = all
      .filter(matchesText)
      .filter((c) => q.followersMin == null || c.metrics.followers == null || c.metrics.followers >= q.followersMin)
      .slice(0, q.limit);
    ctx.log.info('internal-list search', { total: all.length, returned: creators.length });
    return { creators, unsupportedFilters: ['gmvMin', 'engagementMin', 'ageRange'] };
  }
});
