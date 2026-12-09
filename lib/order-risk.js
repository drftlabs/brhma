// Order risk: every checkout is Normal or Risky. Pure code (no database, no clock of its own), so every rule is tested alone.
// A checkout is Risky if ANY rule fires. There are no points and no threshold.
// Customers never see the verdict or the reasons. They only see whether an advance is needed for cash on delivery.
import { createHash } from 'node:crypto';
import { distanceKm } from './pin-lookup.js';
import { isJunkText } from './address-check.js';
import { RISK_DEFAULTS, RULE_CODES } from './risk-defaults.js';
export { RISK_DEFAULTS, RULE_CODES };
export const RISK_MODES = ['off', 'shadow', 'on'];
import { RULES } from './risk-rules.js';
export { RULES };

/** Salted hash of an IP. The raw address is never stored. */
export const hashIp = (ip, salt) => (!ip || ip === 'unknown' ? null : createHash('sha256').update(`${salt}|${ip}`).digest('hex').slice(0, 32));

const DAY = 86400e3;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const t = (r) => new Date(r.created_at).getTime();
/** An order cancelled or refunded before it shipped never really happened as far as these rules go. A payment that was never completed is not an order either. */
export const countsAsOrder = (r) => r.status !== 'pending_payment' && !(['cancelled', 'refunded'].includes(r.status) && !r.shipped_at);

const STATUS_WORD = {
  paid: 'Confirmed, not delivered yet', processing: 'still Processing', shipped: 'Shipped, not delivered yet',
  rto: 'RTO (returned to us)', refused: 'Refused at delivery', cancelled: 'cancelled after it shipped', refunded: 'refunded after it shipped',
};
export const statusWord = (r) => (r.status === 'shipped' && r.stage === 'out_for_delivery' ? 'Out for delivery, not delivered yet' : STATUS_WORD[r.status] || r.status);

/** Units in the bag that are not part of a bundle. A bundle line keeps its marker only when the server accepted it as a real element combo. */
// Does this text look like a real place name? Used only to flag orders for the team to call; it never blocks an order.
const letters = (s) => String(s || '').replace(/[^a-z]/gi, '');
export function looksLikeName(text) {
  const raw = String(text || '').trim();
  if (isJunkText(raw)) return false;
  const l = letters(raw);
  if (l.length < 3) return false;
  if (l.length >= 5 && !/[aeiouy]/i.test(l)) return false; // no vowel at all: keyboard mash
  return true;
}
export const unitsOutsideBundle = (lines) => (lines || []).reduce((n, l) => n + (l.bundle ? 0 : Math.max(0, Number(l.qty) || 0)), 0);

/**
 * @param s0  commerce settings (risk_* keys; missing keys fall back to RISK_DEFAULTS)
 * @param o   { lines, safeCode:boolean, phone, email, geo:{lat,lon,source}|null, pin:{pin,lat,lon,reach}|null, hasAddress,
 *              landedAtMs|null, openedAtMs|null, landedOnCheckout:boolean, codUnknown:boolean, nowMs }
 * @param h   { orders:[{order_number,created_at,status,stage,shipped_at}] for the same phone or email,
 *              ipOrders:[{order_number,created_at,status,shipped_at,phone,email}] from the same hashed IP, or null when the IP is unknown,
 *              flag: null | 'trusted' | 'always_token' }
 * @returns { verdict:'normal'|'risky', reasons:[{code,text}], unavailable:[{code,why}], trusted }
 */
