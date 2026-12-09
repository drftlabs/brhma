import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessRisk, tokenFor, tokenState, hashIp, advanceMismatch, paymentBlock, codOffMessage, unitsOutsideBundle, RISK_DEFAULTS, RULE_CODES } from '../lib/order-risk.js';
import { codAvailability, adminAnswer } from '../lib/cod-availability.js';
import { computeTotals, prepaidDiscount, paymentState } from '../lib/pricing.js';
import { planAction } from '../lib/order-actions.js';
import { cleanSettings } from '../lib/settings-clean.js';
import { tokenStateOf, outcomeOf, riskReport } from '../lib/risk-report.js';

// 2026-12-06 12:00 India time = 06:30 UTC
const NOON = Date.UTC(2026, 11, 6, 6, 30);
const daysAgo = (d) => new Date(NOON - d * 86400e3).toISOString();
const base = { phone: '9876543210', email: 'rahul@gmail.com', lines: [{ productId: 'p1', size: 'M', qty: 1, name: 'Orbit Hoodie' }], safeCode: false, geo: null, pin: null, hasAddress: true, landedAtMs: null, openedAtMs: null, landedOnCheckout: false, codUnknown: false, nowMs: NOON };
const calm = { orders: [], ipOrders: [], flag: null };
const run = (o = {}, h = {}, s = {}) => assessRisk(s, { ...base, ...o }, { ...calm, ...h });
const codes = (r) => r.reasons.map((x) => x.code);
const order = (status, extra = {}) => ({ order_number: 'BR1042', created_at: daysAgo(3), status, stage: 'confirmed', shipped_at: null, ...extra });

const NO_ADDR_RULES = { risk_flag_house_incomplete: false, risk_flag_landmark_odd: false, risk_flag_area_odd: false };
test('a clean checkout is Normal and has no reasons', () => { const r = run(); assert.equal(r.verdict, 'normal'); assert.deepEqual(r.reasons, []); });

test('rule 1: the latest earlier order is not Delivered (every status), any one is enough', () => {
  const cases = { paid: /Confirmed/, processing: /still Processing/, shipped: /Shipped/, rto: /RTO/, refused: /Refused/ };
  for (const [status, re] of Object.entries(cases)) { const r = run({}, { orders: [order(status)] }); assert.equal(r.verdict, 'risky', status); assert.deepEqual(codes(r), ['last_order']); assert.match(r.reasons[0].text, new RegExp('Last order BR1042 is ')); assert.match(r.reasons[0].text, re); }
  assert.match(run({}, { orders: [order('shipped', { stage: 'out_for_delivery' })] }).reasons[0].text, /Out for delivery/);
  assert.equal(run({}, { orders: [order('delivered')] }).verdict, 'normal', 'same phone with a delivered order is Normal');
});
test('rule 1: cancelled before shipping is ignored, so the one before it decides', () => {
  assert.equal(run({}, { orders: [order('cancelled')] }).verdict, 'normal', 'only a cancelled order');
  assert.equal(run({}, { orders: [order('cancelled', { order_number: 'BR2', created_at: daysAgo(1) }), order('delivered', { order_number: 'BR1', created_at: daysAgo(30) })] }).verdict, 'normal');
  assert.equal(run({}, { orders: [order('cancelled', { order_number: 'BR2', created_at: daysAgo(1) }), order('processing', { order_number: 'BR1', created_at: daysAgo(30) })] }).reasons[0].text, 'Last order BR1 is still Processing.');
  assert.equal(run({}, { orders: [order('cancelled', { shipped_at: daysAgo(2) })] }).verdict, 'risky', 'cancelled after it shipped still counts');
  assert.equal(run({}, { orders: [order('pending_payment')] }).verdict, 'normal', 'a payment that never completed is not an order');
});
test('rule 1: only the LATEST earlier order counts, whatever its age', () => {
  assert.equal(run({}, { orders: [order('delivered', { created_at: daysAgo(2), order_number: 'BR9' }), order('rto', { created_at: daysAgo(90), order_number: 'BR1' })] }).verdict, 'normal', 'a later delivery wins over an old RTO');
  assert.equal(run({}, { orders: [order('rto', { created_at: daysAgo(2), order_number: 'BR9' }), order('delivered', { created_at: daysAgo(90), order_number: 'BR1' })] }).verdict, 'risky', 'a later RTO beats an old delivery');
  assert.equal(run({}, { orders: [order('processing', { created_at: daysAgo(400) })] }).verdict, 'risky', 'no time limit');
});

