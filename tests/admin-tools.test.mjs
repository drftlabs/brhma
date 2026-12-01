import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, csvObjects, toCsv } from '../lib/csv.js';
import { exportProducts, productTemplate, planProducts } from '../lib/bulk-products.js';
import { exportStock, planStock, cleanChanges } from '../lib/bulk-stock.js';
import { ordersCsv } from '../lib/order-export.js';
import { groupByProduct } from '../lib/image-links.js';
import { resolveRange, resolveSlice, sliceNote, inSlice, fromLocal, toLocal, shiftMonths, bucketKeys, bucketFor, describe } from '../lib/ranges.js';
import { summarise, breakdowns, series, patterns, withOrders, funnel } from '../lib/dashboard.js';
import { buildDashboard } from '../lib/dashboard-report.js';

test('CSV reads quotes, new lines, Hindi, the Excel mark and exported formula guards', () => {
  const rows = [{ a: 'one, "two"\nthree', b: '=SUM(1)', c: 'आकाश' }];
  const text = '﻿' + toCsv([['a', 'a'], ['b', 'b'], ['c', 'c']], rows);
  assert.deepEqual(csvObjects(text).rows[0].data, rows[0]);
  assert.deepEqual(parseCsv('a,b\r\n1,\r\n'), [['a', 'b'], ['1', '']]);
  assert.equal(csvObjects('a,b\n\n,\n1,2\n').rows[0].line, 4);
  assert.throws(() => parseCsv('a\n"open'), /not closed/);
});

const product = { id: '11111111-1111-1111-1111-111111111111', slug: 'orbit', name: 'Orbit Cargo Jogger', sku: 'BR-01', price: 3100, compare_price: null, description: 'Line one\n\nLine two', details: ['Fit: relaxed'], images: ['/p/a.webp'], extra_images: ['/p/b.webp', '/p/c.webp'], colors: [], tags: ['new'], collection_id: null, active: true, featured: false, low_stock: 3, sort_order: 1, sizes: { 30: 4, 32: 0 }, content: { element: 'Space', hindi: 'आकाश', zooms: [{ x: 1 }] } };

test('uploading an unchanged product export changes nothing', () => {
  const plan = planProducts(exportProducts([product], []), [product], []);
  assert.deepEqual([plan.create.length, plan.update.length, plan.same, plan.errors.length, plan.ignored.length], [0, 0, 1, 0, 0]);
});
test('product edits change only filled cells and never stock; story fields are merged', () => {
  const plan = planProducts('slug,price,sizes,new_product_sizes,element,images\norbit,"₹3,400",30:999,30:999,Sky,/p/new.webp | https://x.test/2.jpg', [product]);
  const u = plan.update[0];
  assert.equal(u.row.price, 3400);
  assert.deepEqual(u.row.images, ['/p/new.webp', 'https://x.test/2.jpg']);
  assert.equal('sizes' in u.row, false);
  assert.deepEqual([u.row.content.element, u.row.content.hindi, u.row.content.zooms.length], ['Sky', 'आकाश', 1]);
  assert.equal('name' in u.row || 'description' in u.row, false);
  assert.deepEqual(plan.ignored, ['sizes']);
  assert.match(plan.warnings[0], /ignored/);
});
test('[clear] empties a value, and bad rows are reported without blocking good ones', () => {
  const plan = planProducts('slug,name,price,sku,tags,new_product_sizes,active,images\norbit,,,[clear],[clear],,,\nnew-one,New One,500,,,30:2 | 32:0,,\nbad,Bad,12.5,,,30:1,,\nbad2,Bad,100,,,,,\nbad3,Bad,100,,,30:1,maybe,\nbad4,Bad,100,,,30:1,,javascript:alert(1)\nnew-one,Again,500,,,30:1,,', [product]);
  assert.deepEqual([plan.update[0].row.sku, plan.update[0].row.tags], [null, []]);
  assert.equal(plan.create.length, 1);
  assert.deepEqual([plan.create[0].row.sizes, plan.create[0].row.active], [{ 30: 2, 32: 0 }, false]);
  assert.equal(plan.errors.length, 5);
});
test('product file guards', () => {
  assert.throws(() => planProducts('foo\n1', []), /column names/);
  assert.match(planProducts('name,price\nOrbit,100', [{ ...product, name: 'Orbit' }]).errors[0], /already exists/);
  assert.match(planProducts('slug,element_hindi\norbit,????', [product]).errors[0], /UTF-8/);
  assert.match(planProducts('slug,collection\norbit,nope', [product]).errors[0], /does not exist/);
  const t = planProducts(productTemplate(), []);
  assert.equal(t.create.length, 1);
  assert.equal(t.errors.length, 0);
});

