import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessRisk, tokenFor, tokenState, junkName, junkEmail, weakLandmark, hashIp, addressKey, indiaHour, advanceMismatch, RISK_DEFAULTS } from '../lib/order-risk.js';
import { computeTotals, prepaidDiscount, paymentState } from '../lib/pricing.js';
import { planAction } from '../lib/order-actions.js';
import { cleanSettings } from '../lib/settings-clean.js';
import { tokenStateOf, outcomeOf, riskReport } from '../lib/risk-report.js';

// 2026-12-06 12:00 India time = 06:30 UTC
const NOON = Date.UTC(2026, 11, 6, 6, 30);
const ist = (h, m = 0) => Date.UTC(2026, 11, 6, h, m) - 330 * 60e3;
const base = { name: 'Rahul Sharma', email: 'rahul.sharma@gmail.com', phone: '9876543210', landmark: 'Shiv Mandir', hasAddress: true, geo: { lat: 28.6, lon: 77.2 }, pin: { lat: 28.6, lon: 77.2 }, softFlags: 0, lines: [{ productId: 'p1', size: 'M', name: 'Orbit' }], openedAtMs: NOON - 120e3, checkFill: true, nowMs: NOON };
const calm = { recent: [], failures: [], delivered: 0, ipOrders: 1, sameAddressOtherPhone: [], flag: null };
const run = (o = {}, h = {}, s = {}) => assessRisk(s, { ...base, ...o }, { ...calm, ...h });
const codes = (r) => r.reasons.map((x) => x.code);
const daysAgo = (d) => new Date(NOON - d * 86400e3).toISOString();

test('a clean order is Normal', () => { const r = run(); assert.equal(r.verdict, 'normal'); assert.equal(r.score, 0); assert.deepEqual(r.reasons, []); });

