import assert from 'node:assert/strict';
import test from 'node:test';
import { createAiChatHistoryStore, type PersistedAiChatMessage } from '../aiChatHistory';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key)
  };
};

test('persists chat per workspace and context', () => {
  const storage = memoryStorage();
  const store = createAiChatHistoryStore(storage, 100);
  const messages: PersistedAiChatMessage[] = [
    { id: '1', sender: 'user', text: 'Xin chào', timestamp: 'Vừa xong' }
  ];

  store.save('company-a:global', messages);

  assert.deepEqual(store.load('company-a:global'), messages);
  assert.deepEqual(store.load('company-b:global'), []);
});

test('recovers from invalid JSON and caps old messages', () => {
  const storage = memoryStorage();
  storage.setItem('kol_ai_chat_history:broken', '{');
  const store = createAiChatHistoryStore(storage, 2);

  assert.deepEqual(store.load('broken'), []);
  store.save('limited', [
    { id: '1', sender: 'user', text: 'one', timestamp: '1' },
    { id: '2', sender: 'assistant', text: 'two', timestamp: '2' },
    { id: '3', sender: 'user', text: 'three', timestamp: '3' }
  ]);
  assert.deepEqual(store.load('limited').map((message) => message.id), ['2', '3']);
});
