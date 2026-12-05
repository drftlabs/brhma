// Dashboard maths. Pure code: give it orders, get the numbers.
// A "sale" is a confirmed order that has not been cancelled or refunded. Orders are dated by when they were placed.
import { isSale } from './stats';
import { amountDue } from './pricing';
import { startOfBucket, toLocal } from './ranges';

const sum = (rows, f) => rows.reduce((s, r) => s + (Number(f(r)) || 0), 0);
export const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const avg = (a, b) => (b ? Math.round(a / b) : 0);
const pieces = (o) => sum(o.items || [], (i) => i.qty);
const who = (o) => String(o.email || '').trim().toLowerCase() || o.phone;

function group(sales, keyOf, extra = () => ({})) {
  const map = new Map();
  for (const o of sales) {
    const k = keyOf(o) || 'Not given';
    const g = map.get(k) || { name: k, orders: 0, revenue: 0, units: 0, prepaid: 0, cod: 0, ...extra(o) };
    g.orders += 1; g.revenue += o.total; g.units += pieces(o); g[o.payment_method === 'cod' ? 'cod' : 'prepaid'] += 1;
    map.set(k, g);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

export function summarise(orders, earlierBuyers = new Set()) {
  const placed = orders.filter((o) => o.status !== 'pending_payment');
  const sales = orders.filter(isSale);
  const pre = sales.filter((o) => o.payment_method === 'online');
  const cod = sales.filter((o) => o.payment_method === 'cod');
  const partPaid = cod.filter((o) => o.due_now > 0);
  const cancelled = orders.filter((o) => o.status === 'cancelled' && (o.stage_times?.confirmed || o.amount_paid > 0));
  const refunded = orders.filter((o) => o.status === 'refunded');
  const unpaid = orders.filter((o) => o.status === 'pending_payment');
  const revenue = sum(sales, (o) => o.total);
  const buyers = new Set(sales.map(who));
  const returning = [...buyers].filter((b) => earlierBuyers.has(b) || sales.filter((o) => who(o) === b).length > 1);
  const hours = (list, from, to) => { const spans = list.filter((o) => o[from] && o[to]).map((o) => (new Date(o[to]) - new Date(o[from])) / 3600000); return spans.length ? Math.round(sum(spans, (x) => x) / spans.length) : null; };
  const allCod = placed.filter((o) => o.payment_method === 'cod');
  const prepaidTried = orders.filter((o) => o.payment_method === 'online');
  return {
    sales: {
      revenue, orders: sales.length, units: sum(sales, pieces), average: avg(revenue, sales.length),
      unitsPerOrder: sales.length ? Math.round((sum(sales, pieces) / sales.length) * 100) / 100 : 0,
      itemsValue: sum(sales, (o) => o.subtotal), discounts: sum(sales, (o) => (o.discount_amount || 0) + (o.bundle_discount || 0) + (o.prepaid_discount || 0)), shipping: sum(sales, (o) => o.shipping), codCharges: sum(sales, (o) => o.cod_fee),
    },
    money: {
      received: sum(sales, (o) => o.amount_paid), codDue: sum(cod, amountDue), codCollected: sum(cod.filter((o) => o.cod_collected_at), (o) => o.total - (o.due_now || 0)),
      cancelledOrders: cancelled.length, cancelledValue: sum(cancelled, (o) => o.total), refundedOrders: refunded.length, refundedValue: sum(refunded, (o) => o.total),
      cancelRate: pct(cancelled.length, placed.length),
    },
    payments: {
      prepaidOrders: pre.length, prepaidValue: sum(pre, (o) => o.total), prepaidAverage: avg(sum(pre, (o) => o.total), pre.length),
      codOrders: cod.length, codValue: sum(cod, (o) => o.total), codAverage: avg(sum(cod, (o) => o.total), cod.length),
      codPartPaid: partPaid.length, codFull: cod.length - partPaid.length, prepaidShare: pct(pre.length, sales.length), codShare: pct(cod.length, sales.length),
      codCancelRate: pct(cancelled.filter((o) => o.payment_method === 'cod').length, allCod.length),
      // Online orders where the payment window was opened but no payment arrived.
      unfinished: unpaid.length, unfinishedValue: sum(unpaid, (o) => o.total),
      onlineSuccess: pct(prepaidTried.filter((o) => o.status !== 'pending_payment').length, prepaidTried.length),
    },
    customers: { buyers: buyers.size, returning: returning.length, fresh: buyers.size - returning.length },
    fulfilment: { hoursToShip: hours(sales, 'created_at', 'shipped_at'), hoursToDeliver: hours(sales, 'shipped_at', 'delivered_at') },
  };
}

export function breakdowns(orders) {
  const sales = orders.filter(isSale);
  const products = new Map(); const sizes = new Map();
  for (const o of sales) for (const i of o.items || []) {
    for (const [map, k] of [[products, i.name], [sizes, i.size]]) {
      const g = map.get(k) || { name: k, units: 0, revenue: 0 };
      g.units += i.qty; g.revenue += i.qty * i.price; map.set(k, g);
    }
  }
  const statuses = new Map();
  for (const o of orders) statuses.set(o.status, (statuses.get(o.status) || 0) + 1);
  return {
    products: [...products.values()].sort((a, b) => b.units - a.units),
    sizes: [...sizes.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    states: group(sales, (o) => String(o.state || '').trim()).slice(0, 15),
    cities: group(sales, (o) => String(o.city || '').trim()).slice(0, 15),
    codes: group(sales.filter((o) => o.discount_code), (o) => o.discount_code, () => ({ discount: 0 })).map((g) => ({ ...g, discount: sum(sales.filter((o) => o.discount_code === g.name), (o) => o.discount_amount) })),
    statuses: [...statuses.entries()].sort((a, b) => b[1] - a[1]),
  };
}

/** One row per hour, day, week or month, including the empty ones. */
export function series(orders, traffic, keys, bucket) {
  const rows = new Map(keys.map((k) => [k, { key: k, revenue: 0, orders: 0, units: 0, prepaid: 0, cod: 0, prepaidValue: 0, codValue: 0, discounts: 0, cancelled: 0, visits: 0, carts: 0, checkouts: 0 }]));
  for (const o of orders) {
    const r = rows.get(toLocal(startOfBucket(new Date(o.created_at).getTime(), bucket)));
    if (!r) continue;
    if (o.status === 'cancelled') r.cancelled += 1;
    if (!isSale(o)) continue;
    r.revenue += o.total; r.orders += 1; r.units += pieces(o); r.discounts += (o.discount_amount || 0) + (o.bundle_discount || 0) + (o.prepaid_discount || 0);
    const side = o.payment_method === 'cod' ? 'cod' : 'prepaid';
    r[side] += 1; r[side + 'Value'] += o.total;
  }
  for (const b of traffic?.buckets || []) { const r = rows.get(b.k); if (r) Object.assign(r, { visits: b.visits, carts: b.carts, checkouts: b.checkouts }); }
  return [...rows.values()];
}

/** Sales by hour of day and by weekday, to show when people buy. */
export function patterns(orders) {
  const hour = Array.from({ length: 24 }, (_, h) => ({ name: h, orders: 0, revenue: 0 }));
  const day = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((name) => ({ name, orders: 0, revenue: 0 }));
  for (const o of orders.filter(isSale)) {
    const d = new Date(new Date(o.created_at).getTime() + 330 * 60000);
    for (const r of [hour[d.getUTCHours()], day[(d.getUTCDay() + 6) % 7]]) { r.orders += 1; r.revenue += o.total; }
  }
  return { hour, day };
}

export function funnel(traffic, summary) {
  if (!traffic) return null;
  return { visits: traffic.visits, carts: traffic.carts, checkouts: traffic.checkouts, recheckouts: traffic.recheckouts, orders: summary.sales.orders, prepaid: summary.payments.prepaidOrders, cod: summary.payments.codOrders };
}
/** Adds the number of orders to each traffic source or device, matched by the visit that placed it. */
export function withOrders(groups, orders) {
  const bySession = new Map();
  for (const o of orders.filter(isSale)) if (o.session_id) bySession.set(o.session_id, [...(bySession.get(o.session_id) || []), o]);
  return (groups || []).map(({ buying, ...g }) => {
    const mine = (buying || []).flatMap((s) => bySession.get(s) || []);
    return { ...g, orders: mine.length, revenue: sum(mine, (o) => o.total), conversion: pct(mine.length, g.visits) };
  });
}
