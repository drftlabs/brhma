// PREVIEW ONLY. Replaces components/store/client.js in the single-file HTML, so the screens
// can be clicked through without a server. Nothing here runs in the real store.
// Orders live in this page's memory: no payment, email or WhatsApp message is ever sent.
import seed from '../lib/seed-products.json';
import { buildLines, computeTotals } from '../lib/pricing';
import { publicOrder } from '../lib/public-order';
import { validateCustomer, normalisePhone } from '../lib/validate';
import { DEFAULT_SETTINGS } from '../lib/settings-defaults';

export const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem('preview_' + key)) ?? fallback; } catch { return fallback; } };
export const save = (key, value) => { try { localStorage.setItem('preview_' + key, JSON.stringify(value)); } catch { /* storage can be blocked */ } };
export const visitorId = () => 'preview';
export const sessionId = () => 'preview';
export const track = () => {};
export const toCartPayload = (cart) => cart.map((l) => ({ productId: l.productId, size: l.size, color: l.color, qty: l.qty }));
export const navigate = (url) => window.dispatchEvent(new CustomEvent('preview-go', { detail: url }));

export const orders = [];
let sampleCode = '';
const { commerce } = DEFAULT_SETTINGS;
const photos = () => window.__PHOTOS || {};
const products = () => seed.map((p) => ({ ...p, id: p.slug, active: true, images: p.images.map((i) => photos()[i] || i), sizes: Object.fromEntries(Object.keys(p.sizes).map((s) => [s, 10])) }));
const ok = (data) => ({ ok: true, status: 200, data });
const fail = (error, status = 400, extra = {}) => ({ ok: false, status, data: { error, ...extra } });

async function answer(url, body) {
  const path = url.split('?')[0];
  if (path === '/api/checkout/quote') {
    const lines = buildLines(body.cart, products());
    const method = body.method === 'cod' ? 'cod' : 'online';
    return ok({ lines, discountError: '', discountCode: '', totals: computeTotals({ lines, method, settings: commerce }), online: computeTotals({ lines, method: 'online', settings: commerce }), cod: computeTotals({ lines, method: 'cod', settings: commerce }) });
  }
  if (path === '/api/checkout/discount') return fail('Discount codes are checked by the live store, not in this preview.');
  if (path === '/api/pin') {
    try {
      const res = await fetch('https://api.postalpincode.in/pincode/' + new URLSearchParams(url.split('?')[1]).get('pin'), { signal: AbortSignal.timeout(5000) });
      const po = (await res.json())?.[0]?.PostOffice?.[0];
      return ok(po ? { ok: true, city: po.District, state: po.State } : { ok: false });
    } catch { return ok({ ok: false }); }
  }
  if (path === '/api/otp/send') { sampleCode = String(1000 + Math.floor(Math.random() * 9000)); return ok({ ok: true, testCode: sampleCode }); }
  if (path === '/api/otp/verify') return body.code === sampleCode ? ok({ ok: true, token: 'preview' }) : fail("That code isn't right");
  if (path === '/api/checkout/create') {
    const check = validateCustomer(body.customer);
    if (!check.ok) return fail('Check the highlighted fields.', 400, { fields: check.errors });
    const items = buildLines(body.cart, products());
    const t = computeTotals({ lines: items, method: body.method, settings: commerce });
    const now = new Date().toISOString();
    const order = { ...check.data, ...t, order_number: 'BR-PREVIEW-' + (orders.length + 1), status: 'confirmed', stage: 'confirmed', stage_times: { placed: now, confirmed: now }, created_at: now, items, payment_method: body.method, amount_paid: t.due_now };
    orders.push(order);
    return ok({ done: true, redirect: '/checkout/success' });
  }
  if (path === '/api/track') {
    const who = String(body.contact || '').trim().toLowerCase();
    const o = orders.find((x) => x.order_number === String(body.orderNumber || '').trim().toUpperCase() && (x.email === who || x.phone === normalisePhone(who)));
    return o ? ok({ order: publicOrder(o) }) : fail('No order matches those details. In this preview, only orders you place here can be tracked.', 404);
  }
  if (path === '/api/checkout/abandoned') return ok({ ok: true });
  if (path === '/api/wishlist') return ok({ ok: true });
  if (path === '/api/messages') return ok({ ok: true, reference: 'PREVIEW (nothing was sent)' });
  return fail('This part needs the live store.');
}
export async function api(url, body) {
  try { return await answer(url, body); } catch (e) { return fail(e.message || 'Something went wrong.', e.status || 400); }
}
