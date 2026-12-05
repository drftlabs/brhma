// Small browser helpers. Nothing secret lives here.
import { lastActionFor } from '../../lib/clarity.js';
export const navigate = (url) => window.location.assign(url);
export const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
export const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage can be blocked */ } };

const randomId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
export function visitorId() {
  let id = load('brhma_visitor', null);
  if (!id) { id = randomId(); save('brhma_visitor', id); }
  return id;
}
/** A session ends after 30 minutes without activity. */
export function sessionId() {
  const now = Date.now();
  let s = load('brhma_session', null);
  if (!s || now - s.at > 30 * 60 * 1000) s = { id: randomId() };
  s.at = now; save('brhma_session', s);
  return s.id;
}
// The server ignores these visitors anyway, so do not call it at all.
const isRobot = () => navigator.webdriver || /bot|crawl|spider|preview|headless/i.test(navigator.userAgent) || isStaff();
/** Set by the admin screens in this browser, so staff browsing the shop do not create visitors or recordings. */
export const isStaff = () => { try { return localStorage.getItem('brhma_staff') === '1'; } catch { return false; } };
/** Clarity custom tags. Only ever short labels (never names, phones, emails or addresses). */
export function clarityTag(key, value) { try { if (window.clarity && value) window.clarity('set', key, String(value).slice(0, 100)); } catch { /* optional */ } }
export function track(type, extra = {}) {
  try {
    if (isRobot()) return;
    // Clarity's own ids ride along once, on a beacon that was being sent anyway.
    const cl = load('brhma_clarity', null);
    const ids = cl && !cl.sent ? { clarityUser: cl.u, claritySession: cl.s } : {};
    const body = JSON.stringify({ type, sessionId: sessionId(), visitorId: visitorId(), path: location.pathname, ...ids, ...extra });
    if (!navigator.sendBeacon?.('/api/events', body)) fetch('/api/events', { method: 'POST', body, keepalive: true });
    if (cl && !cl.sent) save('brhma_clarity', { ...cl, sent: true });
    const { action, detail } = lastActionFor(type, extra.duration ? '' : location.pathname);
    if (action && action !== 'other') clarityTag('last_action', action + (detail ? ':' + detail : ''));
  } catch { /* analytics must never break the shop */ }
}
/** Returns { ok, status, data }. Network failures become a readable error. */
export async function api(url, body, method) {
  try {
    const res = await fetch(url, body === undefined ? { method: method || 'GET', cache: 'no-store' } : { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({ error: 'Something went wrong. Please try again.' }));
    return { ok: res.ok, status: res.status, data };
  } catch { return { ok: false, status: 0, data: { error: 'No connection. Check your internet and try again.' } }; }
}
export const toCartPayload = (cart) => cart.map((l) => ({ productId: l.productId, size: l.size, color: l.color, qty: l.qty, bundle: l.bundle || '' }));
