// Server-only: gathers an order's history from the database, runs the risk rules and records the result.
import { db, must, hasSupabase } from './supabase-admin';
import { assessRisk, tokenFor, addressKey, hashIp } from './order-risk';

const DAY = 86400e3;
const SALT = () => process.env.RISK_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || 'brhma-risk';
export const ipHashOf = (ip) => hashIp(ip, SALT());
const likeEmail = (email) => String(email || '').trim().toLowerCase().replace(/[\\%_]/g, '\\$&');
const COLS = 'order_number,created_at,status,shipped_at,phone,email';

/** Looks one thing up for the phone, then for the email. Rows keep the way they matched ("phone" or "email"). */
async function byContact(make, phone, email) {
  const out = [];
  const seen = new Set();
  const take = (rows, via) => (rows || []).forEach((r) => { const k = r.order_number; if (!seen.has(k)) { seen.add(k); out.push({ ...r, via }); } });
  if (phone) take(must(await make(db().from('orders').select(COLS)).eq('phone', phone)), 'phone');
  if (email) take(must(await make(db().from('orders').select(COLS)).ilike('email', likeEmail(email))), 'email');
  return out;
}

export async function loadHistory({ phone, email, key, ipHash, nowMs, days, ipHours }) {
  const since = new Date(nowMs - days * DAY).toISOString();
  const ipSince = new Date(nowMs - ipHours * 3600e3).toISOString();
  const [recent, fails, delivered, flag, ipRows, sameAddr, failAddr] = await Promise.all([
    byContact((q) => q.neq('status', 'pending_payment').gte('created_at', since).order('created_at', { ascending: false }).limit(20), phone, email),
    byContact((q) => q.in('status', ['rto', 'refused']).limit(5), phone, email),
    byContact((q) => q.eq('status', 'delivered').limit(1), phone, email),
    phone ? db().from('risk_flags').select('flag').eq('phone', phone).maybeSingle().then((r) => (r.error ? null : r.data?.flag || null)) : null,
    ipHash ? db().from('orders').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).neq('status', 'pending_payment').gte('created_at', ipSince).then((r) => r.count || 0) : null,
    key ? must(await db().from('orders').select('order_number,created_at,phone').eq('address_key', key).neq('phone', phone || '').neq('status', 'pending_payment').gte('created_at', since).order('created_at', { ascending: false }).limit(5)) : [],
    key ? must(await db().from('orders').select('order_number,status').eq('address_key', key).in('status', ['rto', 'refused']).limit(5)) : [],
  ]);
  return {
    // Orders cancelled by us before they shipped do not count as a recent order.
    recent: recent.filter((r) => !(r.status === 'cancelled' && !r.shipped_at)),
    failures: [...fails.map((r) => ({ order_number: r.order_number, status: r.status, via: r.via })), ...failAddr.map((r) => ({ order_number: r.order_number, status: r.status, via: 'address' }))],
    delivered: delivered.length,
    flag: await flag,
    ipOrders: ipRows === null ? null : (await ipRows) + 1,
    sameAddressOtherPhone: sameAddr,
  };
}

/**
 * Runs the check for one checkout. `final` is true when the order is being placed (the fast-fill rule only counts then).
 * Returns { mode, result|null, token, ipHash, key }. Mode "off" returns no result and no token.
 */
export async function evaluateRisk({ commerce, customer, lines, geo, pin, softFlags, ip, sessionId, final = false, hasAddress = true, nowMs = Date.now() }) {
  const mode = ['off', 'shadow', 'on'].includes(commerce.risk_mode) ? commerce.risk_mode : 'on';
  const ipHash = ipHashOf(ip);
  if (mode === 'off' || !hasSupabase()) return { mode, result: null, token: 0, ipHash, key: null };
  const key = hasAddress ? addressKey(customer.address, customer.pincode) : null;
  const history = await loadHistory({ phone: customer.phone, email: customer.email, key, ipHash, nowMs, days: commerce.risk_repeat_days, ipHours: commerce.risk_ip_hours });
  let openedAtMs = null;
  if (final && sessionId) {
    const row = must(await db().from('checkout_risk').select('opened_at').eq('session_id', sessionId).maybeSingle());
    openedAtMs = row?.opened_at ? new Date(row.opened_at).getTime() : null;
  }
  const result = assessRisk(commerce, { name: customer.name, email: customer.email, phone: customer.phone, landmark: customer.landmark, lines, hasAddress, geo, pin, softFlags: softFlags || 0, openedAtMs, checkFill: final, nowMs }, history);
  return { mode, result, token: tokenFor(commerce, result), ipHash, key };
}

/** Saves what the check found for one checkout session (the Risky checkouts tab and Abandoned read this). */
export async function saveCheckoutRisk(sessionId, patch) {
  if (!sessionId || !/^[\w-]{8,64}$/.test(sessionId) || !hasSupabase()) return;
  must(await db().from('checkout_risk').upsert({ session_id: sessionId, updated_at: new Date().toISOString(), ...patch }, { onConflict: 'session_id' }).select('session_id'));
}
export const riskPatch = (r, extra = {}) => (r.result ? { verdict: r.result.verdict, score: r.result.score, reasons: r.result.reasons, signals: { unavailable: r.result.unavailable, trusted: r.result.trusted }, mode: r.mode, ip_hash: r.ipHash, ...extra } : { mode: r.mode, ...extra });
