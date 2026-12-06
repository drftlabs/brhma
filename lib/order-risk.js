// Order risk: every checkout is Normal or Risky. Pure code (no database, no clock of its own), so every rule is tested alone.
// Customers never see the verdict, the score or the reasons. They only see whether an advance is needed for cash on delivery.
import { createHash } from 'node:crypto';
import { distanceKm } from './pin-lookup.js';

import { RISK_DEFAULTS } from './risk-defaults.js';
export { RISK_DEFAULTS };
export const RISK_MODES = ['off', 'shadow', 'on'];

const DAY = 86400e3;
const words = (text) => String(text || '').toLowerCase().split(/[\s,;]+/).map((w) => w.trim()).filter(Boolean);
const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const KEYBOARD = ['qwert', 'asdf', 'zxcv', 'sdfg', 'xcvb', 'hjkl', 'qazwsx', 'wsxedc'];

/** The address squashed to letters and digits, to find the same address typed slightly differently. */
export const addressKey = (address, pincode) => squash(String(address || '') + String(pincode || ''));
/** Salted hash of an IP. The raw address is never stored. */
export const hashIp = (ip, salt) => (!ip || ip === 'unknown' ? null : createHash('sha256').update(`${salt}|${ip}`).digest('hex').slice(0, 32));
/** Hour of the day (0 to 23) in India time. */
export const indiaHour = (ms) => new Date(ms + 330 * 60e3).getUTCHours();

const repeatedOrKeys = (s) => s.length >= 3 && (/(.)\1{3,}/.test(s) || new Set(s).size === 1 || KEYBOARD.some((k) => s.includes(k)));
/** Name: repeated characters, keyboard runs, single letters, digits. */
export function junkName(name) {
  const raw = String(name || '').trim();
  const s = squash(raw);
  if (s.length < 2) return true;
  if (raw.split(/\s+/).every((w) => w.replace(/[^a-z]/gi, '').length <= 1)) return true;
  if ((raw.match(/\d/g) || []).length >= 2) return true;
  return repeatedOrKeys(s);
}
/** Email: repeated characters or keyboard runs before the @, or a throwaway domain. */
export function junkEmail(email, disposable) {
  const [local = '', domain = ''] = String(email || '').toLowerCase().split('@');
  if (words(disposable).includes(domain.trim())) return true;
  const l = squash(local).replace(/\d/g, '');
  return l.length >= 3 && repeatedOrKeys(l);
}
/** Landmark: missing, under 4 characters, or only generic words such as "near" or "home". */
export function weakLandmark(landmark, generic) {
  const raw = String(landmark || '').trim();
  if (squash(raw).length < 4) return true;
  const g = new Set(words(generic));
  const parts = raw.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return parts.length > 0 && parts.every((p) => g.has(p));
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60e3));
  if (m < 60) return 'less than an hour ago';
  const h = Math.round(m / 60);
  return h < 36 ? `${plural(h, 'hour')} ago` : `${plural(Math.round(h / 24), 'day')} ago`;
}
const orderRef = (o) => `${o.order_number}${o.created_at ? ' ' + ago(Date.now() - new Date(o.created_at).getTime()) : ''}`;
const FAIL_WORD = { rto: 'returned to us (RTO)', refused: 'refused at delivery' };

/**
 * @param s        commerce settings (risk_* keys; missing keys fall back to RISK_DEFAULTS)
 * @param o        { name, email, phone, landmark, lines, hasAddress, geo:{lat,lon}, pin:{lat,lon}|null, softFlags:number, openedAtMs|null, checkFill:boolean, nowMs }
 * @param h        { recent:[{order_number,created_at,status,via}], failures:[{order_number,status,via}], delivered:number, ipOrders:number (including this one, or null if unknown), sameAddressOtherPhone:[{order_number,created_at}], flag:null|'trusted'|'always_token' }
 * @returns { verdict:'normal'|'risky', score, reasons:[{code,text,points}], unavailable:[{code,why}], trusted }
 */
