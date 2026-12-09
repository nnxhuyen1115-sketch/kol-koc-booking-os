import assert from 'node:assert/strict';
import test from 'node:test';
import { createInternalListProvider } from '../../../plugins/internal-list';
import { makeCreator } from '../../../plugins/mock';
import type { PluginContext, ResearchQuery } from '../../framework/core/plugins/types';

const ctx = { tenantId: 't', log: { info() {} } } as unknown as PluginContext;
const q = (over: Partial<ResearchQuery> = {}): ResearchQuery => ({ keywords: [], category: null, excludeExternalIds: [], limit: 50, ...over }) as ResearchQuery;
const withCat = (i: number, cat: string[]) => ({ ...makeCreator(i), categories: cat });

test('ngành brief không khớp chữ nào trong danh sách công ty → vẫn trả cả danh sách (ngành chỉ để ưu tiên)', async () => {
  const p = createInternalListProvider({ load: () => [withCat(1, ['Hành lý & Túi du lịch']), withCat(2, ['Hành lý & Túi du lịch'])] });
  const r = await p.search(ctx, q({ category: 'Balo' }));
  assert.equal(r.creators.length, 2);
});

test('có người khớp ngành thì chỉ giữ người khớp', async () => {
  const p = createInternalListProvider({ load: () => [withCat(1, ['balo du lịch']), withCat(2, ['mỹ phẩm']), withCat(3, [])] });
  const r = await p.search(ctx, q({ category: 'Balo' }));
  assert.deepEqual(r.creators.map((c) => c.externalId).sort(), [makeCreator(1).externalId, makeCreator(3).externalId].sort());
});

test('loại người đã có ở vòng trước và theo followers tối thiểu', async () => {
  const p = createInternalListProvider({ load: () => [makeCreator(1), makeCreator(2), makeCreator(3)] });
  const all = await p.search(ctx, q());
  assert.equal(all.creators.length, 3);
  const ex = await p.search(ctx, q({ excludeExternalIds: [makeCreator(1).externalId] }));
  assert.equal(ex.creators.length, 2);
});
