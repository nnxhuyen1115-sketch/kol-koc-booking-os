import assert from 'node:assert/strict';
import test from 'node:test';
import { createPrivateVaultService } from '../privateVault';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
    raw: () => [...data.values()].join('')
  };
};

test('encrypts vault content and decrypts it with the correct PIN', async () => {
  const storage = memoryStorage();
  const service = createPrivateVaultService(storage, 1_000);
  const vault = await service.create('owner-1', '123456');
  vault.items.push({ id: 'secret-1', type: 'note', title: 'Kế hoạch bí mật', content: 'Không chia sẻ', createdAt: 'now', updatedAt: 'now' });
  await service.save('owner-1', '123456', vault);

  assert.equal(storage.raw().includes('Kế hoạch bí mật'), false);
  assert.equal(storage.raw().includes('Không chia sẻ'), false);
  const unlocked = await service.unlock('owner-1', '123456');
  assert.equal(unlocked.version, vault.version);
  assert.deepEqual(unlocked.items, vault.items);
  assert.ok(unlocked.updatedAt);
});

test('rejects a wrong PIN and keeps vaults separated by owner', async () => {
  const storage = memoryStorage();
  const service = createPrivateVaultService(storage, 1_000);
  await service.create('owner-1', '123456');

  await assert.rejects(() => service.unlock('owner-1', '654321'), /PIN/);
  assert.equal(service.exists('owner-2'), false);
});

test('validates PIN length and permanently removes the encrypted envelope', async () => {
  const storage = memoryStorage();
  const service = createPrivateVaultService(storage, 1_000);
  await assert.rejects(() => service.create('owner-1', '123'), /6/);
  await service.create('owner-1', '123456');
  service.remove('owner-1');
  assert.equal(service.exists('owner-1'), false);
});