test('stock file: set, add, stale rows and a second upload', () => {
  const file = exportStock([product]);
  assert.deepEqual([planStock(file, [product]).changes.length, planStock(file, [product]).same], [0, 2]);
  const edited = 'slug,size,current_stock,new_stock,add_stock\norbit,30,4,10,\norbit,32,0,,5\norbit,40,,3,';
  const plan = planStock(edited, [product]);
  assert.deepEqual(plan.changes.map((c) => [c.size, c.expected, c.value]), [['30', 4, 10], ['32', 0, 5], ['40', null, 3]]);
  // After applying, the same file must not add the delivery twice.
  const after = { ...product, sizes: { 30: 10, 32: 5, 40: 3 } };
  const again = planStock(edited, [after]);
  assert.deepEqual([again.changes.length, again.conflicts.length], [0, 3]);
});
test('stock file refuses bad rows', () => {
  const p = planStock('slug,size,current_stock,new_stock,add_stock\norbit,30,4,-1,\norbit,32,0,1,1\nnope,30,0,1,\norbit,32,0,,2', [product]);
  assert.equal(p.errors.length, 4); // the repeated size 32 is also an error
  assert.equal(p.changes.length, 0);
  assert.throws(() => cleanChanges([{ id: product.id, size: '30', expected: 4, value: -1 }]), /whole/);
  assert.throws(() => cleanChanges([]), /Nothing/);
  assert.equal(cleanChanges([{ id: product.id, size: '30', expected: null, value: 0, extra: 1 }])[0].extra, undefined);
});

const order = (over = {}) => ({ order_number: 'BR-1', created_at: '2026-12-01T04:30:00Z', status: 'paid', payment_method: 'online', total: 6300, subtotal: 6200, discount_amount: 0, shipping: 100, cod_fee: 0, amount_paid: 6300, due_now: 6300, name: 'A', email: 'A@x.in', phone: '9', city: 'Jaipur', state: 'Rajasthan', session_id: 's1', items: [{ name: 'Orbit', size: '30', qty: 2, price: 3100 }], ...over });
const set = [
  order(),
  order({ order_number: 'BR-2', email: 'a@x.in', payment_method: 'cod', status: 'processing', total: 3200, subtotal: 3100, amount_paid: 0, due_now: 0, session_id: 's2', items: [{ name: 'Tide', size: '32', qty: 1, price: 3100 }], created_at: '2026-12-01T18:45:00Z' }),
  order({ order_number: 'BR-3', email: 'b@x.in', status: 'cancelled', payment_method: 'cod', amount_paid: 0, stage_times: { confirmed: 'x' }, session_id: 's3' }),
  order({ order_number: 'BR-4', email: 'c@x.in', status: 'pending_payment', amount_paid: 0, session_id: 's4' }),
];

test('dashboard totals, payment split and funnel', () => {
  const s = summarise(set);
  assert.deepEqual([s.sales.revenue, s.sales.orders, s.sales.units, s.sales.average, s.sales.unitsPerOrder], [9500, 2, 3, 4750, 1.5]);
  assert.deepEqual([s.payments.prepaidOrders, s.payments.codOrders, s.payments.prepaidValue, s.payments.codValue, s.payments.prepaidShare], [1, 1, 6300, 3200, 50]);
  assert.deepEqual([s.money.received, s.money.codDue, s.money.cancelledOrders, s.payments.codCancelRate, s.payments.unfinished, s.payments.onlineSuccess], [6300, 3200, 1, 50, 1, 50]);
  assert.deepEqual([s.customers.buyers, s.customers.returning, s.customers.fresh], [1, 1, 0]);
  assert.equal(summarise([order()], new Set(['a@x.in'])).customers.returning, 1);
  assert.equal(summarise([]).sales.average, 0);
  assert.deepEqual(funnel({ visits: 10, carts: 5, checkouts: 4, recheckouts: 1 }, s), { visits: 10, carts: 5, checkouts: 4, recheckouts: 1, orders: 2, prepaid: 1, cod: 1 });
  assert.equal(funnel(null, s), null);
});
test('dashboard breakdowns, time rows and traffic matching', () => {
  const b = breakdowns(set);
  assert.deepEqual(b.products.map((p) => [p.name, p.units, p.revenue]), [['Orbit', 2, 6200], ['Tide', 1, 3100]]);
  assert.equal(b.states[0].orders, 2);
  // 04:30 UTC is 10:00 on 1 December in India; 18:45 UTC is 00:15 on 2 December.
  const keys = bucketKeys(fromLocal('2026-12-01'), fromLocal('2026-12-03'), 'day');
  const rows = series(set, { buckets: [{ k: '2026-12-02T00:00', visits: 7, carts: 1, checkouts: 1 }] }, keys, 'day');
  assert.deepEqual(rows.map((r) => [r.revenue, r.orders, r.cancelled, r.visits]), [[6300, 1, 1, 0], [3200, 1, 0, 7]]);
  assert.equal(patterns(set).hour[10].orders, 1);
  assert.equal(patterns(set).day[1].orders, 1); // Tuesday
  const [g] = withOrders([{ name: 'instagram.com', visits: 4, buying: ['s1', 's3', 's4'] }], set);
  assert.deepEqual([g.orders, g.revenue, g.conversion, 'buying' in g], [1, 6300, 25, false]);
});

