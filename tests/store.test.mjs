import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.SUPABASE_SERVICE_ROLE_KEY = 'unit-test-only';
process.env.RAZORPAY_KEY_SECRET = 'unit-secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'unit-hook';

const { buildLines, computeTotals, discountAmount, paymentState, amountDue } = await import('../lib/pricing.js');
const { validateCustomer, normalisePhone } = await import('../lib/validate.js');
const { signOtpToken, readOtpToken, randomCode, hashCode, orderKey } = await import('../lib/tokens.js');
const { verifyCheckoutSignature, verifyWebhookSignature } = await import('../lib/razorpay.js');
const { planAction } = await import('../lib/order-actions.js');
const { cleanRow, TABLES } = await import('../lib/admin-tables.js');
const { cleanSettings } = await import('../lib/settings-clean.js');
const { rangeFor, orderStats, eventStats } = await import('../lib/stats.js');
const { csvCell } = await import('../lib/csv.js');
const { toBlocks, fillPolicy, DEFAULT_POLICIES } = await import('../lib/policies.js');
const { DEFAULT_SETTINGS } = await import('../lib/settings-defaults.js');
const { effectivePermissions } = await import('../lib/permissions.js');

const settings = DEFAULT_SETTINGS.commerce;
const product = { id: 'p1', name: 'Orbit', slug: 'orbit', price: 3100, sizes: { 30: 2, 32: 0 }, colors: [], images: [] };