export function assessRisk(s0, o, h = {}) {
  const s = { ...RISK_DEFAULTS, ...s0 };
  const nowMs = o.nowMs ?? Date.now();
  const reasons = []; const unavailable = [];
  const active = (code) => Boolean(s['risk_flag_' + code] || s['risk_token_' + code]);   // a rule with neither box ticked is off
  const add = (code, text) => { if (active(code)) reasons.push({ code, text, token: Boolean(s['risk_token_' + code]) }); };

  if (h.flag === 'trusted') return { verdict: 'normal', reasons: [], unavailable, trusted: true, needsToken: false };

  // Rule 1: the latest earlier order for this phone or email is not Delivered.
  const earlier = (h.orders || []).filter(countsAsOrder).sort((a, b) => t(b) - t(a));
  const last = earlier[0] || null;
  const cleared = Boolean(last && last.status === 'delivered');
  if (last && !cleared) add('last_order', `Last order ${last.order_number} is ${statusWord(last)}.`);

  // Rule 2: an earlier order from the same IP, under a different phone or email. Fires even if that order was delivered.
  if (h.ipOrders == null) unavailable.push({ code: 'ip_reuse', why: 'The IP address was not available.' });
  else if (!(cleared && s.risk_clear_delivered)) {
    const same = h.ipOrders.filter((r) => countsAsOrder(r) && r.status !== 'cancelled' && nowMs - t(r) <= s.risk_ip_days * DAY && (r.phone !== o.phone || String(r.email || '').toLowerCase() !== String(o.email || '').toLowerCase()))
      .sort((a, b) => t(b) - t(a));
    if (same.length) {
      const x = same[0];
      const diff = x.phone !== o.phone && String(x.email || '').toLowerCase() !== String(o.email || '').toLowerCase() ? 'phone and email' : x.phone !== o.phone ? 'phone' : 'email';
      add('ip_reuse', `Same IP as order ${x.order_number} placed under a different ${diff}.`);
    }
  }

  // Rule 3: opened checkout less than N seconds after landing on the site.
  if (o.landedOnCheckout && s.risk_ignore_direct_checkout) unavailable.push({ code: 'fast', why: 'The visit began on the checkout page (for example a reminder link), so there is no browsing time to measure.' });
  else if (o.landedAtMs && o.openedAtMs) {
    const sec = (o.openedAtMs - o.landedAtMs) / 1000;
    if (sec >= 0 && sec < s.risk_checkout_seconds) add('fast', `Reached checkout ${Math.max(0, Math.round(sec))} seconds after landing.`);
  } else unavailable.push({ code: 'fast', why: 'The time the visit started or the time checkout opened was not recorded.' });

  // Rule 4: the pinned GPS point is far from the PIN now in the form. Optional by nature: it only runs when the customer used "Use current location".
  if (o.geo?.source === 'gps' && o.geo.lat != null && o.geo.lon != null) {
    if (o.pin?.lat != null && o.pin?.lon != null) {
      const limit = s.risk_gps_km + (s.risk_gps_add_reach ? Number(o.pin.reach) || 0 : 0);
      const km = distanceKm(o.geo.lat, o.geo.lon, o.pin.lat, o.pin.lon);
      if (km > limit) add('gps_far', `GPS location ${Math.round(km)} km from PIN ${o.pin.pin}.`);
    } else if (o.hasAddress) unavailable.push({ code: 'gps_far', why: 'The PIN has no position in the PIN list.' });
  }

  // Rule 5: the address area was typed by the customer instead of chosen from Google address suggestions, or the PIN was changed after a Google fill.
  // A location fill (GPS) is judged by rule 4 instead.
  // When Google address search or the location lookup did not work, typing is the only way in, so the customer is not penalised for it.
  if (o.googleUnavailable) unavailable.push({ code: 'typed_address', why: 'Google address search or location was not available, so a typed address is not judged.' });
  else if (o.hasAddress && o.geo) {
    if (o.geo.source === 'typed') add('typed_address', 'Area and PIN typed by the customer, not chosen from Google address suggestions.');
    else if (o.geo.source === 'google' && o.geo.googlePin && o.pin?.pin && o.geo.googlePin !== o.pin.pin) add('typed_address', `PIN changed by the customer from ${o.geo.googlePin} (Google address) to ${o.pin.pin}.`);
  }

  // Rules 6 to 8: the address part itself looks incomplete (only for the team to call and check).
  if (o.hasAddress) {
    if (o.house != null && (!/\d/.test(String(o.house)) || isJunkText(o.house, { allowDigitsOnly: true }))) add('house_incomplete', `House / flat number looks incomplete: "${String(o.house).slice(0, 60)}".`);
    if (o.landmark != null && !looksLikeName(o.landmark)) add('landmark_odd', `Landmark does not look like a real name: "${String(o.landmark).slice(0, 60)}".`);
    if (o.area != null && !looksLikeName(o.area)) add('area_odd', `Area does not look like a real name: "${String(o.area).slice(0, 60)}".`);
  }

  // Rule 9: several units that are not a bundle. A combo code marked safe by staff counts like a bundle.
  const units = unitsOutsideBundle(o.lines);
  if (!o.safeCode && units >= s.risk_units) add('units', `${plural(units, 'unit')} that ${units === 1 ? 'is' : 'are'} not a bundle.`);

  // Duplicate order: the same items (product and size, any quantity) as an earlier order of this phone or email that is not delivered yet.
  const sig = (ls) => [...new Set((ls || []).map((l) => `${l.productId}|${l.size || ''}`))].sort().join(',');
  if (o.lines?.length) {
    const mine = sig(o.lines);
    const dup = earlier.find((r) => r.status !== 'delivered' && Array.isArray(r.items) && nowMs - t(r) <= s.risk_duplicate_days * DAY && sig(r.items) === mine);
    if (dup) add('duplicate_order', `Same items as order ${dup.order_number} (${statusWord(dup)}), placed ${plural(Math.max(0, Math.floor((nowMs - t(dup)) / DAY)), 'day')} ago.`);
  }

  // High value: the order value (after discounts, before shipping and the COD charge) is above the amount in settings. 0 switches it off.
  if (Number(s.risk_high_value_amount) > 0 && Number(o.orderValue) > Number(s.risk_high_value_amount)) add('high_value', `Order value \u20b9${Number(o.orderValue).toLocaleString('en-IN')} is above \u20b9${Number(s.risk_high_value_amount).toLocaleString('en-IN')}.`);

  // Not a rule about the customer: nobody could say whether cash on delivery reaches this PIN.
  if (o.codUnknown) add('cod_unknown', 'Cash on delivery could not be checked for this PIN (no answer from the courier or the admin list).');

  if (h.flag === 'always_token') reasons.push({ code: 'always_token', text: 'Marked "always ask for the advance" by staff for this phone.', token: true });
  return { verdict: reasons.length ? 'risky' : 'normal', reasons, unavailable, trusted: false, needsToken: reasons.some((r) => r.token) };
}