const NOW = fromLocal('2026-12-01T21:56');
const show = (r) => [toLocal(r.from), toLocal(r.to)];
test('today is compared with the same hours yesterday', () => {
  const r = resolveRange({ preset: 'today' }, NOW);
  assert.deepEqual(show(r), ['2026-12-01T00:00', '2026-12-01T21:56']);
  assert.deepEqual(show(r.compare), ['2026-11-30T00:00', '2026-11-30T21:56']);
  assert.deepEqual(show(resolveRange({ preset: 'today', compare: 'week' }, NOW).compare), ['2026-11-24T00:00', '2026-11-24T21:56']);
  assert.equal(resolveRange({ preset: 'today', compare: 'none' }, NOW).compare, null);
});
test('presets and comparisons line up on the calendar', () => {
  assert.deepEqual(show(resolveRange({ preset: '7d' }, NOW).compare), ['2026-11-18T00:00', '2026-11-24T21:56']);
  const last = resolveRange({ preset: 'lastmonth' }, NOW);
  assert.deepEqual([...show(last), ...show(last.compare)], ['2026-11-01T00:00', '2026-12-01T00:00', '2026-10-01T00:00', '2026-11-01T00:00']);
  const month = resolveRange({ preset: 'month' }, fromLocal('2026-12-10T12:00'));
  assert.deepEqual(show(month.compare), ['2026-11-01T00:00', '2026-11-10T12:00']);
  assert.deepEqual(show(resolveRange({ preset: 'yesterday', compare: 'year' }, NOW).compare), ['2025-11-30T00:00', '2025-12-01T00:00']);
  assert.equal(toLocal(shiftMonths(fromLocal('2026-03-31T08:00'), -1)), '2026-02-28T08:00');
});
test('chosen dates and times', () => {
  const r = resolveRange({ preset: 'custom', fromDate: '2026-11-10', fromTime: '09:00', toDate: '2026-11-10', toTime: '17:59' }, NOW);
  assert.deepEqual([...show(r), ...show(r.compare)], ['2026-11-10T09:00', '2026-11-10T18:00', '2026-11-09T09:00', '2026-11-09T18:00']);
  assert.equal(describe(r.from, r.to), '10 Nov 2026 09:00 to 17:59');
  const c = resolveRange({ preset: 'custom', fromDate: '2026-11-10', toDate: '2026-11-12', compare: 'custom', compareFrom: '2026-10-01' }, NOW);
  assert.deepEqual(show(c.compare), ['2026-10-01T00:00', '2026-10-04T00:00']);
  assert.equal(describe(c.from, c.to), '10 Nov 2026 to 12 Nov 2026');
  assert.throws(() => resolveRange({ preset: 'custom', fromDate: '2026-11-31', toDate: '2026-12-01' }, NOW), /start/);
  assert.throws(() => resolveRange({ preset: 'custom', fromDate: '2026-11-10', toDate: '2026-11-09' }, NOW), /after/);
  assert.throws(() => resolveRange({ preset: 'custom', fromDate: '2020-01-01', toDate: '2026-11-09' }, NOW), /three years/);
  assert.throws(() => resolveRange({ preset: 'today', compare: 'custom' }, NOW), /compare/);
});
test('several chosen days compare with the same number of days before, at the same clock times', () => {
  const r = resolveRange({ preset: 'custom', fromDate: '2026-11-20', fromTime: '09:00', toDate: '2026-11-24' }, NOW);
  assert.deepEqual(show(r.compare), ['2026-11-15T09:00', '2026-11-20T00:00']);
  assert.equal(sliceNote(resolveSlice({})), '');
  assert.equal(sliceNote(resolveSlice({ days: '6,7', hourFrom: '18' })), 'Only Sat, Sun · 18:00 to 23:59');
});
test('hours, weekdays and grouping', () => {
  const night = resolveSlice({ hourFrom: '22', hourTo: '1' });
  assert.equal(inSlice('2026-12-01T18:45:00Z', night), true);
  assert.equal(inSlice('2026-12-01T04:30:00Z', night), false);
  assert.equal(inSlice('2026-12-01T04:30:00Z', resolveSlice({ days: '2' })), true);
  assert.equal(inSlice('2026-12-01T04:30:00Z', resolveSlice({ days: '6,7' })), false);
  assert.deepEqual(resolveSlice({ days: 'x', hourFrom: '99' }), { hourFrom: 0, hourTo: 23, days: [1, 2, 3, 4, 5, 6, 7] });
  assert.equal(bucketKeys(fromLocal('2026-12-01'), fromLocal('2026-12-02'), 'hour').length, 24);
  assert.deepEqual(bucketKeys(fromLocal('2026-12-02'), fromLocal('2026-12-09'), 'week'), ['2026-11-30T00:00', '2026-12-07T00:00']);
  assert.equal(bucketFor('hour', fromLocal('2026-01-01'), fromLocal('2026-12-01')), 'week'); // too many hours to draw
  assert.equal(bucketFor('', fromLocal('2026-12-01'), fromLocal('2026-12-02')), 'hour');
});

