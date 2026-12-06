// Pure money rules in whole rupees. The server result is the only one that counts.
import { bundleDiscount, isBundleId, isComboPair } from './bundle.js';
export class CheckoutError extends Error {
  constructor(message, status = 400, extra = {}) { super(message); this.status = status; this.extra = extra; }
}

/** Builds order lines from database products. Nothing priced by the browser is trusted. */
export function buildLines(cart, products) {
  if (!Array.isArray(cart) || !cart.length) throw new CheckoutError('Your bag is empty.');
  if (cart.length > 20) throw new CheckoutError('Too many items in one order.');
  const find = (id) => {
    const p = products.find((x) => x.id === id && x.active !== false);
    if (!p) throw new CheckoutError('A product in your bag is no longer available.', 409);
    return p;
  };
  const items = cart.map((c) => {
    const qty = Number(c.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw new CheckoutError('Quantity must be between 1 and 10.');
    return { productId: String(c.productId), size: String(c.size), color: c.color ? String(c.color) : '', qty, bundle: isBundleId(c.bundle) ? c.bundle : '' };
  });
  // An element combo keeps its 20% only when it is exactly one cargo jogger and its matching hoodie or tee, one of each.
  // Anything else (a missing half, a different element, two of one piece) is simply priced without the combo.
  const groups = new Map();
  for (const it of items) if (it.bundle) groups.set(it.bundle, [...(groups.get(it.bundle) || []), it]);
  for (const g of groups.values()) {
    const ps = g.length === 2 ? g.map((it) => find(it.productId)) : [];
    const ok = g.length === 2 && g.every((it) => it.qty === 1) && ps.every(Boolean) && isComboPair(ps[0], ps[1]);
    if (!ok) for (const it of g) it.bundle = '';
  }
  const merged = new Map();
  for (const c of items) {
    const key = [c.productId, c.size, c.color || '', c.bundle].join('|');
    const prev = merged.get(key);
    merged.set(key, { ...c, qty: c.qty + (prev?.qty || 0) });
  }
  const perSize = new Map();
  const lines = [...merged.values()].map((c) => {
    const p = find(c.productId);
    if (!Object.prototype.hasOwnProperty.call(p.sizes || {}, c.size)) throw new CheckoutError(`${p.name}: choose a valid size.`);
    if (c.color && (p.colors || []).length && !p.colors.includes(c.color)) throw new CheckoutError(`${p.name}: choose a valid colour.`);
    const k = p.id + '|' + c.size;
    const need = (perSize.get(k) || 0) + c.qty;
    perSize.set(k, need);
    const have = Number(p.sizes[c.size]) || 0;
    if (need > have) throw new CheckoutError(have > 0 ? `${p.name}, size ${c.size}: only ${have} left.` : `${p.name}, size ${c.size} is sold out.`, 409);
    return { productId: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || '', size: c.size, color: c.color, qty: c.qty, price: p.price, ...(c.bundle ? { bundle: c.bundle } : {}) };
  });
  return lines;
}

export function discountAmount(d, subtotal, now = new Date()) {
  if (!d || !d.active) throw new CheckoutError('That code is not valid.');
  if (d.expires_at && new Date(d.expires_at) < now) throw new CheckoutError('That code has expired.');
  if (d.max_uses != null && d.used >= d.max_uses) throw new CheckoutError('That code has been fully used.');
  if (subtotal < (d.min_order || 0)) throw new CheckoutError(`Add ₹${d.min_order - subtotal} more to use this code.`);
  const raw = d.type === 'percent' ? Math.round((subtotal * d.value) / 100) : d.value;
  return Math.max(0, Math.min(raw, subtotal));
}

/** Admin setting: rupees or percent off for paying online, from a minimum order value (after any code). */
export function prepaidDiscount(goods, s) {
  const type = s.prepaid_discount_type; const value = Number(s.prepaid_discount_value) || 0;
  if (!['flat', 'percent'].includes(type) || value <= 0 || goods < (Number(s.prepaid_discount_min) || 0)) return 0;
  let off = type === 'flat' ? value : Math.round((goods * value) / 100);
  const cap = Number(s.prepaid_discount_cap) || 0;
  if (type === 'percent' && cap > 0) off = Math.min(off, cap);
  return Math.max(0, Math.min(off, goods));
}

export function computeTotals({ lines, discount = null, method = 'online', settings, now, tokenAmount = 0 }) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  // The element combo comes off first and only for its two lines. A code then works on what is left.
  const bundle_discount = bundleDiscount(lines);
  const discount_amount = discount ? discountAmount(discount, subtotal - bundle_discount, now) : 0;
  const goods = subtotal - bundle_discount - discount_amount;
  if (method === 'cod' && !settings.cod_enabled) throw new CheckoutError('Cash on delivery is not available right now.');
  // Shipping is judged on the value after any code, and before the prepaid discount, so saving money never costs free shipping.
  const shipping = (method === 'cod' && settings.cod_free_shipping) || goods >= settings.free_shipping_min ? 0 : settings.shipping_fee;
  const cod_fee = method === 'cod' ? settings.cod_fee : 0;
  const prepaid_discount = method === 'online' ? prepaidDiscount(goods, settings) : 0;
  const total = goods - prepaid_discount + shipping + cod_fee;
  const pct = Math.max(0, Math.min(100, Number(settings.cod_upfront_percent) || 0));
  const pctDue = pct > 0 ? Math.max(1, Math.round((total * pct) / 100)) : 0;
  // An advance token (set by the risk check, never by the browser) is paid online now and taken off the balance. It never changes the total.
  const token = method === 'cod' ? Math.max(0, Math.min(Math.floor(Number(tokenAmount) || 0), total)) : 0;
  const due_now = method === 'online' ? total : token > 0 ? Math.min(total, Math.max(pctDue, token)) : pctDue;
  return { token_required: token > 0, subtotal, bundle_discount, discount_amount, prepaid_discount, shipping, cod_fee, total, due_now, due_on_delivery: total - due_now, free_shipping_gap: Math.max(0, settings.free_shipping_min - goods) };
}

/** What staff and customers see. A pure COD order is never shown as paid until collected. */
export function paymentState(o) {
  if (o.status === 'refunded') return 'Refunded';
  if (o.status === 'rto' || o.status === 'refused') return o.amount_paid > 0 ? `Not delivered (₹${o.amount_paid} paid)` : 'Not delivered';
  if (o.status === 'pending_payment') return 'Payment pending';
  if (o.payment_method === 'online') return 'Prepaid';
  if (o.cod_collected_at) return 'COD collected';
  if (o.amount_paid > 0) return `COD part-paid (₹${o.amount_paid} paid, ₹${o.total - o.amount_paid} due)`;
  return 'COD';
}
export const amountDue = (o) => (o.cod_collected_at || ['refunded', 'cancelled', 'rto', 'refused'].includes(o.status) ? 0 : Math.max(0, o.total - o.amount_paid));