test('prices come from the database, never the browser', () => {
  const [line] = buildLines([{ productId: 'p1', size: '30', qty: 1, price: 1 }], [product]);
  assert.equal(line.price, 3100);
});
test('stock is checked per size, including split cart lines', () => {
  assert.throws(() => buildLines([{ productId: 'p1', size: '32', qty: 1 }], [product]), /sold out/);
  assert.throws(() => buildLines([{ productId: 'p1', size: '30', qty: 2 }, { productId: 'p1', size: '30', qty: 1 }], [product]), /only 2 left/);
  assert.throws(() => buildLines([{ productId: 'p1', size: '30', qty: -1 }], [product]));
  assert.throws(() => buildLines([{ productId: 'p1', size: '99', qty: 1 }], [product]), /valid size/);
});
test('totals: online, pure COD and part-paid COD', () => {
  const lines = [{ price: 3100, qty: 1 }];
  assert.deepEqual(pick(computeTotals({ lines, settings })), { shipping: 0, cod_fee: 0, total: 3100, due_now: 3100 });
  assert.deepEqual(pick(computeTotals({ lines, method: 'cod', settings })), { shipping: 0, cod_fee: 100, total: 3200, due_now: 0 });
  assert.deepEqual(pick(computeTotals({ lines, method: 'cod', settings: { ...settings, cod_upfront_percent: 20 } })), { shipping: 0, cod_fee: 100, total: 3200, due_now: 640 });
  assert.equal(computeTotals({ lines: [{ price: 500, qty: 1 }], settings }).shipping, 99);
  assert.throws(() => computeTotals({ lines, method: 'cod', settings: { ...settings, cod_enabled: false } }));
});
const pick = ({ shipping, cod_fee, total, due_now }) => ({ shipping, cod_fee, total, due_now });
test('discount rules', () => {
  const d = { active: true, type: 'percent', value: 10, min_order: 1000, max_uses: 2, used: 0 };
  assert.equal(discountAmount(d, 3100), 310);
  assert.equal(discountAmount({ ...d, type: 'flat', value: 9999 }, 3100), 3100);
  assert.throws(() => discountAmount(d, 500), /Add ₹500/);
  assert.throws(() => discountAmount({ ...d, used: 2 }, 3100), /fully used/);
  assert.throws(() => discountAmount({ ...d, expires_at: '2020-01-01' }, 3100), /expired/);
  assert.throws(() => discountAmount({ ...d, active: false }, 3100));
});
test('payment wording never calls uncollected COD paid', () => {
  const cod = { status: 'delivered', payment_method: 'cod', total: 3200, amount_paid: 0 };
  assert.equal(paymentState(cod), 'COD');
  assert.equal(amountDue(cod), 3200);
  assert.equal(paymentState({ ...cod, amount_paid: 640 }), 'COD part-paid (₹640 paid, ₹2560 due)');
  assert.equal(paymentState({ ...cod, amount_paid: 3200, cod_collected_at: 'x' }), 'COD collected');
  assert.equal(paymentState({ ...cod, payment_method: 'online', status: 'paid' }), 'Prepaid');
});
test('every checkout field is required', () => {
  const empty = validateCustomer({});
  assert.deepEqual(Object.keys(empty.errors).sort(), ['area', 'city', 'email', 'house', 'landmark', 'name', 'phone', 'pincode', 'state']);
  assert.equal(validateCustomer({ name: 'Asha Rao', email: 'A@x.in', phone: '+91 98765 43210', pincode: '302001', house: '12', area: 'Station Road', landmark: 'Near park', city: 'Jaipur', state: 'Rajasthan' }).ok, true);
  assert.equal(normalisePhone('09876543210'), '9876543210');
  assert.equal(validateCustomer({ phone: '5876543210' }).errors.phone !== undefined, true);
});
test('OTP token is signed, tied to the phone and expires', () => {
  const t = signOtpToken('9876543210', 'id1', 1200, 1000);
  assert.equal(readOtpToken(t, '9876543210', 2000).id, 'id1');
  assert.equal(readOtpToken(t, '9000000000', 2000), null);
  assert.equal(readOtpToken(t, '9876543210', 1000 + 1200001), null);
  assert.equal(readOtpToken(t.slice(0, -2) + 'zz', '9876543210', 2000), null);
  assert.equal(readOtpToken('', '9876543210'), null);
  for (let i = 0; i < 50; i++) assert.match(randomCode(), /^\d{4}$/);
  assert.notEqual(hashCode('9876543210', '1234'), hashCode('9000000000', '1234'));
  assert.notEqual(orderKey('BR-1'), orderKey('BR-2'));
});
test('Razorpay signatures', () => {
  const sig = (k, d) => crypto.createHmac('sha256', k).update(d).digest('hex');
  assert.equal(verifyCheckoutSignature('order_1', 'pay_1', sig('unit-secret', 'order_1|pay_1')), true);
  assert.equal(verifyCheckoutSignature('order_1', 'pay_2', sig('unit-secret', 'order_1|pay_1')), false);
  assert.equal(verifyWebhookSignature('{"a":1}', sig('unit-hook', '{"a":1}')), true);
  assert.equal(verifyWebhookSignature('{"a":2}', sig('unit-hook', '{"a":1}')), false);
});
test('order actions follow the allowed path', () => {
  const o = { status: 'processing', stage: 'confirmed', payment_method: 'cod', total: 3200, amount_paid: 0, stage_times: {} };
  const ship = { courier: 'X', trackingNumber: '1', trackingUrl: 'https://t.example/1' };
  assert.equal(planAction(o, 'ship', ship).email, 'shipped');
  assert.throws(() => planAction(o, 'ship', { ...ship, trackingUrl: 'javascript:alert(1)' }));
  assert.throws(() => planAction(o, 'deliver'), /shipped first/);
  assert.throws(() => planAction(o, 'collect_cod'));
  assert.equal(planAction({ ...o, status: 'delivered' }, 'collect_cod').changes.amount_paid, 3200);
  assert.throws(() => planAction({ ...o, status: 'cancelled' }, 'ship', ship));
  assert.throws(() => planAction({ ...o, status: 'pending_payment' }, 'stage', { stage: 'packed' }));
  assert.throws(() => planAction({ ...o, status: 'cancelled' }, 'refund'), /Nothing was paid/);
  assert.equal(planAction({ ...o, status: 'cancelled', amount_paid: 10 }, 'refund').changes.status, 'refunded');
});
test('admin input is filtered', () => {
  const row = cleanRow(TABLES.discounts, { code: 'save10', type: 'percent', value: '10', used: 0, id: 'x' }, { create: true });
  assert.deepEqual(row, { code: 'SAVE10', type: 'percent', value: 10 });
  assert.throws(() => cleanRow(TABLES.discounts, { code: 'A1', type: 'percent', value: 150 }, { create: true }));
  assert.throws(() => cleanRow(TABLES.products, { images: ['javascript:alert(1)'] }, { create: false }));
  assert.equal(cleanRow(TABLES.collections, { name: 'Drop Two' }, { create: true }).slug, 'drop-two');
  assert.throws(() => cleanSettings('commerce', { cod_upfront_percent: 101 }));
  assert.equal(cleanSettings('commerce', { cod_fee: '120', extra: 1 }).cod_fee, 120);
  assert.equal('extra' in cleanSettings('commerce', { extra: 1 }), false);
});
test('permissions', () => {
  assert.equal(effectivePermissions({ active: false, is_owner: true }).length, 0);
  assert.deepEqual(effectivePermissions({ active: true, permissions: ['orders', 'nonsense'] }, { permissions: ['messages'] }).sort(), ['messages', 'orders']);
  assert.equal(effectivePermissions({ active: true, is_owner: true }).includes('orders_delete'), true);
});
test('India-time ranges and stats', () => {
  const r = rangeFor('today', new Date('2026-12-01T20:00:00Z')); // 01:30 on 2 Dec in India
  assert.equal(r.from, '2026-12-01T18:30:00.000Z');
  assert.equal(rangeFor('7d', new Date('2026-12-01T07:00:00Z')).days, 7);
  const base = { items: [{ name: 'Orbit', size: '32', qty: 1, price: 3100 }], total: 3100, amount_paid: 0, payment_method: 'cod' };
  const s = orderStats([{ ...base, status: 'processing' }, { ...base, status: 'cancelled' }, { ...base, status: 'pending_payment' }]);
  assert.equal(s.orders, 1); assert.equal(s.revenue, 3100);
  const e = (type, id, extra = {}) => ({ type, session_id: id, visitor_id: id, path: '/', created_at: '2026-12-01T10:00:00Z', duration: null, ...extra });
  const a = eventStats([e('view', 'a'), e('view', 'a'), e('view', 'a', { duration: 40 }), e('view', 'b'), e('cart', 'a')], []);
  assert.equal(a.views, 3); assert.equal(a.visits, 2); assert.equal(a.seconds, 20); assert.equal(a.funnel[1][1], 1);
});
test('CSV cells cannot run as formulas', () => { assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'); });
test('seven policies fill from settings and never produce HTML', () => {
  assert.equal(DEFAULT_POLICIES.length, 7);
  for (const p of DEFAULT_POLICIES) assert.doesNotMatch(fillPolicy(p.body, DEFAULT_SETTINGS.store), /\{\{/);
  assert.deepEqual(toBlocks('## A\n- b\n- c'), [{ type: 'h', text: 'A' }, { type: 'ul', items: ['b', 'c'] }]);
});
