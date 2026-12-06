import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.SUPABASE_SERVICE_ROLE_KEY = 'unit-test-only';
const { buildLines, computeTotals } = await import('../lib/pricing.js');
const { bundleDiscount, bundleOff, lineOf, pairSlugOf, isComboPair, BUNDLE_PERCENT } = await import('../lib/bundle.js');
const { planOrderEdit } = await import('../lib/order-edit.js');
const seed = JSON.parse(fs.readFileSync(new URL('../lib/seed-products.json', import.meta.url), 'utf8'));

const sz = (names, n = 5) => Object.fromEntries(names.map((s) => [s, n]));
const rows = seed.map((p, i) => ({ id: '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0'), slug: p.slug, name: p.name, price: p.price, images: p.images, colors: [], active: true, content: p.content, sizes: sz(Object.keys(p.sizes)) }));
const by = (slug) => rows.find((r) => r.slug === slug);
const orbitT = by('orbit-tee'); const tideT = by('tide-tee');
const orbitJ = by('orbit'); const orbitH = by('orbit-hoodie'); const tideH = by('tide-hoodie'); const tideJ = by('tide');
const S = { shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 0, cod_upfront_percent: 0, prepaid_discount_type: 'none' };
const line = (p, size, bundle = '', qty = 1) => ({ productId: p.id, size, qty, ...(bundle ? { bundle } : {}) });

test('catalogue: five hoodies, each paired with its jogger', () => {
  assert.equal(rows.length, 20);
  for (const h of rows.filter((r) => lineOf(r) === 'hoodie')) {
    assert.equal(h.price, 3499); assert.deepEqual(Object.keys(h.sizes), ['S', 'M', 'L', 'XL', 'XXL']);
    const j = by(pairSlugOf(h)); assert.ok(j, h.slug + ' has a jogger'); assert.equal(lineOf(j), 'jogger'); assert.equal(pairSlugOf(j), h.slug);
    assert.equal(h.content.element, j.content.element);
    const sp = seed.find((x) => x.slug === h.slug);
    assert.equal(h.content.piece.length, 2); assert.equal(sp.description.split(/\n\n/).length, 3); assert.ok(sp.details.every((d) => d.includes(': ')));
    assert.ok(!/480|GSM/i.test(JSON.stringify(sp)), 'fabric weight is not stated as fact');
    for (const im of [...sp.images, ...sp.extra_images]) assert.ok(fs.existsSync(new URL('../public' + im, import.meta.url)), im);
    assert.equal(sp.images.length + sp.extra_images.length, 5);
  }
});

test('catalogue: five heavyweight tees at 2,100, back photo first, each paired with its jogger', () => {
  const tees = rows.filter((r) => lineOf(r) === 'tee' && r.content.batch !== 'oversized');
  assert.equal(tees.length, 5);
  for (const t of tees) {
    assert.equal(t.price, 2100); assert.deepEqual(Object.keys(t.sizes), ['S', 'M', 'L', 'XL', 'XXL']);
    const j = by(pairSlugOf(t)); assert.ok(j, t.slug + ' has a jogger'); assert.equal(lineOf(j), 'jogger'); assert.equal(t.content.element, j.content.element);
    const sp = seed.find((x) => x.slug === t.slug);
    assert.match(sp.images[0], /-tee-back\.jpg$/); assert.match(sp.extra_images[0], /-tee-front\.jpg$/);
    assert.equal(t.content.piece.length, 2); assert.equal(t.content.zooms.length, 3); assert.equal(sp.description.split(/\n\n/).length, 3);
    assert.ok(sp.details.every((d) => d.includes(': ')));
    for (const im of [...sp.images, ...sp.extra_images]) assert.ok(fs.existsSync(new URL('../public' + im, import.meta.url)), im);
  }
  assert.equal(lineOf({ slug: 'x-tee' }), 'tee'); assert.equal(pairSlugOf({ slug: 'x-tee' }), 'x');
});

