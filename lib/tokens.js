// Server-only signing. The key is derived from the service role key, so no extra variable is needed.
import crypto from 'node:crypto';
import { secretKey } from './supabase-keys';

const secret = () => {
  const base = secretKey();
  if (!base) throw new Error('SUPABASE_SERVICE_ROLE_KEY is missing.');
  return crypto.createHmac('sha256', base).update('brhma-app-signing-v1').digest();
};
export const hmacHex = (key, data) => crypto.createHmac('sha256', key).update(data).digest('hex');
export const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
export const hashCode = (phone, code) => hmacHex(secret(), `otp:${phone}:${code}`);
export const randomCode = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');

export function signOtpToken(phone, otpId, ttlSeconds = 20 * 60, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ phone, id: otpId, exp: now + ttlSeconds * 1000 })).toString('base64url');
  return body + '.' + hmacHex(secret(), 'tok:' + body);
}
export function readOtpToken(token, phone, now = Date.now()) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig || !safeEqual(sig, hmacHex(secret(), 'tok:' + body))) return null;
  const data = JSON.parse(Buffer.from(body, 'base64url').toString());
  return data.phone === phone && data.exp > now ? data : null;
}
/** Lets only the buyer's browser open the success page. */
export const orderKey = (orderNumber) => hmacHex(secret(), 'order:' + orderNumber).slice(0, 32);

/** The link in WhatsApp messages. It holds the order id and a signature, so it opens one order and cannot be guessed or changed. */
export const orderLinkToken = (orderId) => {
  const id = String(orderId).replace(/-/g, '');
  return id + hmacHex(secret(), 'olink:' + id).slice(0, 20);
};
/** Returns the order id (with dashes) for a good token, otherwise null. */
export function readOrderLink(token) {
  const t = String(token || '');
  if (!/^[0-9a-f]{52}$/.test(t)) return null;
  const id = t.slice(0, 32);
  if (!safeEqual(t.slice(32), hmacHex(secret(), 'olink:' + id).slice(0, 20))) return null;
  return `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
}
/** The "come back to your bag" link in a cart reminder. One checkout only. */
export const recoveryToken = (sessionId) => `${sessionId}.${hmacHex(secret(), 'recover:' + sessionId).slice(0, 20)}`;
export function readRecoveryToken(token) {
  const [sid, sig] = String(token || '').split('.');
  if (!/^[\w-]{8,64}$/.test(sid || '') || !sig || !safeEqual(sig, hmacHex(secret(), 'recover:' + sid).slice(0, 20))) return null;
  return sid;
}