test('order export: one row per order, or per item without repeating order totals', () => {
  const two = order({ name: '=HYPERLINK("x")', items: [{ name: 'Orbit', size: '30', qty: 2, price: 3100 }, { name: 'Tide', size: '32', qty: 1, price: 3100 }] });
  const one = csvObjects(ordersCsv([two])).rows;
  assert.equal(one.length, 1);
  assert.equal(one[0].data['order_date_(ist)'], '2026-12-01');
  assert.equal(one[0].data['order_time_(ist)'], '10:00');
  assert.equal(one[0].data.pieces, '3');
  assert.ok(ordersCsv([two]).includes(`"'=HYPERLINK(""x"")"`));
  const items = csvObjects(ordersCsv([two], 'items')).rows;
  assert.deepEqual(items.map((r) => [r.data.item, r.data.item_value, r.data.order_total]), [['Orbit', '6200', '6300'], ['Tide', '3100', '']]);
});
test('uploaded photos group by file name', () => {
  const g = groupByProduct([{ file: 'Orbit-2.jpg', url: 'u2' }, { file: 'orbit-1.jpg', url: 'u1' }, { file: 'orbit 10.png', url: 'u10' }, { file: 'IMG.jpg', url: 'z' }]);
  assert.deepEqual(g.rows, [{ slug: 'orbit', images: 'u1', extra_images: 'u2 | u10', count: 3 }]);
  assert.deepEqual(g.unmatched, ['IMG.jpg']);
});

test('the whole dashboard is put together with filters and a comparison', () => {
  const range = resolveRange({ preset: 'today' }, NOW);
  const traffic = { visits: 20, visitors: 18, views: 50, seconds: 30, carts: 6, checkouts: 5, recheckouts: 1, buckets: [], sources: [{ name: 'Direct', visits: 20, buying: ['s1'] }], devices: [] };
  const base = { range, slice: resolveSlice({}), bucket: 'hour', now: { orders: [set[0]], traffic }, before: { orders: [], traffic: null }, history: [{ email: 'a@x.in', created_at: '2026-10-01T00:00:00Z' }],
    bags: [{ value: 3100, updated_at: '2026-12-01T05:00:00Z' }, { value: 3100, updated_at: new Date(NOW - 60000).toISOString() }], open: [set[1]], products: [{ name: 'Orbit', low_stock: 3, sizes: { 30: 0, 32: 9 } }], newMessages: 2, recent: [set[0]], time: NOW };
  const d = buildDashboard(base);
  assert.deepEqual([d.current.summary.sales.revenue, d.previous.summary.sales.revenue, d.current.funnel.recheckouts, d.current.funnel.prepaid, d.trafficReady], [6300, 0, 1, 1, true]);
  assert.equal(d.current.series.length, 22); // midnight to 9:56 pm
  assert.equal(d.current.summary.customers.returning, 1);
  assert.deepEqual([d.abandoned.count, d.abandoned.value, d.attention.toShip, d.attention.codToCollect, d.attention.lowCount], [1, 3100, 1, 3200, 1]);
  assert.equal(d.breakdowns.sources[0].orders, 1);
  // 10:00 India time is outside an evening-only filter.
  const evening = buildDashboard({ ...base, slice: resolveSlice({ hourFrom: '18', hourTo: '23' }) });
  assert.deepEqual([evening.current.summary.sales.orders, evening.current.series.length], [0, 4]);
  const noSql = buildDashboard({ ...base, range: resolveRange({ preset: 'today', compare: 'none' }, NOW), now: { orders: [], traffic: null }, before: null });
  assert.deepEqual([noSql.previous, noSql.current.funnel, noSql.trafficReady], [null, null, false]);
});
