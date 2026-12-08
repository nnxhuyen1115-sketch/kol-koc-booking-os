import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createSessionVault, parseSessionKey } from '../../../server/adapters/sessionVault';

test('phiên đăng nhập được mã hóa trên đĩa, đọc lại đúng khóa; sai khóa thì coi như chưa đăng nhập', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
  const key = crypto.randomBytes(32);
  const vault = createSessionVault(dir, key);
  const state = { cookies: [{ name: 'zpw_sek', value: 'secret-cookie' }], origins: [] };
  vault.save('zalo', state);
  const onDisk = fs.readFileSync(path.join(dir, 'zalo.session.enc'), 'utf8');
  assert.ok(!onDisk.includes('secret-cookie'));
  assert.equal(fs.statSync(path.join(dir, 'zalo.session.enc')).mode & 0o777, 0o600);
  assert.deepEqual(vault.load('zalo'), state);
  assert.equal(createSessionVault(dir, crypto.randomBytes(32)).load('zalo'), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('không có khóa thì từ chối lưu phiên; khóa phải đủ 32 byte', () => {
  assert.throws(() => createSessionVault(os.tmpdir(), null).save('zalo', {}), /CAMPAIGN_AGENT_SESSION_KEY/);
  assert.equal(parseSessionKey('abc'), null);
  assert.equal(parseSessionKey(crypto.randomBytes(32).toString('hex'))?.length, 32);
  assert.equal(parseSessionKey(crypto.randomBytes(32).toString('base64'))?.length, 32);
});
