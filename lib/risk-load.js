// Server-only: gathers an order's history from the database, runs the risk rules and records the result.
import { db, must, hasSupabase } from './supabase-admin';
import { assessRisk, tokenFor, hashIp } from './order-risk';

const DAY = 86400e3;
const SALT = () => process.env.RISK_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || 'brhma-risk';
export const ipHashOf = (ip) => hashIp(ip, SALT());
const likeEmail = (email) => String(email || '').trim().toLowerCase().replace(/[\\%_]/g, '\\$&');
const ORDER_COLS = 'order_number,created_at,status,stage,shipped_at,phone,email,items';

/** The latest orders for this phone and for this email (a payment that was never completed is left out). */
async function ordersOf(phone, email) {
  const seen = new Set(); const out = [];
  const take = (rows) => (rows || []).forEach((r) => { if (!seen.has(r.order_number)) { seen.add(r.order_number); out.push(r); } });
  const q = () => db().from('orders').select(ORDER_COLS).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(8);
  if (phone) take(must(await q().eq('phone', phone)));
  if (email) take(must(await q().ilike('email', likeEmail(email))));
  return out;
}

/** Orders from the same hashed IP in the window, any phone or email. Null when the IP is unknown. */
async function ordersFromIp(ipHash, days, nowMs) {
  if (!ipHash) return null;
  const since = new Date(nowMs - days * DAY).toISOString();
  return must(await db().from('orders').select(ORDER_COLS).eq('ip_hash', ipHash).neq('status', 'pending_payment').gte('created_at', since).order('created_at', { ascending: false }).limit(10));
}

/**
 * When this visit started and when checkout was opened, from the existing visitor tracking (site_events and the checkout row).
 * Returns { landedAtMs, openedAtMs, landedOnCheckout } with nulls when the timing was not recorded.
 */
export async function sessionTiming(sessionId) {
  const none = { landedAtMs: null, openedAtMs: null, landedOnCheckout: false };
  if (!sessionId || !/^[\w-]{8,64}$/.test(sessionId)) return none;
  const first = must(await db().from('site_events').select('created_at,path').eq('session_id', sessionId).order('created_at', { ascending: true }).limit(1))[0];
  const row = must(await db().from('checkout_risk').select('opened_at').eq('session_id', sessionId).maybeSingle());
  let opened = row?.opened_at || null;
  if (!opened) opened = must(await db().from('site_events').select('created_at').eq('session_id', sessionId).eq('type', 'checkout').order('created_at', { ascending: true }).limit(1))[0]?.created_at || null;
  return {
    landedAtMs: first ? new Date(first.created_at).getTime() : null,
    openedAtMs: opened ? new Date(opened).getTime() : null,
    landedOnCheckout: Boolean(first && /^\/checkout/.test(first.path || '')),
  };
}

/**
 * Runs the check for one checkout. Returns { mode, result|null, token, ipHash }. Mode "off" returns no result and no token.
 * `cod` is the answer from the cash on delivery check for this PIN (see lib/cod-availability.js).
 */
export async function evaluateRisk({ commerce, customer, lines, geo, pin, ip, sessionId, hasAddress = true, cod = null, safeCode = false, googleUnavailable = false, orderValue = null, nowMs = Date.now() }) {
  const mode = ['off', 'shadow', 'on'].includes(commerce.risk_mode) ? commerce.risk_mode : 'shadow';
  const ipHash = ipHashOf(ip);
  if (mode === 'off' || !hasSupabase()) return { mode, result: null, token: 0, ipHash };
  const [orders, ipOrders, flag, timing] = await Promise.all([
    ordersOf(customer.phone, customer.email),
    ordersFromIp(ipHash, commerce.risk_ip_days ?? 14, nowMs),
    customer.phone ? db().from('risk_flags').select('flag').eq('phone', customer.phone).maybeSingle().then((r) => (r.error ? null : r.data?.flag || null)) : null,
    sessionTiming(sessionId).catch(() => ({ landedAtMs: null, openedAtMs: null, landedOnCheckout: false })),
  ]);
  const result = assessRisk(commerce, { lines, safeCode, phone: customer.phone, email: customer.email, house: customer.house, landmark: customer.landmark, area: customer.area, geo, pin, hasAddress, googleUnavailable, orderValue, ...timing, codUnknown: Boolean(cod?.unknown), nowMs }, { orders, ipOrders, flag });
  return { mode, result, token: tokenFor(commerce, result), ipHash };
}

/** Saves what the check found for one checkout session (the Risky checkouts tab and Abandoned read this). */
export async function saveCheckoutRisk(sessionId, patch) {
  if (!sessionId || !/^[\w-]{8,64}$/.test(sessionId) || !hasSupabase()) return;
  must(await db().from('checkout_risk').upsert({ session_id: sessionId, updated_at: new Date().toISOString(), ...patch }, { onConflict: 'session_id' }).select('session_id'));
}
export const riskPatch = (r, cod, extra = {}) => (r.result
  ? { verdict: r.result.verdict, score: null, risk_version: 2, reasons: r.result.reasons, signals: { unavailable: r.result.unavailable, trusted: r.result.trusted, token_rules: (r.result.reasons || []).filter((x) => x.token).map((x) => x.code) }, mode: r.mode, ip_hash: r.ipHash, ...(cod ? { cod_available: cod.available, cod_source: cod.source } : {}), ...extra }
  : { mode: r.mode, ...extra });
