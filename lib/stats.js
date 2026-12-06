// Dashboard and analytics maths. Days are counted in India time.
export const RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', '7 days'], ['30d', '30 days']];
const IST = 330 * 60 * 1000;
const DAY = 86400000;

export function rangeFor(key, now = new Date()) {
  const midnight = Math.floor((now.getTime() + IST) / DAY) * DAY - IST;
  const spans = { today: [0, 1], yesterday: [1, 1], '7d': [6, 7], '30d': [29, 30] };
  const [back, days] = spans[key] || spans.today;
  const from = midnight - back * DAY;
  return { from: new Date(from).toISOString(), to: new Date(from + days * DAY).toISOString(), days, previousFrom: new Date(from - days * DAY).toISOString() };
}
export const istDay = (t) => new Date(new Date(t).getTime() + IST).toISOString().slice(0, 10);
export const isSale = (o) => !['pending_payment', 'cancelled', 'refunded', 'rto', 'refused'].includes(o.status);

export function orderStats(orders) {
  const sales = orders.filter(isSale);
  const revenue = sales.reduce((s, o) => s + o.total, 0);
  const units = sales.reduce((s, o) => s + o.items.reduce((n, i) => n + i.qty, 0), 0);
  const products = new Map(); const sizes = new Map();
  for (const o of sales) for (const i of o.items) {
    const p = products.get(i.name) || { name: i.name, units: 0, revenue: 0 };
    p.units += i.qty; p.revenue += i.qty * i.price; products.set(i.name, p);
    sizes.set(i.size, (sizes.get(i.size) || 0) + i.qty);
  }
  const collected = sales.reduce((s, o) => s + o.amount_paid, 0);
  return {
    orders: sales.length, revenue, units, average: sales.length ? Math.round(revenue / sales.length) : 0, collected,
    prepaid: sales.filter((o) => o.payment_method === 'online').length, cod: sales.filter((o) => o.payment_method === 'cod').length,
    cancelled: orders.filter((o) => o.status === 'cancelled').length, refunded: orders.filter((o) => o.status === 'refunded').length,
    topProducts: [...products.values()].sort((a, b) => b.units - a.units).slice(0, 8),
    sizes: [...sizes.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })),
  };
}

const top = (map, n = 8) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const bump = (map, k) => { if (k) map.set(k, (map.get(k) || 0) + 1); };
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

export function eventStats(events, orders) {
  const views = events.filter((e) => e.type === 'view' && e.duration == null);
  const timed = events.filter((e) => e.type === 'view' && e.duration != null);
  const sessions = (type) => new Set(events.filter((e) => e.type === type).map((e) => e.session_id));
  const all = new Set(views.map((e) => e.session_id));
  const sales = orders.filter(isSale);
  const pages = new Map(); const refs = new Map(); const utms = new Map(); const devices = new Map(); const places = new Map(); const days = new Map(); const seen = new Set();
  for (const e of views) {
    bump(pages, e.path);
    const d = istDay(e.created_at); days.set(d, (days.get(d) || 0) + 1);
    if (!seen.has(e.session_id)) { // count each visit once
      seen.add(e.session_id);
      bump(refs, host(e.referrer) || 'Direct'); bump(utms, e.utm_source); bump(devices, e.device); bump(places, [e.city, e.country].filter(Boolean).join(', '));
    }
  }
  return {
    visitors: new Set(views.map((e) => e.visitor_id)).size, visits: all.size, views: views.length,
    funnel: [['Visits', all.size], ['Added to bag', sessions('cart').size], ['Reached checkout', sessions('checkout').size], ['Purchased', new Set(sales.map((o) => o.session_id || o.id)).size]],
    conversion: all.size ? Math.round((sales.length / all.size) * 1000) / 10 : 0,
    // Total time divided by visits, from the time reported when each page is left.
    seconds: all.size ? Math.round(timed.reduce((s, e) => s + e.duration, 0) / all.size) : 0,
    pages: top(pages), referrers: top(refs), campaigns: top(utms), devices: top(devices), places: top(places),
    days: [...days.entries()].sort((a, b) => a[0].localeCompare(b[0])),
  };
}
