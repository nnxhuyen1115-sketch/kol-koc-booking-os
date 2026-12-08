import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

/**
 * Lưu phiên đăng nhập trình duyệt (cookie + localStorage + IndexedDB) đã mã hóa AES-256-GCM.
 * Khóa lấy từ env CAMPAIGN_AGENT_SESSION_KEY (32 byte, hex hoặc base64) — không bao giờ nằm cạnh dữ liệu.
 * File nằm trong .data/ (đã gitignore), quyền 600.
 */
export const parseSessionKey = (raw: string | undefined): Buffer | null => {
  const v = raw?.trim();
  if (!v) return null;
  const buf = /^[0-9a-f]{64}$/i.test(v) ? Buffer.from(v, 'hex') : Buffer.from(v, 'base64');
  return buf.length === 32 ? buf : null;
};

export const encryptJson = (value: unknown, key: Buffer): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') });
};

export const decryptJson = <T>(envelope: string, key: Buffer): T => {
  const e = JSON.parse(envelope);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(e.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(e.tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(e.data, 'base64')), decipher.final()]).toString('utf8'));
};

export const createSessionVault = (dir: string, key: Buffer | null) => {
  const file = (name: string) => path.join(dir, `${name}.session.enc`);
  return {
    configured: Boolean(key),
    has: (name: string) => fs.existsSync(file(name)),
    load<T>(name: string): T | null {
      if (!key || !fs.existsSync(file(name))) return null;
      try {
        return decryptJson<T>(fs.readFileSync(file(name), 'utf8'), key);
      } catch {
        return null; // sai khóa hoặc file hỏng → coi như chưa đăng nhập
      }
    },
    save(name: string, value: unknown) {
      if (!key) throw new Error('Chưa cấu hình CAMPAIGN_AGENT_SESSION_KEY, không lưu phiên đăng nhập.');
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmp = `${file(name)}.tmp`;
      fs.writeFileSync(tmp, encryptJson(value, key), { mode: 0o600 });
      fs.renameSync(tmp, file(name));
    },
    remove: (name: string) => fs.rmSync(file(name), { force: true })
  };
};

export type SessionVault = ReturnType<typeof createSessionVault>;