test('rule 2: same IP, different phone or email, is Risky, even if that earlier order was delivered', () => {
  const ip = (extra) => ({ order_number: 'BR1050', created_at: daysAgo(5), status: 'delivered', phone: '9000000001', email: 'rahul@gmail.com', ...extra });
  const r = run({}, { ipOrders: [ip()] });
  assert.equal(r.verdict, 'risky'); assert.deepEqual(codes(r), ['ip_reuse']); assert.equal(r.reasons[0].text, 'Same IP as order BR1050 placed under a different phone.');
  assert.match(run({}, { ipOrders: [ip({ phone: '9876543210', email: 'other@gmail.com' })] }).reasons[0].text, /different email\./);
  assert.match(run({}, { ipOrders: [ip({ email: 'other@gmail.com' })] }).reasons[0].text, /different phone and email\./);
  assert.equal(run({}, { ipOrders: [ip({ phone: '9876543210' })] }).verdict, 'normal', 'same phone and email: same person');
  assert.equal(run({}, { ipOrders: [ip({ phone: '9876543210', email: 'RAHUL@gmail.com' })] }).verdict, 'normal', 'email case does not matter');
});
test('rule 2: the window, cancelled orders, a missing IP, and the delivered-customer setting', () => {
  const ip = (extra) => ({ order_number: 'BR1050', created_at: daysAgo(13), status: 'processing', phone: '9000000001', email: 'x@y.in', ...extra });
  assert.equal(run({}, { ipOrders: [ip()] }).verdict, 'risky');
  assert.equal(run({}, { ipOrders: [ip({ created_at: daysAgo(15) })] }).verdict, 'normal', 'older than 14 days');
  assert.equal(run({}, { ipOrders: [ip({ created_at: daysAgo(15) })] }, { risk_ip_days: 30 }).verdict, 'risky', 'the window is a setting');
  assert.equal(run({}, { ipOrders: [ip({ status: 'cancelled' })] }).verdict, 'normal');
  const none = run({}, { ipOrders: null }); assert.equal(none.verdict, 'normal'); assert.ok(none.unavailable.some((u) => u.code === 'ip_reuse'));
  // a customer whose latest order was delivered clears rule 2 as well (setting, default on)
  const mine = [order('delivered')];
  assert.equal(run({}, { orders: mine, ipOrders: [ip()] }).verdict, 'normal');
  assert.equal(run({}, { orders: mine, ipOrders: [ip()] }, { risk_clear_delivered: false }).verdict, 'risky');
  assert.equal(run({}, { orders: [order('processing')], ipOrders: [ip()] }).reasons.length, 2, 'both rules fire for a customer with an open order');
});

test('rule 3: 29 seconds after landing is Risky, 31 is not, exactly 30 is not', () => {
  const at = (sec) => ({ landedAtMs: NOON - 60e3, openedAtMs: NOON - 60e3 + sec * 1000 });
  const r = run(at(29)); assert.equal(r.verdict, 'risky'); assert.deepEqual(codes(r), ['fast']); assert.equal(r.reasons[0].text, 'Reached checkout 29 seconds after landing.');
  assert.equal(run(at(31)).verdict, 'normal'); assert.equal(run(at(30)).verdict, 'normal');
  assert.equal(run(at(12)).reasons[0].text, 'Reached checkout 12 seconds after landing.');
  assert.equal(run(at(29), {}, { risk_checkout_seconds: 20 }).verdict, 'normal', 'the number is a setting');
  assert.equal(run(at(44), {}, { risk_checkout_seconds: 45 }).verdict, 'risky', 'the old 45 can still be set');
  const t = run({ landedAtMs: null, openedAtMs: NOON }); assert.equal(t.verdict, 'normal'); assert.ok(t.unavailable.some((u) => u.code === 'fast'), 'skipped, and said so');
  assert.equal(run({ landedAtMs: NOON, openedAtMs: NOON - 5e3 }).verdict, 'normal', 'a clock that runs backwards is not a rule');
  const direct = run({ ...at(5), landedOnCheckout: true }); assert.equal(direct.verdict, 'normal'); assert.ok(direct.unavailable.some((u) => u.code === 'fast'));
  assert.equal(run({ ...at(5), landedOnCheckout: true }, {}, { risk_ignore_direct_checkout: false }).verdict, 'risky');
});

test('rule 4: GPS 19.9 km from the PIN is fine, 20.1 km is Risky, and without GPS the rule never applies', () => {
  const pin = { pin: '560001', lat: 12.9716, lon: 77.5946, reach: 12 };
  const gpsAt = (km, source = 'gps') => ({ geo: { lat: 12.9716 + km / 111.195, lon: 77.5946, source }, pin });
  assert.equal(run(gpsAt(19.9)).verdict, 'normal'); assert.equal(run(gpsAt(20.1)).verdict, 'risky');
  const r = run(gpsAt(43)); assert.deepEqual(codes(r), ['gps_far']); assert.equal(r.reasons[0].text, 'GPS location 43 km from PIN 560001.');
  assert.equal(run(gpsAt(300, 'typed'), {}, { risk_flag_typed_address: false }).verdict, 'normal', 'typed address: no GPS rule');
  assert.equal(run(gpsAt(300, 'google')).verdict, 'normal', 'a Google suggestion is not GPS');
  assert.equal(run({ geo: { lat: null, lon: null, source: 'gps' }, pin }).verdict, 'normal');
  assert.equal(run(gpsAt(25), {}, { risk_gps_km: 30 }).verdict, 'normal', 'the distance is a setting');
  assert.equal(run(gpsAt(25), {}, { risk_gps_add_reach: true }).verdict, 'normal', 'the PIN spread (12 km) is added when the setting is on');
  assert.equal(run(gpsAt(33), {}, { risk_gps_add_reach: true }).verdict, 'risky');
  assert.equal(run({ geo: { lat: 12.9716, lon: 77.5946, source: 'gps' }, pin: null }).verdict, 'normal', 'no PIN position: skipped');
});

