// Small browser helpers. Nothing secret lives here.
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
const isRobot = () => navigator.webdriver || /bot|crawl|spider|preview|headless/i.test(navigator.userAgent);
export function track(type, extra = {}) {
  try {
    if (isRobot()) return;
    const body = JSON.stringify({ type, sessionId: sessionId(), visitorId: visitorId(), path: location.pathname, ...extra });
    if (!navigator.sendBeacon?.('/api/events', body)) fetch('/api/events', { method: 'POST', body, keepalive: true });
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
export const toCartPayload = (cart) => cart.map((l) => ({ productId: l.productId, size: l.size, color: l.color, qty: l.qty }));
