import crypto from 'crypto';
import { env } from '../config/env.js';

// AES-256-GCM encryption for secrets stored in the database (SMTP password,
// admin TOTP secret). Key comes from ENCRYPTION_KEY, falling back to a key
// derived from JWT_SECRET so existing deployments work without new config.
// Values are stored as enc:v1:<iv>:<tag>:<data> (base64url). Legacy plain
// values pass through decryptSecret unchanged so old records keep working
// and get encrypted on next save.
const key = () => crypto.createHash('sha256')
  .update(String(env.encryptionKey || env.jwtSecret || 'dev-only'))
  .digest();

export function encryptSecret(plain) {
  if (!plain) return plain;
  if (String(plain).startsWith('enc:v1:')) return plain;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${data.toString('base64url')}`;
}

export function decryptSecret(stored) {
  if (!stored || !String(stored).startsWith('enc:v1:')) return stored || '';
  try {
    const [, , iv, tag, data] = String(stored).split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(data, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return '';
  }
}
