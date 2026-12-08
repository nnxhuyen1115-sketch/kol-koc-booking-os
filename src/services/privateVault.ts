export type PrivateVaultItemType = 'note' | 'contact' | 'link' | 'secret';

export interface PrivateVaultItem {
  id: string;
  type: PrivateVaultItemType;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateVaultData {
  version: 1;
  items: PrivateVaultItem[];
  updatedAt: string;
}

interface VaultEnvelope {
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
  iterations: number;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): unknown;
  removeItem(key: string): unknown;
}

const PREFIX = 'kol_private_vault:v1:';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
};

const base64ToBytes = (value: string) => {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const keyFor = (ownerId: string) => `${PREFIX}${ownerId}`;

const deriveKey = async (pin: string, salt: Uint8Array, iterations: number) => {
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

export const createPrivateVaultService = (storage: StorageLike, defaultIterations = 250_000) => {
  const encryptAndStore = async (ownerId: string, pin: string, data: PrivateVaultData, salt?: Uint8Array) => {
    if (pin.length < 6) throw new Error('PIN phải có ít nhất 6 ký tự.');
    const actualSalt = salt || crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pin, actualSalt, defaultIterations);
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(data)));
    const envelope: VaultEnvelope = {
      version: 1,
      salt: bytesToBase64(actualSalt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
      iterations: defaultIterations
    };
    storage.setItem(keyFor(ownerId), JSON.stringify(envelope));
  };

  return {
    exists: (ownerId: string) => Boolean(storage.getItem(keyFor(ownerId))),
    async create(ownerId: string, pin: string): Promise<PrivateVaultData> {
      const data: PrivateVaultData = { version: 1, items: [], updatedAt: new Date().toISOString() };
      await encryptAndStore(ownerId, pin, data);
      return data;
    },
    async unlock(ownerId: string, pin: string): Promise<PrivateVaultData> {
      try {
        const raw = storage.getItem(keyFor(ownerId));
        if (!raw) throw new Error('Kho dữ liệu chưa được tạo.');
        const envelope = JSON.parse(raw) as VaultEnvelope;
        const salt = base64ToBytes(envelope.salt);
        const key = await deriveKey(pin, salt, envelope.iterations);
        const plaintext = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) },
          key,
          base64ToBytes(envelope.ciphertext)
        );
        const parsed = JSON.parse(decoder.decode(plaintext)) as PrivateVaultData;
        if (parsed.version !== 1 || !Array.isArray(parsed.items)) throw new Error('Kho dữ liệu không hợp lệ.');
        return parsed;
      } catch (error) {
        if (error instanceof Error && error.message === 'Kho dữ liệu chưa được tạo.') throw error;
        throw new Error('PIN không đúng hoặc dữ liệu kho đã bị thay đổi.');
      }
    },
    async save(ownerId: string, pin: string, data: PrivateVaultData) {
      const raw = storage.getItem(keyFor(ownerId));
      if (!raw) throw new Error('Kho dữ liệu chưa được tạo.');
      const envelope = JSON.parse(raw) as VaultEnvelope;
      await encryptAndStore(ownerId, pin, { ...data, updatedAt: new Date().toISOString() }, base64ToBytes(envelope.salt));
    },
    remove(ownerId: string) { storage.removeItem(keyFor(ownerId)); }
  };
};

export const privateVaultService = typeof window === 'undefined' ? null : createPrivateVaultService(window.localStorage);
