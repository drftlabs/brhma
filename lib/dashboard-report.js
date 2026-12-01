// Puts the dashboard together from rows already read from the database. Pure code, so it can be tested.
import { inSlice, sliceNote, bucketKeys, describe, fromLocal, localDay } from './ranges';
import { summarise, breakdowns, series, patterns, funnel, withOrders } from './dashboard';
import { amountDue, paymentState } from './pricing';

/** Hours or days that the time filter removes are left out of the chart and table. */
export function shownKeys(from, to, bucket, slice) {
  const keys = bucketKeys(from, to, bucket);
  if (bucket === 'hour') return keys.filter((k) => inSlice(fromLocal(k), slice));
  return bucket === 'day' ? keys.filter((k) => inSlice(fromLocal(k), { ...slice, hourFrom: 0, hourTo: 23 })) : keys;
}
const buyerKey = (o) => String(o.email || '').trim().toLowerCase() || o.phone;

/**
 * range, slice, bucket: the chosen filters. now / before: { orders, traffic, capped } for each period.
 * history: earlier confirmed orders. bags: saved checkouts. open: orders not finished yet.
 */
export function buildDashboard({ range, slice, bucket, now, before, history, bags, open, products, newMessages, recent, capped, time = Date.now() }) {
  const build = (data, from, to) => {
    const buyers = new Set(history.filter((o) => new Date(o.created_at).getTime() < from).map(buyerKey));
    const orders = data.orders.filter((o) => inSlice(o.created_at, slice));
    const summary = summarise(orders, buyers);
    const t = data.traffic;
    return {
      label: describe(from, to), fromDay: localDay(from), toDay: localDay(to - 60000), summary, funnel: funnel(t, summary),
      series: series(orders, t, shownKeys(from, to, bucket, slice), bucket),
      traffic: t && { visits: t.visits, visitors: t.visitors, views: t.views, seconds: t.seconds },
    };
  };
  const orders = now.orders.filter((o) => inSlice(o.created_at, slice));
  // Abandoned bags are dated by the last time the shopper changed them, and count after 30 quiet minutes.
  const kept = bags.filter((c) => inSlice(c.updated_at, slice));
  const left = kept.filter((c) => !c.recovered_order_id && new Date(c.updated_at).getTime() < time - 30 * 60000);
  const reminded = kept.filter((c) => c.reminder_sent_at);
  const low = products.flatMap((x) => Object.entries(x.sizes || {}).filter(([, n]) => Number(n) <= x.low_stock).map(([size, n]) => ({ name: x.name, size, left: Number(n) })));
  return {
    bucket, filterNote: sliceNote(slice), running: range.running, trafficReady: Boolean(now.traffic), capped: Boolean(capped || now.capped || before?.capped),
    current: build(now, range.from, range.to),
    previous: before ? build(before, range.compare.from, range.compare.to) : null,
    breakdowns: { ...breakdowns(orders), ...patterns(orders), sources: withOrders(now.traffic?.sources, orders), devices: withOrders(now.traffic?.devices, orders) },
    abandoned: { count: left.length, value: left.reduce((s, c) => s + c.value, 0), reminded: reminded.length, recovered: reminded.filter((c) => c.recovered_order_id).length },
    attention: {
      toShip: open.filter((o) => ['paid', 'processing'].includes(o.status)).length,
      codToCollect: open.filter((o) => o.payment_method === 'cod').reduce((s, o) => s + amountDue(o), 0),
      newMessages, lowCount: low.length, low: low.sort((a, b) => a.left - b.left).slice(0, 20),
    },
    recent: recent.map((o) => ({ id: o.id, order_number: o.order_number, name: o.name, total: o.total, status: o.status, payment: paymentState(o), created_at: o.created_at })),
  };
}
