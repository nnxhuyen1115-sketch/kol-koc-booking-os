import { createPluginRegistry, type PluginRegistry } from '../../src/framework/core/plugins/registry';
import type { Db } from '../../src/framework/storage/db';
import { createSecretStore, type SecretStore } from '../../src/framework/storage/pluginContext';
import { createTenantKeyring, parseMasterKey, type TenantKeyring } from '../../src/framework/storage/tenantKeys';
import { createMockChannelAdapter, createMockLlmProvider, createMockResearchProvider } from '../../plugins/mock';

export interface FrameworkRuntime {
  db: Db;
  registry: PluginRegistry;
  keyring: TenantKeyring;
  secrets: SecretStore;
}

/**
 * Composition root: nơi DUY NHẤT import plugin cụ thể và đăng ký vào registry.
 * Core và storage không biết plugin nào tồn tại.
 */
export const createFrameworkRuntime = (db: Db, env: NodeJS.ProcessEnv = process.env): FrameworkRuntime => {
  const registry = createPluginRegistry();
  if (env.FRAMEWORK_MOCK_PLUGINS === '1') {
    registry.register(createMockResearchProvider());
    registry.register(createMockChannelAdapter({ id: 'mock-chat' }));
    registry.register(createMockChannelAdapter({ id: 'mock-mail', addressKind: 'email' }));
    registry.register(createMockLlmProvider());
  }
  const keyring = createTenantKeyring(db, parseMasterKey(env.FRAMEWORK_MASTER_KEY));
  return { db, registry, keyring, secrets: createSecretStore(db, keyring) };
};
