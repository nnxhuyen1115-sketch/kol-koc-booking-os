import type { AppDeps } from '../../src/framework/app/campaignService';
import { createPluginRegistry, type PluginRegistry } from '../../src/framework/core/plugins/registry';
import type { Db } from '../../src/framework/storage/db';
import { createSecretStore, type SecretStore } from '../../src/framework/storage/pluginContext';
import { createTenantKeyring, parseMasterKey, type TenantKeyring } from '../../src/framework/storage/tenantKeys';
import { createGeminiProvider } from '../../plugins/gemini';
import { createKalodataProvider } from '../../plugins/kalodata';
import { createMockChannelAdapter, createMockLlmProvider, createMockResearchProvider } from '../../plugins/mock';

export interface FrameworkRuntime {
  db: Db;
  registry: PluginRegistry;
  keyring: TenantKeyring;
  secrets: SecretStore;
  /** Cho tầng app (campaignService…). */
  app: AppDeps;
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
  // Kalodata: mỗi tenant nhập API key riêng; FRAMEWORK_KALODATA_SHARED_KEY=1 mới dùng KALODATA_API_KEY của server làm khóa chung.
  registry.register(createKalodataProvider({ sharedApiKey: env.FRAMEWORK_KALODATA_SHARED_KEY === '1' ? env.KALODATA_API_KEY?.trim() || undefined : undefined }));
  // Gemini: mỗi tenant nhập khóa riêng; chỉ khi FRAMEWORK_LLM_SHARED_KEY=1 mới dùng GEMINI_API_KEY của server làm khóa chung.
  registry.register(createGeminiProvider({ sharedApiKey: env.FRAMEWORK_LLM_SHARED_KEY === '1' ? env.GEMINI_API_KEY?.trim() || undefined : undefined }));
  const keyring = createTenantKeyring(db, parseMasterKey(env.FRAMEWORK_MASTER_KEY));
  const secrets = createSecretStore(db, keyring);
  return { db, registry, keyring, secrets, app: { db, registry, plugin: { db, keyring, secrets } } };
};
