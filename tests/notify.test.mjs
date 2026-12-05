import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-secret-key-for-signing';
const { orderLinkToken, readOrderLink, recoveryToken, readRecoveryToken } = await import('../lib/tokens.js');
const { buildMessage, clean, itemsText, paymentText, sendOnce, sendTemplate } = await import('../lib/notify.js');
const { reminderDue, inSendingHours, newRecoveryCode } = await import('../lib/recovery.js');
const { editState, planOrderEdit, productsWithOwnStock } = await import('../lib/order-edit.js');

const ID = '3f2b8c1e-9a47-4d52-8e6b-0c1d2e3f4a5b';
const order = (o = {}) => ({
  id: ID, order_number: 'BR-100245', name: 'Asha Verma', phone: '9876543210', status: 'processing', stage: 'confirmed', payment_method: 'cod', amount_paid: 0, total: 3199, subtotal: 3100, discount_amount: 0, prepaid_discount: 0, shipping: 0, cod_fee: 99, due_now: 0, discount_code: null, stock_deducted: true,
  items: [{ productId: 'p1', name: 'Orbit Tee', size: '32', color: '', qty: 1, price: 3100 }], courier: 'Delhivery', tracking_number: 'AWB123', ...o,
});
const products = [
  { id: 'p1', slug: 'orbit', name: 'Orbit Tee', price: 3100, images: ['a.jpg'], sizes: { 30: 0, 32: 2, 34: 5 }, colors: [], active: true },
  { id: 'p2', slug: 'ember', name: 'Ember Tee', price: 2500, images: ['b.jpg'], sizes: { 32: 3 }, colors: ['black', 'sand'], active: true },
];
const commerce = { shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 99, cod_upfront_percent: 0, prepaid_discount_type: 'none', cod_free_shipping: false };

test('order links open one order and cannot be changed', () => {
  const t = orderLinkToken(ID);
  assert.equal(t.length, 52);
  assert.equal(readOrderLink(t), ID);
  assert.equal(readOrderLink(t.slice(0, 51) + (t.endsWith('0') ? '1' : '0')), null);
  assert.equal(readOrderLink(orderLinkToken('00000000-0000-4000-8000-000000000000')), '00000000-0000-4000-8000-000000000000');
  assert.equal(readOrderLink('x'.repeat(52)), null);
  assert.equal(readOrderLink(''), null);
  assert.equal(readOrderLink(t.toUpperCase()), null);
});
test('recovery links are signed per checkout', () => {
  const t = recoveryToken('sess-1234abcd');
  assert.equal(readRecoveryToken(t), 'sess-1234abcd');
  assert.equal(readRecoveryToken(t.replace('sess', 'SESS')), null);
  assert.equal(readRecoveryToken('sess-1234abcd.' + 'a'.repeat(20)), null);
  assert.equal(readRecoveryToken('nodot'), null);
});

test('template values never hold line breaks and always have a value', () => {
  assert.equal(clean('a\nb\t c    d'), 'a b c d');
  assert.equal(clean(''), '-');
  assert.equal(clean('x'.repeat(200), 10).length, 10);
});
test('order message: brand-safe values in the order the template expects', () => {
  const m = buildMessage('order_placed', order());
  assert.equal(m.name, 'brhma_order_confirmed');
  assert.deepEqual(m.params, ['Asha', 'BR-100245', 'Orbit Tee × 1', '₹3,199', 'Cash on delivery, pay ₹3,199 on delivery']);
  assert.equal(m.button, orderLinkToken(ID));
  assert.ok(m.params.every((p) => !/[\n\t]/.test(p)));
});
test('shipped message carries courier and tracking number', () => {
  const m = buildMessage('order_shipped', order({ status: 'shipped' }));
  assert.equal(m.name, 'brhma_order_shipped');
  assert.deepEqual(m.params, ['Asha', 'BR-100245', 'Delhivery', 'AWB123']);
});
test('cart reminder values', () => {
  const m = buildMessage('cart_recovery', { checkout: { session_id: 'sess-1234abcd', name: 'ravi kumar', cart: [{ name: 'Orbit Tee', qty: 1 }, { name: 'Ember Tee', qty: 2 }] }, percent: 5, hours: 24 });
  assert.deepEqual(m.params, ['ravi', 'Orbit Tee × 1 + 1 more', '24', '5']);
  assert.equal(readRecoveryToken(m.button), 'sess-1234abcd');
});
test('items and payment wording', () => {
  assert.equal(itemsText([]), 'your items');
  assert.equal(paymentText(order({ payment_method: 'online', amount_paid: 3199 })), 'Paid online');
  assert.match(paymentText(order({ payment_method: 'cod', amount_paid: 1000 })), /Cash on delivery/);
});

