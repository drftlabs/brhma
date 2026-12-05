// The cart reminder: which saved checkouts get a WhatsApp message, and when. The timer (a Vercel cron) calls runRecovery().
import crypto from 'node:crypto';

/** Marketing messages go out between 9:00 and 21:00 India time only. */
export function inSendingHours(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(now)) % 24;
  return h >= 9 && h < 21;
}
/** Is this saved checkout ready for its one reminder? Pure, so it can be tested. */
export function reminderDue(c, { now = new Date(), delayMin = 60, maxAgeHours = 48, optedOut = false } = {}) {
  if (!c || c.recovered_order_id || c.wa_reminder_sent_at || !c.whatsapp_optin || optedOut) return false;
  if (!/^[6-9]\d{9}$/.test(String(c.phone || '')) || !(Number(c.value) > 0) || !Array.isArray(c.cart) || !c.cart.length) return false;
  const quiet = (now - new Date(c.updated_at)) / 60000;
  return quiet >= Math.max(10, delayMin) && quiet <= maxAgeHours * 60;
}
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newRecoveryCode = () => 'BACK-' + Array.from(crypto.randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('');