test('rule a: another order with the same phone or email within 14 days is Risky; after 14 days it is not', () => {
  assert.equal(run({}, { recent: [{ order_number: 'BR1042', created_at: daysAgo(3), status: 'processing', via: 'phone' }] }).verdict, 'risky');
  const r = run({}, { recent: [{ order_number: 'BR1042', created_at: daysAgo(3), status: 'processing', via: 'phone' }] });
  assert.match(r.reasons[0].text, /BR1042 3 days ago with the same phone, not yet delivered/);
  assert.equal(run({}, { recent: [{ order_number: 'BR1', created_at: daysAgo(13.9), status: 'shipped', via: 'email' }] }).verdict, 'risky');
  assert.equal(run({}, { recent: [{ order_number: 'BR1', created_at: daysAgo(14.1), status: 'shipped', via: 'email' }] }).verdict, 'normal');
  // cancelled by us before shipping does not count
  assert.equal(run({}, { recent: [{ order_number: 'BR1', created_at: daysAgo(1), status: 'cancelled', shipped_at: null, via: 'phone' }] }).verdict, 'normal');
  assert.equal(run({}, { recent: [{ order_number: 'BR1', created_at: daysAgo(1), status: 'cancelled', shipped_at: daysAgo(0.5), via: 'phone' }] }).verdict, 'risky');
});
test('rule b: an earlier RTO or refusal is Risky, for phone, email or address', () => {
  for (const via of ['phone', 'email', 'address']) for (const status of ['rto', 'refused']) assert.equal(run({}, { failures: [{ order_number: 'BR9', status, via }] }).verdict, 'risky', via + status);
});
test('rule c: landmark missing, short or generic', () => {
  for (const l of ['', 'abc', 'na', 'near home', 'Nearby', 'same house', 'test']) assert.ok(codes(run({ landmark: l })).includes('landmark'), l);
  for (const l of ['Shiv Mandir', 'Sector 5 market', 'near Apollo Pharmacy']) assert.ok(!codes(run({ landmark: l })).includes('landmark'), l);
  assert.equal(run({ landmark: 'na' }).verdict, 'risky');
  assert.ok(weakLandmark('home', 'home'), 'editable list');
  assert.ok(!weakLandmark('home sweet apartments', 'home'));
});
test('rule d: pinned location 199 km passes, 200 km is Risky', () => {
  const at = (km) => ({ geo: { lat: 28.6 + km / 111.195, lon: 77.2 }, pin: { lat: 28.6, lon: 77.2 } });
  assert.ok(!codes(run(at(199))).includes('far'));
  assert.ok(codes(run(at(200.5))).includes('far'));
  assert.equal(run(at(300)).verdict, 'risky');
  const typed = run({ geo: { lat: null, lon: null } });
  assert.ok(!codes(typed).includes('far')); assert.ok(typed.unavailable.some((u) => u.code === 'far'));
});
test('rule e: filled in under 20 seconds is Risky: 19 yes, 21 no', () => {
  assert.ok(codes(run({ openedAtMs: NOON - 19e3 })).includes('fast'));
  assert.ok(!codes(run({ openedAtMs: NOON - 21e3 })).includes('fast'));
  assert.match(run({ openedAtMs: NOON - 14e3 }).reasons[0].text, /14 seconds/);
  const none = run({ openedAtMs: null }); assert.ok(!codes(none).includes('fast')); assert.ok(none.unavailable.some((u) => u.code === 'fast'));
  assert.ok(!codes(run({ openedAtMs: NOON - 5e3, checkFill: false })).includes('fast'), 'only when the order is submitted');
});
test('rule f: late night in India time, 25 points, boundaries', () => {
  const night = (h, m) => codes(run({ nowMs: ist(h, m), openedAtMs: ist(h, m) - 120e3 })).includes('night');
  assert.ok(night(0, 0)); assert.ok(night(4, 59)); assert.ok(!night(5, 0)); assert.ok(!night(23, 59)); assert.ok(night(2, 30));
  const r = run({ nowMs: ist(1, 0), openedAtMs: ist(1, 0) - 120e3 });
  assert.equal(r.score, 25); assert.equal(r.verdict, 'normal', '25 alone is under the threshold of 40');
  assert.equal(indiaHour(Date.UTC(2026, 11, 5, 18, 30)), 0);
});
test('rule g: several sizes of one item, 30 points', () => {
  const r = run({ lines: [{ productId: 'p1', size: 'M', name: 'Orbit' }, { productId: 'p1', size: 'L', name: 'Orbit' }] });
  assert.ok(codes(r).includes('sizes')); assert.equal(r.score, 30); assert.equal(r.verdict, 'normal');
  assert.ok(!codes(run({ lines: [{ productId: 'p1', size: 'M' }, { productId: 'p2', size: 'L' }] })).includes('sizes'));
});
test('rule h: junk names and emails', () => {
  for (const n of ['asdf', 'qwerty uiop', 'aaaa', 'x', 'A B', 'Test 12 34', 'xxxxxx']) assert.ok(junkName(n), n);
  for (const n of ['Rahul Sharma', 'Aditi Rao', 'Mo Lee']) assert.ok(!junkName(n), n);
  const dis = RISK_DEFAULTS.risk_disposable_domains;
  for (const e of ['x@mailinator.com', 'asdfgh@gmail.com', 'aaaaaa@gmail.com', 'zzzz1@yahoo.com']) assert.ok(junkEmail(e, dis), e);
  for (const e of ['rahul.sharma@gmail.com', 'aditi99@outlook.com']) assert.ok(!junkEmail(e, dis), e);
  const r = run({ name: 'asdf', email: 'asdfgh@mailinator.com' });
  assert.ok(codes(r).includes('junk')); assert.equal(r.score, 40); assert.equal(r.verdict, 'risky');
});
test('rule i: many orders from one network', () => {
  assert.ok(!codes(run({}, { ipOrders: 2 })).includes('ip'));
  assert.equal(run({}, { ipOrders: 3 }).verdict, 'risky');
  const n = run({}, { ipOrders: null }); assert.ok(n.unavailable.some((u) => u.code === 'ip'));
});
test('rule j: same address, different phone, within the window', () => {
  assert.equal(run({}, { sameAddressOtherPhone: [{ order_number: 'BR7', created_at: daysAgo(5) }] }).verdict, 'risky');
  assert.equal(run({}, { sameAddressOtherPhone: [{ order_number: 'BR7', created_at: daysAgo(15) }] }).verdict, 'normal');
});
test('rule k: each address notice is 15 points; three make Risky', () => {
  assert.equal(run({ softFlags: 1 }).score, 15);
  assert.equal(run({ softFlags: 2 }).verdict, 'normal');
  assert.equal(run({ softFlags: 3 }).verdict, 'risky');
});
test('points add up and thresholds are editable', () => {
  const r = run({ nowMs: ist(2, 0), openedAtMs: ist(2, 0) - 120e3, softFlags: 1 }); // 25 + 15 = 40
  assert.equal(r.score, 40); assert.equal(r.verdict, 'risky');
  assert.equal(run({ nowMs: ist(2, 0), openedAtMs: ist(2, 0) - 120e3, softFlags: 1 }, {}, { risk_threshold: 41 }).verdict, 'normal');
  assert.equal(run({ landmark: 'na' }, {}, { risk_pts_landmark: 10 }).verdict, 'normal');
});

