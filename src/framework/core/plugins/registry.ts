import type { TenantConfig } from '../config/tenantConfig';
import type { AnyPlugin, ChannelAdapter, LlmProvider, PluginByKind, PluginKind, ResearchProvider } from './types';

const ID_RE = /^[a-z][a-z0-9-]{1,39}$/;

const REQUIRED_METHODS: Record<PluginKind, string[]> = {
  research: ['search'],
  channel: ['checkSession', 'send', 'readReplies'],
  llm: ['generate']
};

export class PluginRegistrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PluginRegistrationError';
  }
}

export class PluginNotAvailableError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Plugin chưa được cài trên server: ${missing.join(', ')}.`);
    this.name = 'PluginNotAvailableError';
  }
}

export interface TenantPlugins {
  research: ResearchProvider[];
  /** Theo đúng thứ tự config.channels.priority. */
  channels: ChannelAdapter[];
  llm: LlmProvider | null;
}

/** Registry dùng chung cho cả server; plugin không có trạng thái theo tenant nên một instance phục vụ mọi tenant. */
export const createPluginRegistry = () => {
  const store: { [K in PluginKind]: Map<string, PluginByKind[K]> } = { research: new Map(), channel: new Map(), llm: new Map() };

  const register = (plugin: AnyPlugin) => {
    if (!plugin || !(plugin.kind in store)) throw new PluginRegistrationError('kind phải là research, channel hoặc llm.');
    if (typeof plugin.id !== 'string' || !ID_RE.test(plugin.id)) throw new PluginRegistrationError(`id plugin "${String(plugin.id)}" không hợp lệ.`);
    if (!plugin.displayName) throw new PluginRegistrationError(`Plugin ${plugin.id} thiếu displayName.`);
    for (const m of REQUIRED_METHODS[plugin.kind]) {
      if (typeof (plugin as unknown as Record<string, unknown>)[m] !== 'function') {
        throw new PluginRegistrationError(`Plugin ${plugin.kind}/${plugin.id} thiếu hàm ${m}().`);
      }
    }
    const map = store[plugin.kind] as Map<string, AnyPlugin>;
    if (map.has(plugin.id)) throw new PluginRegistrationError(`Đã có plugin ${plugin.kind}/${plugin.id}.`);
    map.set(plugin.id, plugin);
    return registry;
  };

  const get = <K extends PluginKind>(kind: K, id: string): PluginByKind[K] | null => store[kind].get(id) ?? null;

  const list = <K extends PluginKind>(kind: K): PluginByKind[K][] => [...store[kind].values()];

  /** Lấy đúng các plugin tenant đã chọn trong config; thiếu plugin nào thì báo rõ thay vì âm thầm bỏ qua. */
  const resolveForTenant = (config: TenantConfig): TenantPlugins => {
    const missing: string[] = [];
    const research = config.research.providers.map((id) => get('research', id) ?? (missing.push(`research/${id}`), null));
    const channels = config.channels.priority.map((id) => get('channel', id) ?? (missing.push(`channel/${id}`), null));
    const llm = config.llm.provider ? get('llm', config.llm.provider) ?? (missing.push(`llm/${config.llm.provider}`), null) : null;
    if (missing.length) throw new PluginNotAvailableError(missing);
    return { research: research as ResearchProvider[], channels: channels as ChannelAdapter[], llm };
  };

  const registry = { register, get, list, resolveForTenant };
  return registry;
};

export type PluginRegistry = ReturnType<typeof createPluginRegistry>;
