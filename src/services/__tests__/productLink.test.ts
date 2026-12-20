import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProductLink, productLinkFields } from '../productLink';

test('thêm https:// khi người dùng dán link trần', () => {
  assert.equal(normalizeProductLink('shopee.vn/balo-xyz'), 'https://shopee.vn/balo-xyz');
});

test('link sai hoặc rỗng không được chấp nhận', () => {
  assert.equal(normalizeProductLink(''), '');
  assert.equal(normalizeProductLink('khong phai link'), '');
  assert.equal(normalizeProductLink('abc'), '');
});

test('gán link đúng trường theo sàn', () => {
  assert.deepEqual(productLinkFields('https://shopee.vn/a'), { shopeeUrl: 'https://shopee.vn/a' });
  assert.deepEqual(productLinkFields('https://shop.tiktok.com/a'), { tiktokShopUrl: 'https://shop.tiktok.com/a' });
  assert.deepEqual(productLinkFields('https://sakos.vn/a'), { websiteUrl: 'https://sakos.vn/a' });
  assert.deepEqual(productLinkFields(''), {});
});