test('rule 5: two or more units outside a bundle is Risky; bundles and safe codes are not counted', () => {
  const L = (name, qty = 1, bundle = '') => ({ productId: name, size: 'M', qty, name, ...(bundle ? { bundle } : {}) });
  assert.equal(run({ lines: [L('a')] }).verdict, 'normal', 'one unit');
  const same = run({ lines: [L('a', 2)] }); assert.equal(same.verdict, 'risky', 'the same product twice'); assert.equal(same.reasons[0].text, '2 units that are not a bundle.');
  assert.equal(run({ lines: [L('a'), L('b')] }).verdict, 'risky', 'two different products');
  assert.equal(run({ lines: [L('a', 1, 'bunAAAA'), L('b', 1, 'bunAAAA')] }).verdict, 'normal', 'a bundle alone');
  assert.equal(run({ lines: [L('a', 1, 'bunAAAA'), L('b', 1, 'bunAAAA'), L('c')] }).verdict, 'normal', 'a bundle plus one single');
  const two = run({ lines: [L('a', 1, 'bunAAAA'), L('b', 1, 'bunAAAA'), L('c'), L('d')] }); assert.equal(two.verdict, 'risky', 'a bundle plus two singles'); assert.equal(two.reasons[0].text, '2 units that are not a bundle.');
  assert.equal(run({ lines: [L('a'), L('b'), L('c')], safeCode: true }).verdict, 'normal', 'a combo code staff marked safe');
  assert.equal(run({ lines: [L('a'), L('b'), L('c')] }).reasons[0].text, '3 units that are not a bundle.');
  assert.equal(unitsOutsideBundle([L('a', 3), L('b', 1, 'bunAAAA')]), 3);
  assert.equal(run({ lines: [L('a'), L('b')] }, {}, { risk_units: 3 }).verdict, 'normal', 'the number is a setting');
});

test('the rules combine: every rule that fires is listed, and one is enough for Risky', () => {
  const r = run({ lines: [{ productId: 'a', qty: 2 }], landedAtMs: NOON - 60e3, openedAtMs: NOON - 60e3 + 20e3, geo: { lat: 13.3, lon: 77.59, source: 'gps' }, pin: { pin: '560001', lat: 12.9716, lon: 77.5946, reach: 0 } },
    { orders: [order('processing')], ipOrders: [{ order_number: 'BR1050', created_at: daysAgo(2), status: 'delivered', phone: '9000000001', email: 'z@z.in' }] });
  assert.deepEqual(codes(r), ['last_order', 'ip_reuse', 'fast', 'gps_far', 'units']); assert.equal(r.verdict, 'risky');
});
test('the removed rules no longer exist: night, sizes, junk names and many orders change nothing (address quality now has its own rules, off here)', () => {
  const r = run({ landmark: 'na', name: 'asdf', email: 'asdf@mailinator.com', softFlags: 5, lines: [{ productId: 'p1', size: 'M', qty: 1 }], nowMs: Date.UTC(2026, 11, 5, 21, 0) }, { ipOrders: [] }, NO_ADDR_RULES);
  assert.equal(r.verdict, 'normal'); assert.deepEqual(r.reasons, []);
  assert.ok(!('score' in r));
});
test('Trusted always wins; Always-token always makes Risky', () => {
  const bad = { orders: [order('rto')] };
  assert.equal(run({}, { ...bad, flag: 'trusted' }).verdict, 'normal'); assert.equal(run({}, { ...bad, flag: 'trusted' }).trusted, true);
  assert.equal(run({}, { flag: 'always_token' }).verdict, 'risky'); assert.deepEqual(codes(run({}, { flag: 'always_token', orders: [order('delivered')] })), ['always_token']);
});
test('COD answer unknown for a PIN: Risky only while the setting is on', () => {
  assert.deepEqual(codes(run({ codUnknown: true })), ['cod_unknown']);
  assert.equal(run({ codUnknown: true }, {}, { risk_flag_cod_unknown: false }).verdict, 'normal');
});

// --- Cash on delivery by PIN ---------------------------------------------------------------------------
const fakeCache = (seed = {}) => { const m = new Map(Object.entries(seed)); return { m, get: async (p) => m.get(p) || null, set: async (p, available, source) => { m.set(p, { available, source, checked_at: new Date(NOON).toISOString() }); } }; };
const fakeSfx = (answers, { configured = true } = {}) => { const calls = []; return { calls, name: 'Shadowfax', configured, check: async (pin) => { calls.push(pin); const a = answers[pin]; if (a instanceof Error) throw a; return a === undefined ? null : { available: a }; } }; };
const hoursAgo = (h) => new Date(NOON - h * 3600e3).toISOString();

