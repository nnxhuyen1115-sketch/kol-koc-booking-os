import assert from 'node:assert/strict';
import type { ChannelAccount, ChannelAdapter, PluginContext, ResearchProvider } from '../core/plugins/types';
import type { Creator } from '../core/schema';

/**
 * Bộ kiểm tra hợp đồng: plugin mới phải qua được các hàm này trong test của mình
 * (xem docs/framework/them-plugin.md). Chúng kiểm tra dữ liệu trả về đúng schema chuẩn.
 */

const isNumOrNull = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v));

export const assertNormalizedCreator = (c: Creator, providerId: string) => {
  assert.equal(c.source, providerId, 'creator.source phải là id của provider');
  assert.ok(typeof c.externalId === 'string' && c.externalId.length > 0, 'thiếu externalId');
  assert.ok(typeof c.displayName === 'string' && c.displayName.length > 0, 'thiếu displayName');
  assert.ok(Array.isArray(c.categories), 'categories phải là mảng');
  for (const k of ['followers', 'gmv', 'gmvWindowDays', 'engagementRate', 'avgViews', 'videoCount'] as const) {
    assert.ok(isNumOrNull(c.metrics[k]), `metrics.${k} phải là số hoặc null (không đoán số liệu)`);
  }
  assert.ok(c.metrics.engagementRate === null || (c.metrics.engagementRate >= 0 && c.metrics.engagementRate <= 1), 'engagementRate phải là tỷ lệ 0–1');
  for (const ct of c.contacts) assert.ok(ct.channel && ct.address && ct.source, 'contact cần channel, address, source');
  assert.ok(!Number.isNaN(Date.parse(c.fetchedAt)), 'fetchedAt phải là ISO date');
};

export const assertResearchProviderContract = async (provider: ResearchProvider, ctx: PluginContext) => {
  const res = await provider.search(ctx, {
    category: null,
    keywords: [],
    followersMin: null,
    gmvMin: null,
    gmvWindowDays: 30,
    engagementMin: null,
    ageRange: null,
    excludeExternalIds: [],
    limit: 5
  });
  assert.ok(Array.isArray(res.creators), 'search phải trả creators[]');
  assert.ok(res.creators.length <= 5, 'không được trả quá limit');
  res.creators.forEach((c) => assertNormalizedCreator(c, provider.id));
  if (res.creators.length) {
    const first = res.creators[0].externalId;
    const again = await provider.search(ctx, {
      category: null,
      keywords: [],
      followersMin: null,
      gmvMin: null,
      gmvWindowDays: 30,
      engagementMin: null,
      ageRange: null,
      excludeExternalIds: [first],
      limit: 5
    });
    assert.ok(!again.creators.some((c) => c.externalId === first), 'phải tôn trọng excludeExternalIds');
  }
};

export const assertChannelAdapterContract = async (adapter: ChannelAdapter, ctx: PluginContext, account: ChannelAccount, recipientAddress: string) => {
  const status = await adapter.checkSession(ctx, account);
  assert.ok(['ok', 'not_logged_in', 'expired', 'challenge', 'restricted'].includes(status.state), 'checkSession trả state không hợp lệ');
  if (status.state !== 'ok') return;
  const sent = await adapter.send(ctx, account, {
    idempotencyKey: 'contract:1',
    kind: 'invitation',
    recipient: { address: recipientAddress, displayName: 'Contract test' },
    body: 'Tin kiểm tra hợp đồng plugin.'
  });
  assert.ok(typeof sent.threadKey === 'string' && sent.threadKey.length > 0, 'send phải trả threadKey');
  assert.ok(!Number.isNaN(Date.parse(sent.sentAt)), 'sentAt phải là ISO date');
  const replies = await adapter.readReplies(ctx, account, [{ threadKey: sent.threadKey, recipient: { address: recipientAddress, displayName: 'x' }, lastOutboundAt: sent.sentAt }]);
  assert.ok(Array.isArray(replies), 'readReplies phải trả mảng');
  for (const r of replies) {
    assert.equal(r.channel, adapter.id);
    assert.ok(r.externalId && r.threadKey && typeof r.text === 'string');
  }
};