test('sendOnce: one message per claim, failures are recorded and never thrown', async () => {
  process.env.WHATSAPP_TOKEN = 't'; process.env.WHATSAPP_PHONE_ID = '1';
  const claimed = new Set(); const log = [];
  const store = { async claim(k, r) { const key = k + r; if (claimed.has(key)) return false; claimed.add(key); return true; }, async finish(k, r, f) { log.push([k, r, f]); } };
  let calls = 0; let body;
  const ok = async (url, init) => { calls += 1; body = JSON.parse(init.body); return { ok: true, json: async () => ({ messages: [{ id: 'wamid.1' }] }) }; };
  const msg = buildMessage('order_placed', order());
  assert.equal(await sendOnce('order_placed', ID, '9876543210', msg, { store, fetcher: ok }), 'sent');
  assert.equal(await sendOnce('order_placed', ID, '9876543210', msg, { store, fetcher: ok }), 'duplicate');
  assert.equal(calls, 1);
  assert.equal(body.to, '919876543210');
  assert.equal(body.template.components[0].parameters.length, 5);
  assert.equal(body.template.components[1].sub_type, 'url');
  const bad = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 132001, message: 'x' } }) });
  assert.equal(await sendOnce('order_shipped', ID, '9876543210', msg, { store, fetcher: bad }), 'failed');
  assert.deepEqual(log.at(-1)[2], { error_code: '132001' });
  assert.equal(await sendOnce('order_shipped', 'z', '12345', msg, { store, fetcher: ok }), 'off');
  delete process.env.WHATSAPP_TOKEN;
  assert.equal(await sendOnce('order_shipped', 'q', '9876543210', msg, { store, fetcher: ok }), 'off');
});

test('cart reminder timing and consent', () => {
  const now = new Date('2026-12-04T10:00:00Z');
  const row = (o = {}) => ({ phone: '9876543210', value: 3100, cart: [{ name: 'x' }], whatsapp_optin: true, updated_at: new Date(now - 90 * 60e3).toISOString(), recovered_order_id: null, wa_reminder_sent_at: null, ...o });
  assert.equal(reminderDue(row(), { now, delayMin: 60 }), true);
  assert.equal(reminderDue(row({ updated_at: new Date(now - 20 * 60e3).toISOString() }), { now, delayMin: 60 }), false, 'too soon');
  assert.equal(reminderDue(row({ updated_at: new Date(now - 50 * 3600e3).toISOString() }), { now }), false, 'too old');
  assert.equal(reminderDue(row({ whatsapp_optin: false }), { now }), false, 'no consent');
  assert.equal(reminderDue(row(), { now, optedOut: true }), false, 'said STOP');
  assert.equal(reminderDue(row({ wa_reminder_sent_at: 'x' }), { now }), false, 'only one reminder');
  assert.equal(reminderDue(row({ recovered_order_id: 'o' }), { now }), false, 'already bought');
  assert.equal(reminderDue(row({ phone: null }), { now }), false);
  assert.equal(reminderDue(row({ updated_at: new Date(now - 3 * 60e3).toISOString() }), { now, delayMin: 1 }), false, 'never sooner than 10 minutes');
});
test('reminders only go out 9am to 9pm India time', () => {
  assert.equal(inSendingHours(new Date('2026-12-04T03:29:00Z')), false); // 8:59
  assert.equal(inSendingHours(new Date('2026-12-04T03:30:00Z')), true);  // 9:00
  assert.equal(inSendingHours(new Date('2026-12-04T15:29:00Z')), true);  // 20:59
  assert.equal(inSendingHours(new Date('2026-12-04T15:30:00Z')), false); // 21:00
  assert.equal(inSendingHours(new Date('2026-12-04T19:00:00Z')), false); // 00:30
});
test('reminder codes are readable and unique enough', () => {
  const codes = new Set(Array.from({ length: 200 }, newRecoveryCode));
  assert.equal(codes.size, 200);
  assert.ok([...codes].every((c) => /^BACK-[A-HJ-NP-Z2-9]{6}$/.test(c)));
});