test('COD by PIN: the admin lists decide first', async () => {
  const lists = { codOffPins: '110001, 79*', codOnPins: '' };
  assert.equal(adminAnswer('110001', lists), false); assert.equal(adminAnswer('790001', lists), false); assert.equal(adminAnswer('560001', lists), null);
  assert.equal(adminAnswer('560001', { codOnPins: '560*' }), true); assert.equal(adminAnswer('110001', { codOnPins: '560*' }), false, 'a PIN outside the allowed list');
  const sfx = fakeSfx({ 110001: true });
  const off = await codAvailability('110001', { lists, provider: sfx, now: NOON });
  assert.deepEqual([off.available, off.source], [false, 'admin_list']); assert.equal(sfx.calls.length, 0, 'the courier is not even asked');
});
test('COD by PIN: Shadowfax says yes or no, and the answer is cached for 24 hours', async () => {
  const cache = fakeCache(); const sfx = fakeSfx({ 560001: true, 799999: false });
  const yes = await codAvailability('560001', { provider: sfx, cache, now: NOON }); assert.deepEqual([yes.available, yes.source, yes.unknown], [true, 'shadowfax', false]);
  const no = await codAvailability('799999', { provider: sfx, cache, now: NOON }); assert.deepEqual([no.available, no.source], [false, 'shadowfax']);
  assert.equal(sfx.calls.length, 2);
  const again = await codAvailability('560001', { provider: sfx, cache, now: NOON + 3600e3 }); assert.equal(again.source, 'shadowfax_cache'); assert.equal(sfx.calls.length, 2, 'no second call inside 24 hours');
  const later = await codAvailability('560001', { provider: sfx, cache, now: NOON + 25 * 3600e3 }); assert.equal(later.source, 'shadowfax'); assert.equal(sfx.calls.length, 3, 'asked again after 24 hours');
  const short = await codAvailability('560001', { provider: sfx, cache, ttlHours: 1, now: NOON + 2 * 3600e3 }); assert.equal(short.source, 'shadowfax', 'the cache time is a setting');
});
test('COD by PIN: when Shadowfax fails, the last cached answer, then the admin list, then "no answer"', async () => {
  const broken = fakeSfx({ 560001: new Error('timeout'), 560002: new Error('boom'), 560003: new Error('boom') });
  const stale = fakeCache({ 560001: { available: false, source: 'Shadowfax', checked_at: hoursAgo(80) } });
  const a = await codAvailability('560001', { provider: broken, cache: stale, now: NOON }); assert.deepEqual([a.available, a.source, a.unknown], [false, 'shadowfax_stale_cache', false]);
  const b = await codAvailability('560002', { lists: { codOnPins: '560002' }, provider: broken, cache: fakeCache(), now: NOON }); assert.deepEqual([b.available, b.source, b.unknown], [true, 'admin_list', false]);
  const c = await codAvailability('560003', { provider: broken, cache: fakeCache(), now: NOON }); assert.deepEqual([c.available, c.source, c.unknown], [true, 'none', true], 'COD stays available, and the checkout is Risky');
  const nullAnswer = await codAvailability('560009', { provider: fakeSfx({}), cache: fakeCache(), now: NOON }); assert.equal(nullAnswer.unknown, true);
});
test('COD by PIN: with no courier set up nothing is unknown, so nothing becomes Risky for that', async () => {
  const none = await codAvailability('560001', { provider: fakeSfx({}, { configured: false }), cache: fakeCache(), now: NOON });
  assert.deepEqual([none.available, none.source, none.unknown], [true, 'none', false]);
  assert.equal((await codAvailability('560001', { now: NOON })).unknown, false);
});

// --- Money and the server's last word ----------------------------------------------------------------------
const SETTINGS = { shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 100, cod_free_shipping: false, cod_upfront_percent: 0, prepaid_discount_type: 'flat', prepaid_discount_value: 150, prepaid_discount_min: 1000 };
const LINES = [{ productId: 'p1', size: 'M', qty: 1, price: 2100, name: 'x' }];
const onlineSaving = computeTotals({ lines: LINES, method: 'online', settings: SETTINGS }).prepaid_discount;