test('catalogue: five oversized tees, front photo first, each paired with its jogger like the heavyweight tee', () => {
  const tees = rows.filter((r) => r.slug.endsWith('-street-tee'));
  assert.equal(tees.length, 5);
  for (const t of tees) {
    assert.equal(lineOf(t), 'tee'); assert.equal(t.content.batch, 'oversized'); assert.equal(t.price, 2100);
    assert.deepEqual(Object.keys(t.sizes), ['S', 'M', 'L', 'XL', 'XXL']); assert.ok(Object.values(seed.find((x) => x.slug === t.slug).sizes).every((n) => n === 0));
    assert.match(seed.find((x) => x.slug === t.slug).sku, /^BR-D01-ST-[A-Z]{3}$/); assert.match(t.name, /Oversized Tee$/);
    const j = by(pairSlugOf(t)); assert.ok(j && lineOf(j) === 'jogger', t.slug + ' has a jogger'); assert.equal(pairSlugOf({ slug: t.slug }), t.slug.replace('-street-tee', ''));
    assert.ok(isComboPair(t, j) && isComboPair(j, t));
    const sp = seed.find((x) => x.slug === t.slug);
    assert.match(sp.images[0], /-street-tee-front\.jpg$/); assert.equal(sp.extra_images.length, 2);
    assert.equal(t.content.piece.length, 2); assert.equal(t.content.zooms.length, 3); assert.equal(sp.description.split(/\n\n/).length, 2);
    assert.ok(sp.details.every((d) => d.includes(': ')));
    for (const im of [...sp.images, ...sp.extra_images]) assert.ok(fs.existsSync(new URL('../public' + im, import.meta.url)), im);
  }
  for (const el of ['orbit', 'slipstream', 'ember', 'tide', 'terrain']) assert.equal(rows.filter((r) => lineOf(r) === 'tee' && pairSlugOf(r) === el).length, 2, el + ' has two tees');
});

test('combo: an oversized tee and its jogger get 20% off the pair', () => {
  const t = by('orbit-street-tee'); const lines = buildLines([line(t, 'M', 'bunX'), line(orbitJ, '32', 'bunX')], rows);
  assert.equal(bundleDiscount(lines), Math.round((t.price + orbitJ.price) * 0.2));
  assert.equal(bundleDiscount(buildLines([line(t, 'M', 'bunY'), line(by('tide'), '32', 'bunY')], rows)), 0, 'a different element is no combo');
});

test('combo: a tee and its jogger get 20% off the pair, in either order', () => {
  for (const cart of [[line(orbitT, 'M', 'bun1'), line(orbitJ, '32', 'bun1')], [line(orbitJ, '32', 'bun1'), line(orbitT, 'M', 'bun1')]]) {
    const lines = buildLines(cart, rows);
    const t = computeTotals({ lines, method: 'online', settings: S });
    assert.equal(t.subtotal, 2100 + 3100); assert.equal(t.bundle_discount, bundleOff(2100, 3100)); assert.equal(t.bundle_discount, 1040);
    assert.equal(t.total, 5200 - 1040);
  }
});

test('combo: a tee and a hoodie, or a tee of another element, never form a combo', () => {
  const none = (cart) => { const l = buildLines(cart, rows); assert.ok(l.every((x) => !x.bundle)); };
  none([line(orbitT, 'M', 'bun1'), line(orbitH, 'M', 'bun1')]);
  none([line(orbitT, 'M', 'bun1'), line(tideJ, '32', 'bun1')]);
  none([line(orbitT, 'M', 'bun1'), line(tideT, 'M', 'bun1')]);
  assert.equal(isComboPair(orbitT, orbitJ), true); assert.equal(isComboPair(orbitJ, orbitH), true);
  assert.equal(isComboPair(orbitT, orbitH), false); assert.equal(isComboPair(orbitT, tideJ), false);
});

test('combo: one jogger can be in only one combo, with the tee or the hoodie', () => {
  const lines = buildLines([line(orbitT, 'M', 'bun1'), line(orbitJ, '32', 'bun1'), line(orbitH, 'M', 'bun2'), line(orbitJ, '34', 'bun2')], rows);
  assert.equal(computeTotals({ lines, method: 'online', settings: S }).bundle_discount, 1040 + 1320);
});

