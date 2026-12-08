export interface PersistedAiChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestions?: string[];
  actionLink?: unknown;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): unknown;
  removeItem(key: string): unknown;
}

const PREFIX = 'kol_ai_chat_history:';

const isMessage = (value: unknown): value is PersistedAiChatMessage => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<PersistedAiChatMessage>;
  return typeof item.id === 'string' && (item.sender === 'user' || item.sender === 'assistant') && typeof item.text === 'string' && typeof item.timestamp === 'string';
};

export const createAiChatHistoryStore = (storage: StorageLike, limit = 100) => ({
  load(contextKey: string): PersistedAiChatMessage[] {
    try {
      const parsed = JSON.parse(storage.getItem(`${PREFIX}${contextKey}`) || '[]');
      return Array.isArray(parsed) ? parsed.filter(isMessage).slice(-limit) : [];
    } catch {
      return [];
    }
  },
  save(contextKey: string, messages: PersistedAiChatMessage[]) {
    try {
      storage.setItem(`${PREFIX}${contextKey}`, JSON.stringify(messages.filter(isMessage).slice(-limit)));
    } catch {
      // Storage may be unavailable in private browsing; chat must still work in memory.
    }
  },
  clear(contextKey: string) {
    try { storage.removeItem(`${PREFIX}${contextKey}`); } catch { /* no-op */ }
  }
});

export const aiChatHistoryStore = typeof window === 'undefined'
  ? null
  : createAiChatHistoryStore(window.localStorage);