test('token: a Risky COD order is paid online now and adjusted in the total', () => {
  const t = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS, tokenAmount: 99 });
  assert.equal(t.due_now, 99); assert.equal(t.due_on_delivery, t.total - 99); assert.equal(t.token_required, true);
  assert.equal(t.total, computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS }).total, 'the token never changes the total');
});
test('Normal COD is unchanged and prepaid is unaffected by the token', () => {
  const n = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS });
  assert.equal(n.due_now, 0); assert.equal(n.token_required, false);
  const on = computeTotals({ lines: LINES, method: 'online', settings: SETTINGS });
  assert.deepEqual(computeTotals({ lines: LINES, method: 'online', settings: SETTINGS, tokenAmount: 99 }), on);
  assert.equal(on.due_now, on.total);
  assert.equal(paymentBlock({ method: 'cod', cod: { available: true }, totals: n, expectedDue: 0 }), null, 'Normal COD goes through');
  assert.equal(paymentBlock({ method: 'online', cod: { available: false }, totals: on, expectedDue: undefined }), null, 'prepaid goes through even where COD is off');
});
test('the saving shown equals the real prepaid discount, and none is shown when it does not apply', () => {
  assert.equal(onlineSaving, prepaidDiscount(2100, SETTINGS)); assert.equal(onlineSaving, 150);
  assert.equal(computeTotals({ lines: [{ ...LINES[0], price: 800 }], method: 'online', settings: SETTINGS }).prepaid_discount, 0, 'below the minimum order');
  assert.equal(computeTotals({ lines: LINES, method: 'online', settings: { ...SETTINGS, prepaid_discount_type: 'percent', prepaid_discount_value: 10 } }).prepaid_discount, 210);
  assert.equal(codOffMessage(150), "Cash on delivery isn't available for this PIN. Pay online and save ₹150.");
  assert.equal(codOffMessage(0), "Cash on delivery isn't available for this PIN. Pay online instead.", 'the saving line is hidden when no discount applies');
});
test('the server refuses COD without the advance, even if the browser is tampered with', () => {
  const t = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS, tokenAmount: 99 });
  for (const sent of [0, undefined, NaN, 50]) { const b = paymentBlock({ method: 'cod', cod: { available: true }, totals: t, expectedDue: sent }); assert.equal(b.status, 409, String(sent)); assert.match(b.message, /advance of ₹99/); assert.equal(b.extra.advance, 99); }
  assert.equal(paymentBlock({ method: 'cod', cod: { available: true }, totals: t, expectedDue: 99 }), null);
  assert.equal(advanceMismatch(t, 0, 'online'), null);
});
test('the server refuses COD for a PIN where it is not available, even if the browser is tampered with', () => {
  const normal = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS });
  const b = paymentBlock({ method: 'cod', cod: { available: false, source: 'shadowfax' }, totals: normal, expectedDue: 0, onlineSaving });
  assert.equal(b.status, 422); assert.equal(b.message, "Cash on delivery isn't available for this PIN. Pay online and save ₹150."); assert.equal(b.extra.fields.pincode, b.message); assert.equal(b.extra.codUnavailable, true);
  const risky = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS, tokenAmount: 99 });
  assert.equal(paymentBlock({ method: 'cod', cod: { available: false }, totals: risky, expectedDue: 99 }).status, 422, 'a paid token does not open COD for a non-COD PIN');
});
test('modes: only On asks for the advance; Record only and Off change nothing for customers', () => {
  const risky = { verdict: 'risky', needsToken: true };
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 99 }, risky), 99);
  assert.equal(tokenFor({ risk_mode: 'shadow', risk_token_amount: 99 }, risky), 0);
  assert.equal(tokenFor({ risk_mode: 'off', risk_token_amount: 99 }, risky), 0);
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 99 }, { verdict: 'normal' }), 0);
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 99 }, { verdict: 'risky', needsToken: false }), 0, 'Risky but no rule asks for a token');
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 150 }, risky), 150, 'amount is editable');
  // In Shadow mode a Risky checkout still gets the normal COD totals and no mismatch.
  const shadow = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS, tokenAmount: tokenFor({ risk_mode: 'shadow' }, risky) });
  assert.equal(shadow.due_now, 0); assert.equal(paymentBlock({ method: 'cod', cod: { available: true }, totals: shadow, expectedDue: 0 }), null);
});

