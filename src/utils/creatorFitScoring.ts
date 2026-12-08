import { Creator } from '../types';

export const scoreCreatorForSakos = (creator: Creator): { score: number | null; label: string; components: Record<string, number> } => {
  const gmv = creator.kalodataMetrics?.revenue30d == null ? null : Number(creator.kalodataMetrics.revenue30d);
  const followers = creator.kalodataMetrics?.followers == null ? null : Number(creator.kalodataMetrics.followers);
  const engagement = creator.kalodataMetrics?.engagement == null ? null : Number(creator.kalodataMetrics.engagement);
  const niche = `${creator.niche || ''} ${creator.category || ''}`.toLowerCase();
  const category = niche ? (/(travel|outdoor|lifestyle|fashion|accessor|review|unbox)/.test(niche) ? 30 : /(daily|family|home)/.test(niche) ? 18 : 8) : null;
  const components: Record<string, number> = {};
  const weights = { category: 30, gmv: 25, followers: 15, engagement: 15, history: 15 };
  let total = 0; let available = 0;
  if (category !== null) { components.category = category; total += category; available += weights.category; }
  if (gmv !== null && Number.isFinite(gmv)) { components.gmv = gmv >= 500e6 ? 25 : gmv >= 300e6 ? 21 : gmv >= 100e6 ? 17 : gmv >= 50e6 ? 12 : 6; total += components.gmv; available += weights.gmv; }
  if (followers !== null && Number.isFinite(followers)) { components.followers = followers >= 500000 ? 15 : followers >= 250000 ? 12 : followers >= 100000 ? 9 : followers >= 50000 ? 6 : 3; total += components.followers; available += weights.followers; }
  if (engagement !== null && Number.isFinite(engagement)) { components.engagement = Math.min(15, Math.max(0, engagement / 10 * 15)); total += components.engagement; available += weights.engagement; }
  const history = (creator.collaborationHistory?.length || creator.productHistory?.length) ? 15 : null;
  if (history !== null) { components.history = history; total += history; available += weights.history; }
  if (!available) return { score: null, label: 'Thiếu dữ liệu', components };
  const score = Math.round(total / available * 100);
  return { score, label: score >= 85 ? 'Rất phù hợp' : score >= 70 ? 'Phù hợp' : score >= 55 ? 'Tiềm năng' : 'Cân nhắc', components };
};