export function assessRisk(s0, o, h = {}) {
  const s = { ...RISK_DEFAULTS, ...s0 };
  const nowMs = o.nowMs ?? Date.now();
  const reasons = []; const unavailable = [];
  const add = (code, text, points) => { if (points > 0) reasons.push({ code, text, points: Number(points) }); };
  const failures = h.failures || [];
  const failedBefore = failures.length > 0;

  // Rule b is never skipped: an earlier RTO or refusal counts even for a trusted customer.
  if (failedBefore) {
    const f = failures[0];
    add('failure', `Earlier order ${f.order_number} with the same ${f.via} was ${FAIL_WORD[f.status] || f.status}.`, s.risk_pts_failure);
  }

  const delivered = Number(h.delivered) || 0;
  const autoTrusted = s.risk_trust_skip && delivered >= 1 && !failedBefore;
  const trusted = !failedBefore && (h.flag === 'trusted' || autoTrusted);
  const always = h.flag === 'always_token';
  if (always) add('always_token', 'Marked "always ask for the advance" by staff for this phone.', 100);

  if (trusted && !always) {
    return finish(s, reasons, unavailable, true);
  }

  // a. Repeat order within the window. Orders we cancelled before they shipped do not count.
  const windowMs = s.risk_repeat_days * DAY;
  const inWindow = (r) => nowMs - new Date(r.created_at).getTime() <= windowMs;
  const recent = (h.recent || []).filter((r) => inWindow(r) && !(r.status === 'cancelled' && !r.shipped_at));
  if (recent.length) {
    const r = recent[0];
    const ago_ = nowMs - new Date(r.created_at).getTime();
    add('repeat', `Placed another order ${r.order_number} ${ago(ago_)} with the same ${r.via}, ${r.status === 'delivered' ? 'delivered' : 'not yet delivered'}.`, s.risk_pts_repeat);
  }
  // c. Landmark.
  if (o.hasAddress) { if (weakLandmark(o.landmark, s.risk_generic_words)) add('landmark', `Landmark is missing, very short or generic ("${String(o.landmark || '').slice(0, 40)}").`, s.risk_pts_landmark); }
  else unavailable.push({ code: 'landmark', why: 'No address entered yet.' });
  // d. Pinned location far from the PIN.
  if (o.hasAddress) {
    if (o.geo?.lat != null && o.geo?.lon != null && o.pin?.lat != null && o.pin?.lon != null) {
      const km = distanceKm(o.geo.lat, o.geo.lon, o.pin.lat, o.pin.lon);
      if (km >= s.risk_far_km) add('far', `The pinned location is about ${Math.round(km)} km from the PIN code.`, s.risk_pts_far);
    } else unavailable.push({ code: 'far', why: 'No pinned location (typed address) or no PIN position.' });
  }
  // e. Fast fill (only when the order is being submitted).
  if (o.checkFill) {
    if (o.openedAtMs) {
      const sec = (nowMs - o.openedAtMs) / 1000;
      if (sec >= 0 && sec < s.risk_fast_seconds) add('fast', `Checkout filled in ${Math.max(1, Math.round(sec))} seconds.`, s.risk_pts_fast);
    } else unavailable.push({ code: 'fast', why: 'The time the checkout was opened was not recorded.' });
  }
  // f. Late night, India time.
  const hour = indiaHour(nowMs);
  if (hour >= s.risk_night_start && hour < s.risk_night_end) add('night', `Placed at ${String(hour).padStart(2, '0')}:${String(new Date(nowMs + 330 * 60e3).getUTCMinutes()).padStart(2, '0')} India time.`, s.risk_pts_night);
  // g. Several sizes of one item.
  const sizes = new Map();
  for (const l of o.lines || []) sizes.set(l.productId, new Set([...(sizes.get(l.productId) || []), l.size]));
  const multi = [...sizes.entries()].find(([, v]) => v.size >= 2);
  if (multi) { const l = (o.lines || []).find((x) => x.productId === multi[0]); add('sizes', `${l?.name || 'One item'} is in the bag in ${multi[1].size} sizes (${[...multi[1]].join(', ')}).`, s.risk_pts_sizes); }
  // h. Junk name or email.
  const badName = junkName(o.name); const badMail = junkEmail(o.email, s.risk_disposable_domains);
  if (badName || badMail) add('junk', `${badName && badMail ? 'The name and the email look' : badName ? 'The name looks' : 'The email looks'} fake or throwaway ("${badName ? o.name : o.email}").`, s.risk_pts_junk);
  // i. Many orders from one IP.
  if (h.ipOrders == null) unavailable.push({ code: 'ip', why: 'The IP address was not available.' });
  else if (h.ipOrders >= s.risk_ip_orders) add('ip', `${h.ipOrders} orders from the same network in ${s.risk_ip_hours} hours (this one included).`, s.risk_pts_ip);
  // j. Same address, different phone.
  const sameAddr = (h.sameAddressOtherPhone || []).filter(inWindow);
  if (o.hasAddress && sameAddr.length) {
    const x = sameAddr[0];
    add('sameaddr', `The same address was used for order ${x.order_number} with a different phone number in the last ${s.risk_repeat_days} days.`, s.risk_pts_sameaddr);
  }
  // k. Address check soft flags, 15 points each.
  if (o.hasAddress && o.softFlags > 0) add('softflags', `The address check raised ${plural(o.softFlags, 'notice')}.`, s.risk_pts_soft * o.softFlags);

  return finish(s, reasons, unavailable, false);
}

function finish(s, reasons, unavailable, trusted) {
  const score = reasons.reduce((t, r) => t + r.points, 0);
  return { verdict: score >= s.risk_threshold && score > 0 ? 'risky' : 'normal', score, reasons, unavailable, trusted };
}

/** What the customer's COD choice needs. Shadow and Off never ask for a token. */
export function tokenFor(s0, result) {
  const s = { ...RISK_DEFAULTS, ...s0 };
  const amount = Math.max(0, Math.floor(Number(s.risk_token_amount) || 0));
  return s.risk_mode === 'on' && result?.verdict === 'risky' && amount > 0 ? amount : 0;
}

export const TOKEN_STATE = { none: 'Not needed', unpaid: 'Required, not paid', paid: 'Paid' };
/** Token state of a saved order, for staff. */
export function tokenState(o) {
  if (!o.token_required) return TOKEN_STATE.none;
  if (o.status !== 'pending_payment' && Number(o.amount_paid) >= Number(o.token_amount)) return TOKEN_STATE.paid;
  return TOKEN_STATE.unpaid;
}

/** The browser says what it expects to pay now. A different amount means it did not show the advance the server requires. Returns a message or null. */
export function advanceMismatch(totals, expectedDue, method) {
  if (method !== 'cod' || (Number.isFinite(expectedDue) && expectedDue === totals.due_now)) return null;
  if (!Number.isFinite(expectedDue) && !totals.token_required) return null;
  return totals.token_required
    ? `An advance of ₹${totals.due_now} is needed for cash on delivery on this order. It is adjusted in your total.`
    : 'Your payment details changed. Please check the total and try again.';
}