/** What the customer's COD choice needs: the token amount when the order matched a rule ticked "Ask token" (or the phone is marked always-token). "Record only" and Off never ask. */
export function tokenFor(s0, result) {
  const s = { ...RISK_DEFAULTS, ...s0 };
  const amount = Math.max(0, Math.floor(Number(s.risk_token_amount) || 0));
  return s.risk_mode === 'on' && result?.verdict === 'risky' && result?.needsToken && amount > 0 ? amount : 0;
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

/** The line shown on the disabled COD card, and returned by the server when a COD order is refused for the PIN. */
export const codOffMessage = (saving) => `Cash on delivery isn't available for this PIN.${saving > 0 ? ` Pay online and save ₹${saving}.` : ' Pay online instead.'}`;

/**
 * The server's last word on how this order may be paid. Run at order creation, whatever the browser showed.
 * @returns null when fine, else { status, message, extra }
 */
export function paymentBlock({ method, cod, totals, expectedDue, onlineSaving = 0 }) {
  if (method === 'cod' && cod && cod.available === false) return { status: 422, message: codOffMessage(onlineSaving), extra: { fields: { pincode: codOffMessage(onlineSaving) }, codUnavailable: true } };
  const mismatch = advanceMismatch(totals, expectedDue, method);
  if (mismatch) return { status: 409, message: mismatch, extra: { totals, advance: totals.token_required ? totals.due_now : 0 } };
  return null;
}