test('orders can be edited until they ship', () => {
  assert.equal(editState(order()).editable, true);
  assert.equal(editState(order({ status: 'paid', stage: 'confirmed' })).editable, true);
  for (const o of [{ status: 'shipped', stage: 'shipped' }, { status: 'delivered', stage: 'delivered' }, { status: 'cancelled' }, { status: 'refunded' }, { status: 'pending_payment' }, { stage: 'out_for_delivery' }]) assert.equal(editState(order(o)).editable, false, JSON.stringify(o));
  assert.throws(() => planOrderEdit({ order: order({ status: 'shipped', stage: 'shipped' }), input: { items: [] }, products, commerce }), /shipped/);
});
test('stock the order already holds can be chosen again', () => {
  const adj = productsWithOwnStock(products, order({ items: [{ productId: 'p1', size: '32', qty: 2, name: 'x', price: 1 }] }));
  assert.equal(adj[0].sizes['32'], 4);
  assert.equal(adj[0].sizes['34'], 5);
  assert.equal(productsWithOwnStock(products, order({ stock_deducted: false }))[0].sizes['32'], 2);
});
test('COD order: quantity, size, colour, extra item and removal are all repriced and described', () => {
  const adj = productsWithOwnStock(products, order());
  let p = planOrderEdit({ order: order(), input: { items: [{ productId: 'p1', size: '34', color: '', qty: 1 }] }, products: adj, commerce });
  assert.deepEqual(p.summary, ['Orbit Tee: changed size 32 to 34']);
  assert.equal(p.totals.total, 3199); assert.equal(p.blocked, '');
  p = planOrderEdit({ order: order(), input: { items: [{ productId: 'p1', size: '32', color: '', qty: 2 }] }, products: adj, commerce });
  assert.deepEqual(p.summary, ['Orbit Tee (size 32): quantity 1 to 2', 'Order total ₹3,199 to ₹6,299']);
  p = planOrderEdit({ order: order(), input: { items: [{ productId: 'p1', size: '32', color: '', qty: 1 }, { productId: 'p2', size: '32', color: 'sand', qty: 1 }] }, products: adj, commerce });
  assert.match(p.summary[0], /Added Ember Tee \(size 32, sand\) × 1/);
  assert.equal(p.totals.subtotal, 5600);
  p = planOrderEdit({ order: order(), input: { items: [{ productId: 'p2', size: '32', color: 'black', qty: 1 }] }, products: adj, commerce });
  assert.ok(p.summary.some((t) => /^Removed Orbit Tee/.test(t)) && p.summary.some((t) => /^Added Ember Tee/.test(t)));
  assert.equal(p.totals.shipping, 99, 'shipping is recalculated on the new value');
});
test('cannot choose more than the shelf plus what the order holds', () => {
  const adj = productsWithOwnStock(products, order());
  assert.throws(() => planOrderEdit({ order: order(), input: { items: [{ productId: 'p1', size: '32', color: '', qty: 2 }, { productId: 'p1', size: '34', color: '', qty: 6 }] }, products: adj, commerce }), /only 5 left|sold out|left/);
  assert.throws(() => planOrderEdit({ order: order(), input: { items: [{ productId: 'p1', size: '32', color: '', qty: 4 }] }, products: adj, commerce }), /left|sold out/);
});
test('paid orders: same-amount changes pass, amount changes are blocked', () => {
  const paid = order({ payment_method: 'online', status: 'paid', amount_paid: 3100, total: 3100, cod_fee: 0, items: [{ productId: 'p1', name: 'Orbit Tee', size: '32', color: '', qty: 1, price: 3100 }] });
  const adj = productsWithOwnStock(products, paid);
  const swap = planOrderEdit({ order: paid, input: { items: [{ productId: 'p1', size: '34', color: '', qty: 1 }] }, products: adj, commerce });
  assert.equal(swap.blocked, '');
  const more = planOrderEdit({ order: paid, input: { items: [{ productId: 'p1', size: '32', color: '', qty: 2 }] }, products: adj, commerce });
  assert.match(more.blocked, /already been paid/);
});
test('a code that no longer fits is dropped and said so; its used-up limit does not block it', () => {
  const o = order({ discount_code: 'SAVE', discount_amount: 310, subtotal: 3100, total: 2889 });
  const d = { code: 'SAVE', type: 'percent', value: 10, min_order: 3000, max_uses: 1, used: 1, active: true, expires_at: '2020-01-01' };
  const adj = productsWithOwnStock(products, o);
  const same = planOrderEdit({ order: o, input: { items: [{ productId: 'p1', size: '34', color: '', qty: 1 }] }, products: adj, commerce, discount: d });
  assert.equal(same.totals.discount_amount, 310);
  const lower = planOrderEdit({ order: o, input: { items: [{ productId: 'p2', size: '32', color: 'black', qty: 1 }] }, products: adj, commerce, discount: d });
  assert.equal(lower.totals.discount_amount, 0);
  assert.ok(lower.summary.some((t) => /Code SAVE no longer applies/.test(t)));
});
test('address-only edits keep every amount', () => {
  const p = planOrderEdit({ order: order(), input: {}, products, commerce });
  assert.equal(p.changed, false); assert.equal(p.totals.total, 3199);
});