test('IP hashing: salted, stable, never the raw address', () => {
  const a = hashIp('203.0.113.9', 'salt1'); const b = hashIp('203.0.113.9', 'salt2');
  assert.equal(a, hashIp('203.0.113.9', 'salt1')); assert.notEqual(a, b);
  assert.ok(!a.includes('203') && a.length === 32 && /^[0-9a-f]+$/.test(a));
  assert.equal(hashIp('unknown', 's'), null); assert.equal(hashIp('', 's'), null);
});
test('settings: risk values validate, and the earlier points settings are dropped', () => {
  const cur = { ...RISK_DEFAULTS, risk_threshold: 40, risk_pts_junk: 40, risk_far_km: 200 };
  assert.equal(cleanSettings('commerce', { risk_mode: 'shadow' }, cur).risk_mode, 'shadow');
  assert.throws(() => cleanSettings('commerce', { risk_mode: 'maybe' }, cur));
  assert.throws(() => cleanSettings('commerce', { risk_units: 1 }, cur), /2 or more/);
  assert.throws(() => cleanSettings('commerce', { risk_gps_km: 0 }, cur));
  assert.throws(() => cleanSettings('commerce', { risk_checkout_seconds: -3 }, cur));
  assert.equal(cleanSettings('commerce', { risk_token_amount: '149' }, cur).risk_token_amount, 149);
  const saved = cleanSettings('commerce', { risk_checkout_seconds: '30' }, cur);
  assert.equal(saved.risk_checkout_seconds, 30);
  for (const gone of ['risk_threshold', 'risk_pts_junk', 'risk_far_km']) assert.ok(!(gone in saved), gone + ' is gone');
  assert.equal(RISK_DEFAULTS.risk_checkout_seconds, 30); assert.equal(RISK_DEFAULTS.risk_gps_km, 20); assert.equal(RISK_DEFAULTS.risk_token_amount, 99); assert.equal(RISK_DEFAULTS.risk_mode, 'on');
});
test('RTO and refused: staff actions need a reason and a shipped order', () => {
  const shipped = { status: 'shipped', stage_times: {} };
  assert.equal(planAction(shipped, 'rto', { reason: 'Not reachable' }).changes.status, 'rto');
  assert.equal(planAction(shipped, 'refused', { reason: 'Changed mind' }).changes.rto_reason, 'Changed mind');
  assert.throws(() => planAction(shipped, 'rto', { reason: '  ' }));
  assert.throws(() => planAction({ status: 'processing', stage_times: {} }, 'refused', { reason: 'x' }));
  assert.throws(() => planAction({ status: 'rto', stage_times: {} }, 'deliver', {}));
  assert.match(paymentState({ status: 'rto', amount_paid: 99 }), /Not delivered/);
});
test('token state and the Risky checkouts report', () => {
  const o = { token_required: true, token_amount: 99, amount_paid: 99, status: 'processing', payment_method: 'cod' };
  assert.equal(tokenState(o), 'Paid'); assert.equal(tokenState({ ...o, amount_paid: 0, status: 'pending_payment' }), 'Required, not paid'); assert.equal(tokenState({ token_required: false }), 'Not needed');
  const row = { token_shown: true, updated_at: new Date(Date.now() - 3600e3).toISOString() };
  assert.equal(tokenStateOf(row, o), 'paid');
  assert.equal(tokenStateOf(row, { ...o, payment_method: 'online', token_required: false }), 'prepaid');
  assert.equal(tokenStateOf(row, null), 'abandoned');
  assert.equal(tokenStateOf({ ...row, updated_at: new Date().toISOString() }, null), 'shown');
  assert.equal(tokenStateOf({ token_shown: false, verdict: 'risky', mode: 'shadow' }, null), 'shadow');
  assert.equal(outcomeOf({ status: 'rto' }), 'rto'); assert.equal(outcomeOf({ status: 'processing' }), '');
  const rep = riskReport([
    { risk_verdict: 'risky', status: 'delivered', payment_method: 'cod', token_required: true, token_amount: 99, amount_paid: 99 },
    { risk_verdict: 'risky', status: 'rto', payment_method: 'cod', token_required: true, token_amount: 99, amount_paid: 99 },
    { risk_verdict: 'risky', status: 'delivered', payment_method: 'online', token_required: false, amount_paid: 2000 },
    { risk_verdict: 'normal', status: 'delivered', payment_method: 'cod', token_required: false, amount_paid: 0 },
  ]);
  assert.equal(rep.risky.orders, 3); assert.equal(rep.risky.tokenPaidPct, 66.7); assert.equal(rep.risky.prepaidPct, 33.3); assert.equal(rep.risky.rtoPct, 33.3); assert.equal(rep.normal.deliveredPct, 100);
});

test('rule 5: an area typed by the customer is Risky; a Google pick is safe unless the PIN is changed afterwards', () => {
  const pin = { pin: '560001', lat: 12.9716, lon: 77.5946, reach: 0 };
  const typed = run({ geo: { lat: null, lon: null, source: 'typed', googlePin: '' }, pin });
  assert.equal(typed.verdict, 'risky'); assert.deepEqual(codes(typed), ['typed_address']);
  assert.equal(run({ geo: { lat: 12.97, lon: 77.59, source: 'google', googlePin: '560001' }, pin }).verdict, 'normal', 'Google fills area and PIN: safe');
  const changed = run({ geo: { lat: 12.97, lon: 77.59, source: 'google', googlePin: '560002' }, pin });
  assert.deepEqual(codes(changed), ['typed_address']); assert.match(changed.reasons[0].text, /560002.*560001/);
  assert.equal(run({ geo: { lat: 12.9716, lon: 77.5946, source: 'gps', googlePin: '560001' }, pin }).verdict, 'normal', 'a location fill is judged by the distance rule only');
  assert.equal(run({ hasAddress: false, geo: { lat: null, lon: null, source: 'typed' } }).verdict, 'normal', 'abandoned checkouts have no address yet');
  assert.equal(run({ geo: { lat: null, lon: null, source: 'typed' }, pin }, {}, { risk_flag_typed_address: false }).verdict, 'normal', 'the rule can be switched off');
});