test('trusted customers: a delivered order skips rules a, c to k; rule b still applies', () => {
  const messy = { landmark: 'na', name: 'asdf', openedAtMs: NOON - 3e3 };
  const recent = [{ order_number: 'BR1', created_at: daysAgo(2), status: 'processing', via: 'phone' }];
  assert.equal(run(messy, { delivered: 1, recent }).verdict, 'normal');
  assert.equal(run(messy, { delivered: 1, recent }).trusted, true);
  assert.equal(run(messy, { delivered: 0, recent }).verdict, 'risky');
  assert.equal(run(messy, { delivered: 1, recent }, { risk_trust_skip: false }).verdict, 'risky', 'the setting turns the exemption off');
  assert.equal(run(messy, { flag: 'trusted', recent }).verdict, 'normal', 'manual Trusted works without a delivered order');
  // rule b overrides trust, automatic or manual
  const fail = [{ order_number: 'BR3', status: 'rto', via: 'phone' }];
  assert.equal(run({}, { delivered: 3, failures: fail }).verdict, 'risky');
  assert.equal(run({}, { flag: 'trusted', failures: fail }).verdict, 'risky');
  // always-token wins over trust and makes a clean order Risky
  assert.equal(run({}, { flag: 'always_token' }).verdict, 'risky');
  assert.equal(run({}, { flag: 'always_token', delivered: 5 }).verdict, 'risky');
});

test('IP hashing: salted, stable, never the raw address', () => {
  const a = hashIp('203.0.113.9', 'salt1'); const b = hashIp('203.0.113.9', 'salt2');
  assert.equal(a, hashIp('203.0.113.9', 'salt1')); assert.notEqual(a, b);
  assert.ok(!a.includes('203') && a.length === 32 && /^[0-9a-f]+$/.test(a));
  assert.equal(hashIp('unknown', 's'), null); assert.equal(hashIp('', 's'), null);
});
test('the address key matches the same address typed differently', () => {
  assert.equal(addressKey('12/B, Green Park', '110016'), addressKey('12 b green-park', '110016'));
  assert.notEqual(addressKey('12 B Green Park', '110016'), addressKey('12 B Green Park', '110017'));
});

const SETTINGS = { shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 100, cod_free_shipping: false, cod_upfront_percent: 0, prepaid_discount_type: 'flat', prepaid_discount_value: 150, prepaid_discount_min: 1000 };
const LINES = [{ productId: 'p1', size: 'M', qty: 1, price: 2100, name: 'x' }];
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
});
test('the saving shown equals the real prepaid discount, and none is shown when it does not apply', () => {
  const on = computeTotals({ lines: LINES, method: 'online', settings: SETTINGS });
  assert.equal(on.prepaid_discount, prepaidDiscount(2100, SETTINGS)); assert.equal(on.prepaid_discount, 150);
  const small = computeTotals({ lines: [{ ...LINES[0], price: 800 }], method: 'online', settings: SETTINGS });
  assert.equal(small.prepaid_discount, 0, 'below the minimum order');
  assert.equal(computeTotals({ lines: LINES, method: 'online', settings: { ...SETTINGS, prepaid_discount_type: 'percent', prepaid_discount_value: 10 } }).prepaid_discount, 210);
});
test('the server refuses COD without the advance, even if the browser is tampered with', () => {
  const t = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS, tokenAmount: 99 });
  assert.match(advanceMismatch(t, 0, 'cod'), /advance of ₹99/);
  assert.match(advanceMismatch(t, undefined, 'cod'), /advance of ₹99/);
  assert.equal(advanceMismatch(t, 99, 'cod'), null);
  const normal = computeTotals({ lines: LINES, method: 'cod', settings: SETTINGS });
  assert.equal(advanceMismatch(normal, 0, 'cod'), null); assert.equal(advanceMismatch(normal, undefined, 'cod'), null);
  assert.equal(advanceMismatch(t, 0, 'online'), null);
});
test('modes: only On asks for the advance; Shadow and Off change nothing for customers', () => {
  const risky = { verdict: 'risky' };
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 99 }, risky), 99);
  assert.equal(tokenFor({ risk_mode: 'shadow', risk_token_amount: 99 }, risky), 0);
  assert.equal(tokenFor({ risk_mode: 'off', risk_token_amount: 99 }, risky), 0);
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 99 }, { verdict: 'normal' }), 0);
  assert.equal(tokenFor({ risk_mode: 'on', risk_token_amount: 150 }, risky), 150, 'amount is editable');
});
test('settings: risk values validate', () => {
  const cur = { ...RISK_DEFAULTS };
  assert.equal(cleanSettings('commerce', { risk_mode: 'shadow' }, cur).risk_mode, 'shadow');
  assert.throws(() => cleanSettings('commerce', { risk_mode: 'maybe' }, cur));
  assert.throws(() => cleanSettings('commerce', { risk_threshold: -1 }, cur));
  assert.equal(cleanSettings('commerce', { risk_token_amount: '149' }, cur).risk_token_amount, 149);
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
