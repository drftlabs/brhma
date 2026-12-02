// Pure money rules in whole rupees. The server result is the only one that counts.
export class CheckoutError extends Error {
  constructor(message, status = 400, extra = {}) { super(message); this.status = status; this.extra = extra; }
}

/** Builds order lines from database products. Nothing priced by the browser is trusted. */
export function buildLines(cart, products) {
  if (!Array.isArray(cart) || !cart.length) throw new CheckoutError('Your bag is empty.');
  if (cart.length > 20) throw new CheckoutError('Too many items in one order.');
  const merged = new Map();
  for (const c of cart) {
    const qty = Number(c.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw new CheckoutError('Quantity must be between 1 and 10.');
    const key = [c.productId, c.size, c.color || ''].join('|');
    const prev = merged.get(key);
    merged.set(key, { productId: String(c.productId), size: String(c.size), color: c.color ? String(c.color) : '', qty: qty + (prev?.qty || 0) });
  }
  const perSize = new Map();
  const lines = [...merged.values()].map((c) => {
    const p = products.find((x) => x.id === c.productId && x.active !== false);
    if (!p) throw new CheckoutError('A product in your bag is no longer available.', 409);
    if (!Object.prototype.hasOwnProperty.call(p.sizes || {}, c.size)) throw new CheckoutError(`${p.name}: choose a valid size.`);
    if (c.color && (p.colors || []).length && !p.colors.includes(c.color)) throw new CheckoutError(`${p.name}: choose a valid colour.`);
    const k = p.id + '|' + c.size;
    const need = (perSize.get(k) || 0) + c.qty;
    perSize.set(k, need);
    const have = Number(p.sizes[c.size]) || 0;
    if (need > have) throw new CheckoutError(have > 0 ? `${p.name}, size ${c.size}: only ${have} left.` : `${p.name}, size ${c.size} is sold out.`, 409);
    return { productId: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || '', size: c.size, color: c.color, qty: c.qty, price: p.price };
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

export function computeTotals({ lines, discount = null, method = 'online', settings, now }) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const discount_amount = discount ? discountAmount(discount, subtotal, now) : 0;
  const goods = subtotal - discount_amount;
  if (method === 'cod' && !settings.cod_enabled) throw new CheckoutError('Cash on delivery is not available right now.');
  // Shipping is judged on the value after any code, and before the prepaid discount, so saving money never costs free shipping.
  const shipping = (method === 'cod' && settings.cod_free_shipping) || goods >= settings.free_shipping_min ? 0 : settings.shipping_fee;
  const cod_fee = method === 'cod' ? settings.cod_fee : 0;
  const prepaid_discount = method === 'online' ? prepaidDiscount(goods, settings) : 0;
  const total = goods - prepaid_discount + shipping + cod_fee;
  const pct = Math.max(0, Math.min(100, Number(settings.cod_upfront_percent) || 0));
  const due_now = method === 'online' ? total : pct > 0 ? Math.max(1, Math.round((total * pct) / 100)) : 0;
  return { subtotal, discount_amount, prepaid_discount, shipping, cod_fee, total, due_now, due_on_delivery: total - due_now, free_shipping_gap: Math.max(0, settings.free_shipping_min - goods) };
}

/** What staff and customers see. A pure COD order is never shown as paid until collected. */
export function paymentState(o) {
  if (o.status === 'refunded') return 'Refunded';
  if (o.status === 'pending_payment') return 'Payment pending';
  if (o.payment_method === 'online') return 'Prepaid';
  if (o.cod_collected_at) return 'COD collected';
  if (o.amount_paid > 0) return `COD part-paid (₹${o.amount_paid} paid, ₹${o.total - o.amount_paid} due)`;
  return 'COD';
}
export const amountDue = (o) => (o.cod_collected_at || ['refunded', 'cancelled'].includes(o.status) ? 0 : Math.max(0, o.total - o.amount_paid));