test('rule 5 is skipped when Google address search or the location lookup was not available', () => {
  const pin = { pin: '560001', lat: 12.9716, lon: 77.5946, reach: 0 };
  const typed = { geo: { lat: null, lon: null, source: 'typed', googlePin: '' }, pin };
  assert.equal(run(typed).verdict, 'risky');
  const r = run({ ...typed, googleUnavailable: true });
  assert.equal(r.verdict, 'normal'); assert.ok(r.unavailable.some((u) => u.code === 'typed_address'), 'said so in the admin');
  assert.equal(run({ ...typed, googleUnavailable: true, lines: [{ productId: 'a', qty: 2 }] }).verdict, 'risky', 'the other rules still apply');
});

test('rules 6 to 8: a house number without digits, and a landmark or area that is not a real name, are flagged', () => {
  const ok = { house: '12 B', landmark: 'Near Shiv Mandir', area: 'Green Park' };
  assert.equal(run(ok).verdict, 'normal');
  assert.deepEqual(codes(run({ ...ok, house: 'Ground floor' })), ['house_incomplete']);
  assert.deepEqual(codes(run({ ...ok, house: 'xx' })), ['house_incomplete']);
  assert.equal(run({ ...ok, house: 'H-4/12' }).verdict, 'normal');
  assert.deepEqual(codes(run({ ...ok, landmark: 'asdfgh' })), ['landmark_odd']);
  assert.deepEqual(codes(run({ ...ok, landmark: 'na' })), ['landmark_odd']);
  assert.deepEqual(codes(run({ ...ok, area: 'xxxx' })), ['area_odd']);
  assert.deepEqual(codes(run({ ...ok, area: 'bcdfgk' })), ['area_odd']);
  assert.equal(run({ ...ok, landmark: 'Sai Baba Temple', area: 'Hauz Khas Market' }).verdict, 'normal');
  assert.deepEqual(codes(run({ ...ok, house: 'none', landmark: 'ok', area: 'zzzz' })), ['house_incomplete', 'landmark_odd', 'area_odd']);
  assert.equal(run({ house: 'none', landmark: 'ok', area: 'zzzz' }, {}, NO_ADDR_RULES).verdict, 'normal', 'the rules can be switched off');
  assert.equal(run({ hasAddress: false, house: 'none', landmark: 'ok', area: 'zzzz' }).verdict, 'normal', 'abandoned checkouts have no address yet');
});
test('record only mode: Risky is recorded but no token is ever asked, even for a rule ticked Ask token', () => {
  const r = run({ lines: [{ productId: 'a', qty: 1 }], orderValue: 9000 });
  assert.equal(r.verdict, 'risky'); assert.equal(r.needsToken, true);
  assert.equal(tokenFor({ risk_mode: 'shadow' }, r), 0);
  assert.equal(tokenFor({ risk_mode: 'on' }, r), 99, 'On asks');
});
const ASK_NOTHING = Object.fromEntries(RULE_CODES.flatMap((c) => [['risk_token_' + c, false]]));
const U2 = { lines: [{ productId: 'a', size: 'M', qty: 2 }] };
test('per rule settings: flag and token are separate; a rule with neither ticked is off', () => {
  // Default: several units flags but does not ask for a token.
  const a = run(U2); assert.equal(a.verdict, 'risky'); assert.equal(a.needsToken, false); assert.equal(a.reasons[0].token, false); assert.equal(tokenFor({ risk_mode: 'on' }, a), 0);
  // Tick Ask token on it: now it does.
  const b = run(U2, {}, { risk_token_units: true }); assert.equal(b.needsToken, true); assert.equal(b.reasons[0].token, true); assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 99 }, b), 99);
  // Untick both: the rule is off.
  const c = run(U2, {}, { risk_flag_units: false, risk_token_units: false }); assert.equal(c.verdict, 'normal'); assert.deepEqual(c.reasons, []);
  // Two rules fire; only one asks. The token is needed.
  const d = run({ lines: [{ productId: 'a', size: 'M', qty: 2 }], orderValue: 9000 }, { orders: [order('delivered')] }); assert.deepEqual(codes(d).sort(), ['high_value', 'units']); assert.equal(d.needsToken, true);
  // Staff mark always-token always asks, and Trusted always clears.
  assert.equal(run({}, { flag: 'always_token' }).needsToken, true);
  const tr = run({ ...U2, orderValue: 9000 }, { flag: 'trusted' }); assert.equal(tr.verdict, 'normal'); assert.equal(tr.needsToken, false);
});
test('settings: ticking Ask token also ticks Mark Risky, and the new settings validate', () => {
  const cur = { ...RISK_DEFAULTS, risk_flag_units: false, risk_token_units: false };
  const out = cleanSettings('commerce', { risk_token_units: true }, cur);
  assert.equal(out.risk_token_units, true); assert.equal(out.risk_flag_units, true);
  assert.equal(cleanSettings('commerce', { risk_high_value_amount: '8000', risk_duplicate_days: '10' }, cur).risk_high_value_amount, 8000);
  assert.throws(() => cleanSettings('commerce', { risk_duplicate_days: 0 }, cur));
  assert.equal(RISK_DEFAULTS.risk_flag_duplicate_order, true); assert.equal(RISK_DEFAULTS.risk_token_duplicate_order, true);
  assert.equal(RISK_DEFAULTS.risk_flag_high_value, true); assert.equal(RISK_DEFAULTS.risk_token_high_value, true);
  assert.equal(RISK_DEFAULTS.risk_token_last_order, false); assert.equal(RISK_DEFAULTS.risk_token_units, false);
  assert.equal(RISK_DEFAULTS.risk_high_value_amount, 5000); assert.equal(RISK_DEFAULTS.risk_duplicate_days, 30);
});
const HOOD = [{ productId: 'p1', size: 'M', qty: 1 }];
test('duplicate order: the same items as an earlier order that is not delivered yet', () => {
  const prev = (status, extra = {}) => order(status, { items: [{ productId: 'p1', size: 'M', qty: 1 }], ...extra });
  const r = run({ lines: HOOD }, { orders: [prev('processing')] });
  assert.ok(codes(r).includes('duplicate_order')); assert.equal(r.needsToken, true); assert.match(r.reasons.find((x) => x.code === 'duplicate_order').text, /Same items as order BR1042 .*placed 3 days ago/);
  assert.ok(!codes(run({ lines: HOOD }, { orders: [prev('delivered')] })).includes('duplicate_order'), 'a delivered one was received, so buying again is not a duplicate');
  assert.ok(!codes(run({ lines: [{ productId: 'p1', size: 'L', qty: 1 }] }, { orders: [prev('processing')] })).includes('duplicate_order'), 'another size is a different order');
  assert.ok(!codes(run({ lines: [{ productId: 'p2', size: 'M', qty: 1 }] }, { orders: [prev('processing')] })).includes('duplicate_order'));
  assert.ok(codes(run({ lines: [{ productId: 'p1', size: 'M', qty: 3 }] }, { orders: [prev('paid')] })).includes('duplicate_order'), 'quantity does not matter');
  assert.ok(!codes(run({ lines: HOOD }, { orders: [prev('processing', { created_at: daysAgo(40) })] })).includes('duplicate_order'), 'older than the window');
  assert.ok(codes(run({ lines: HOOD }, { orders: [prev('processing', { created_at: daysAgo(40) })] }, { risk_duplicate_days: 60 })).includes('duplicate_order'), 'the window is a setting');
  assert.ok(!codes(run({ lines: HOOD }, { orders: [prev('cancelled')] })).includes('duplicate_order'), 'cancelled before shipping does not count');
  assert.ok(!codes(run({ lines: HOOD }, { orders: [prev('pending_payment')] })).includes('duplicate_order'), 'an unpaid attempt is not an order');
  assert.ok(!codes(run({ lines: HOOD }, { orders: [{ ...prev('processing'), items: null }] })).includes('duplicate_order'), 'an old order with no item list is skipped, not guessed');
  assert.ok(!codes(run({ lines: HOOD }, { orders: [prev('processing')] }, { risk_flag_duplicate_order: false, risk_token_duplicate_order: false })).includes('duplicate_order'), 'can be switched off');
  const two = run({ lines: [{ productId: 'p1', size: 'M', qty: 1 }, { productId: 'p2', size: 'M', qty: 1 }] }, { orders: [order('paid', { items: [{ productId: 'p2', size: 'M', qty: 1 }, { productId: 'p1', size: 'M', qty: 1 }] })] });
  assert.ok(codes(two).includes('duplicate_order'), 'same set in another order');
});
test('high order value: above the amount in settings, 0 switches it off, token by default', () => {
  assert.equal(run({ orderValue: 5000 }).verdict, 'normal', 'exactly the amount is not above it');
  const r = run({ orderValue: 5001 }); assert.deepEqual(codes(r), ['high_value']); assert.equal(r.needsToken, true); assert.match(r.reasons[0].text, /\u20b95,001 is above \u20b95,000/);
  assert.equal(run({ orderValue: 7999 }, {}, { risk_high_value_amount: 8000 }).verdict, 'normal', 'the amount is a setting');
  assert.equal(run({ orderValue: 8001 }, {}, { risk_high_value_amount: 8000 }).verdict, 'risky');
  assert.equal(run({ orderValue: 99999 }, {}, { risk_high_value_amount: 0 }).verdict, 'normal', '0 = off');
  assert.equal(run({}).verdict, 'normal', 'no value given: nothing to judge');
  assert.equal(run({ orderValue: 9000 }, {}, { risk_token_high_value: false }).needsToken, false, 'flag without token');
  assert.equal(run({ orderValue: 9000 }, {}, { risk_flag_high_value: false, risk_token_high_value: false }).verdict, 'normal');
});