test('combo: 20% comes off only the two bundled lines', () => {
  const lines = buildLines([line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1')], rows);
  assert.equal(lines.length, 2); assert.ok(lines.every((l) => l.bundle === 'bun1'));
  const t = computeTotals({ lines, method: 'online', settings: S });
  assert.equal(t.subtotal, 3499 + 3100); assert.equal(BUNDLE_PERCENT, 20);
  assert.equal(t.bundle_discount, bundleOff(3499, 3100)); assert.equal(t.bundle_discount, 1320);
  assert.equal(t.total, 6599 - 1320); assert.equal(t.shipping, 0);
});

test('combo: another hoodie, jogger or item keeps its full price', () => {
  const cart = [line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1'), line(orbitH, 'M'), line(tideJ, '34'), line(tideH, 'L')];
  const lines = buildLines(cart, rows);
  assert.equal(lines.length, 5, 'same hoodie and size stays a separate line');
  const t = computeTotals({ lines, method: 'online', settings: S });
  assert.equal(t.subtotal, 3499 + 3100 + 3499 + 3100 + 3499);
  assert.equal(t.bundle_discount, 1320, 'only the pair is discounted');
});

test('combo: two combos are each discounted', () => {
  const lines = buildLines([line(orbitH, 'M', 'a111'), line(orbitJ, '32', 'a111'), line(tideH, 'L', 'b222'), line(tideJ, '34', 'b222')], rows);
  assert.equal(computeTotals({ lines, method: 'online', settings: S }).bundle_discount, 2640);
});

test('combo: anything that is not a matching hoodie + jogger loses the discount, never gains it', () => {
  const none = (cart) => { const l = buildLines(cart, rows); assert.ok(l.every((x) => !x.bundle)); assert.equal(computeTotals({ lines: l, method: 'online', settings: S }).bundle_discount, 0); return l; };
  none([line(orbitH, 'M', 'bun1')]); // one half only
  none([line(orbitH, 'M', 'bun1'), line(tideJ, '32', 'bun1')]); // different elements
  none([line(orbitH, 'M', 'bun1'), line(tideH, 'M', 'bun1')]); // two hoodies
  none([line(orbitJ, '32', 'bun1'), line(tideJ, '32', 'bun1')]); // two joggers
  none([line(orbitH, 'M', 'bun1', 2), line(orbitJ, '32', 'bun1')]); // quantity 2
  none([line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1'), line(tideJ, '30', 'bun1')]); // three lines
  none([line(orbitH, 'M', 'x'), line(orbitJ, '32', 'x')]); // id too short to be one
});

test('combo: sizes are checked per piece and stock still counts both a bundled and a loose piece', () => {
  assert.throws(() => buildLines([line(orbitH, '32', 'bun1'), line(orbitJ, '32', 'bun1')], rows), /valid size/);
  const low = rows.map((r) => (r.slug === 'orbit-hoodie' ? { ...r, sizes: { ...r.sizes, M: 1 } } : r));
  assert.throws(() => buildLines([line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1'), line(orbitH, 'M')], low), /only 1 left/);
});

test('combo: a code and the prepaid discount work on what is left after the combo', () => {
  const lines = buildLines([line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1')], rows);
  const code = { active: true, type: 'percent', value: 10, used: 0, min_order: 0, code: 'X' };
  const t = computeTotals({ lines, discount: code, method: 'online', settings: { ...S, prepaid_discount_type: 'flat', prepaid_discount_value: 100 } });
  assert.equal(t.bundle_discount, 1320); assert.equal(t.discount_amount, Math.round((6599 - 1320) * 0.1));
  assert.equal(t.total, 6599 - 1320 - t.discount_amount - 100);
  // a code on a loose item beside a combo is worked out on the loose item at full price plus the combo's discounted price
  const mixed = buildLines([line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1'), line(tideH, 'L')], rows);
  assert.equal(computeTotals({ lines: mixed, discount: code, method: 'online', settings: S }).discount_amount, Math.round((6599 + 3499 - 1320) * 0.1));
});

test('combo: removing one half in an order edit takes the discount off the other', () => {
  const lines = buildLines([line(orbitH, 'M', 'bun1'), line(orbitJ, '32', 'bun1')], rows);
  const t = computeTotals({ lines, method: 'cod', settings: S });
  const order = { status: 'processing', stage: 'confirmed', payment_method: 'cod', amount_paid: 0, items: lines, subtotal: t.subtotal, bundle_discount: t.bundle_discount, discount_amount: 0, prepaid_discount: 0, shipping: t.shipping, cod_fee: t.cod_fee, total: t.total, due_now: t.due_now, discount_code: null };
  const same = planOrderEdit({ order, input: { items: lines.map((l) => ({ ...l })) }, products: rows, commerce: S });
  assert.equal(same.totals.total, order.total); assert.equal(same.changed, false);
  const half = planOrderEdit({ order, input: { items: [{ ...lines[0] }] }, products: rows, commerce: S });
  assert.equal(half.totals.bundle_discount, 0); assert.equal(half.totals.total, 3499);
  const sizeChange = planOrderEdit({ order, input: { items: [{ ...lines[0], size: 'L' }, { ...lines[1] }] }, products: rows, commerce: S });
  assert.equal(sizeChange.totals.bundle_discount, 1320); assert.equal(sizeChange.totals.total, order.total);
});

test('bundleDiscount only trusts exact pairs of one', () => {
  assert.equal(bundleDiscount([{ bundle: 'q', qty: 1, price: 1000 }, { bundle: 'q', qty: 1, price: 1000 }]), 400);
  assert.equal(bundleDiscount([{ bundle: 'q', qty: 2, price: 1000 }, { bundle: 'q', qty: 1, price: 1000 }]), 0);
  assert.equal(bundleDiscount([{ bundle: 'q', qty: 1, price: 1000 }]), 0);
  assert.equal(bundleDiscount([{ qty: 1, price: 1000 }, { qty: 1, price: 1000 }]), 0);
});
