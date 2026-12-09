import assert from 'node:assert/strict';
import test from 'node:test';
import { blockMessage, buildBoard } from '../bookingBoard';

const c = (status: string) => ({ status }) as never;

test('bảng booking: mỗi trạng thái một cột, drop tách theo lý do, chờ liên hệ chỉ đếm', () => {
  const b = buildBoard([c('pending'), c('pending'), c('contacted'), c('replied'), c('replied'), c('confirmed'), c('no_response'), c('over_budget'), c('over_budget'), c('declined')]);
  const n = Object.fromEntries(b.columns.map((x) => [x.key, x.items.length]));
  assert.deepEqual(n, { contacted: 1, replied: 2, confirmed: 1, no_response: 1, over_budget: 2, declined: 1 });
  assert.equal(b.waiting, 2);
  assert.equal(b.dropped, 4);
  assert.deepEqual(b.columns.filter((x) => x.group === 'drop').map((x) => x.label), ['Không trả lời', 'Vượt ngân sách', 'Từ chối']);
});

test('bảng rỗng không lỗi', () => {
  const b = buildBoard([]);
  assert.equal(b.columns.length, 6);
  assert.equal(b.dropped, 0);
});

test('lời nhắc kênh bị dừng: đăng nhập lại, hạn chế, lỗi', () => {
  assert.match(blockMessage('Zalo', 'session'), /Cần đăng nhập lại Zalo/);
  assert.match(blockMessage('Zalo', 'restricted'), /hạn chế/);
  assert.match(blockMessage('Gmail', 'error'), /Gmail/);
});
