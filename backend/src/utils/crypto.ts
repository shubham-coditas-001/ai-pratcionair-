import crypto from 'crypto';
import { env } from '../config/env';

const key = () => {
  const k = Buffer.from(env.encryptionKey, 'base64');
  if (k.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes base64');
  return k;
};

/** AES-256-GCM. Output: base64(iv).base64(tag).base64(ciphertext) */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ct].map((b) => b.toString('base64')).join('.');
}

export function decrypt(payload: string): string {
  const [iv, tag, ct] = payload.split('.').map((s) => Buffer.from(s, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** Show only last 4 chars: ABCD1234 -> XXXX1234 */
export function maskId(value: string | null | undefined): string | null {
  if (!value) return null;
  const last = value.slice(-4);
  return 'X'.repeat(Math.max(value.length - 4, 4)) + last;
}
