import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

process.env.SUPABASE_SERVICE_ROLE_KEY = 'unit-test-only';
const { lookupPin, parsePinList, inPinList, distanceKm, PIN_DATA_INFO } = await import('../lib/pin-lookup.js');
const { checkAddress, isJunkText, cleanGeo } = await import('../lib/address-check.js');
const { cleanSettings } = await import('../lib/settings-clean.js');
const { shapeAddress, areaFrom, pinFrom } = await import('../lib/google-address.js');

const good = { house: '12', area: 'C Scheme', landmark: 'Near Raj Mandir', pincode: '302001', city: 'Jaipur', state: 'Rajasthan', method: 'online', phoneVerified: true, geo: {} };

test('PIN list: known PINs give city, state and areas; unknown PINs give nothing', () => {
  const j = lookupPin('302001');
  assert.equal(j.city, 'Jaipur'); assert.equal(j.state, 'Rajasthan'); assert.ok(j.areas.length >= 1);
  assert.equal(lookupPin('110001').state, 'Delhi');
  assert.equal(lookupPin('999999'), null);
  assert.equal(lookupPin('12345'), null);
  assert.ok(PIN_DATA_INFO.count > 19000);
});
test('PIN list text: single PINs, starts and bad entries', () => {
  const { items, bad } = parsePinList('302001, 79*\n 12ab ,  400001');
  assert.deepEqual(items, ['302001', '79*', '400001']); assert.deepEqual(bad, ['12ab']);
  assert.equal(inPinList('791001', '79*'), true); assert.equal(inPinList('302001', '79*'), false);
});
test('a good address passes', () => {
  const r = checkAddress(good);
  assert.equal(r.result, 'pass'); assert.deepEqual(r.blocks, {});
});
test('invalid PIN is a hard block', () => {
  const r = checkAddress({ ...good, pincode: '999999' });
  assert.equal(r.result, 'block'); assert.ok(r.blocks.pincode);
});
test('missing house and landmark are hard blocks', () => {
  const r = checkAddress({ ...good, house: '', landmark: '' });
  assert.equal(r.result, 'block'); assert.ok(r.blocks.house && r.blocks.landmark);
});
test('junk text is a hard block', () => {
  for (const bad of ['asdf', 'xxxx', 'aaaaa', '123456', 'test', '!!!']) assert.equal(isJunkText(bad), true, bad);
  for (const ok of ['Near Raj Mandir', 'Opp. SBI bank', 'Hanuman temple']) assert.equal(isJunkText(ok), false, ok);
  assert.equal(checkAddress({ ...good, landmark: 'asdf' }).result, 'block');
  assert.equal(checkAddress({ ...good, landmark: '1234567' }).result, 'block');
  assert.equal(isJunkText('12', { allowDigitsOnly: true }), false);        // a house number may be digits only
});
test('not serviceable PIN blocks; COD-off PIN blocks only cash on delivery', () => {
  assert.equal(checkAddress(good, { blockedPins: '302*' }).result, 'block');
  assert.equal(checkAddress({ ...good, method: 'cod' }, { codOffPins: '302001' }).result, 'block');
  assert.equal(checkAddress({ ...good, method: 'online' }, { codOffPins: '302001' }).result, 'pass');
});
test('wrong city or state is corrected from the PIN, not blocked', () => {
  const r = checkAddress({ ...good, city: 'Mumbai', state: 'Gujarat' });
  assert.equal(r.city, 'Jaipur'); assert.equal(r.state, 'Rajasthan');
  assert.notEqual(r.result, 'block');
});
test('typed PIN far from the pinned location is a soft flag, near is a pass', () => {
  const near = checkAddress({ ...good, geo: { lat: 26.91, lon: 75.79, source: 'gps' } });
  assert.equal(near.result, 'pass');
  const far = checkAddress({ ...good, geo: { lat: 19.07, lon: 72.87, source: 'gps' } });   // Mumbai
  assert.equal(far.result, 'flag'); assert.ok(far.reasons.some((x) => x.code === 'far'));
});
test('PIN differing from the one Google gave is a soft flag', () => {
  const r = checkAddress({ ...good, geo: { source: 'google', googlePin: '302002' } });
  assert.equal(r.result, 'flag');
});
test('COD without a confirmed phone is a soft flag', () => {
  assert.equal(checkAddress({ ...good, method: 'cod', phoneVerified: false }).result, 'flag');
});
test('browser coordinates are cleaned', () => {
  assert.deepEqual(cleanGeo({ lat: '0', lon: '0', source: 'gps' }).lat, null);
  assert.equal(cleanGeo({ lat: 26.9, lon: 75.8, source: 'hacker' }).source, 'typed');
  assert.equal(cleanGeo({ lat: 26.9, lon: 75.8, source: 'gps' }).source, 'gps');
});
test('Google parts: area, PIN and city from the PIN list', () => {
  const comps = [{ types: ['sublocality_level_1'], name: 'C Scheme' }, { types: ['locality'], name: 'Jaipur' }, { types: ['postal_code'], name: '302001' }];
  assert.equal(areaFrom(comps), 'C Scheme'); assert.equal(pinFrom(comps), '302001');
  const s = shapeAddress({ components: comps, lat: 26.9, lon: 75.8, area: '', source: 'google' });
  assert.equal(s.city, 'Jaipur'); assert.equal(s.state, 'Rajasthan');
  const none = shapeAddress({ components: [{ types: ['locality'], name: 'Jaipur' }], lat: 26.9, lon: 75.8, area: 'X', source: 'google' });
  assert.equal(none.needPin, true); assert.equal(none.pincode, '');
});
test('admin PIN lists are validated and stored tidy', () => {
  const out = cleanSettings('commerce', { blocked_pins: '302001\n79* , 302001', cod_off_pins: '', prepaid_if_flagged: true });
  assert.equal(out.blocked_pins, '302001, 79*'); assert.equal(out.prepaid_if_flagged, true);
  assert.throws(() => cleanSettings('commerce', { blocked_pins: 'abc' }), /Not serviceable/);
});
test('distance helper is sane', () => { assert.ok(Math.abs(distanceKm(28.61, 77.21, 19.07, 72.87) - 1150) < 60); });

test('the Google key and the PIN data never reach the browser build', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const clientFiles = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.next', '.git'].includes(f.name)) continue; const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(jsx?|mjs)$/.test(f.name)) { const t = fs.readFileSync(p, 'utf8'); if (/^\s*['"]use client['"]/.test(t)) clientFiles.push([p, t]); } } };
  walk(path.join(root, 'components')); walk(path.join(root, 'app'));
  assert.ok(clientFiles.length > 5);
  for (const [p, t] of clientFiles) {
    assert.ok(!/GOOGLE_MAPS_API_KEY/.test(t), p + ' mentions the Google key');
    assert.ok(!/pin-data|pin-lookup|google-address|address-check/.test(t), p + ' imports server-only address code');
  }
  assert.ok(!/NEXT_PUBLIC_GOOGLE/.test(fs.readFileSync(path.join(root, '.env.example'), 'utf8')));
});

test('COD only for the allowed PIN list when it is filled', () => {
  const lists = { codOnPins: '110001, 3020*' };
  const mum = { ...good, pincode: '400001', city: 'Mumbai', state: 'Maharashtra' };
  assert.equal(checkAddress({ ...good, method: 'cod' }, lists).result, 'pass');
  assert.equal(checkAddress({ ...mum, method: 'cod' }, lists).result, 'block');
  assert.equal(checkAddress({ ...mum, method: 'online' }, lists).result, 'pass');
  assert.equal(checkAddress({ ...mum, method: 'cod' }, { codOnPins: '' }).result, 'pass');
});

// ---- prepaid discount and free COD shipping (pricing) ----
const { computeTotals, prepaidDiscount } = await import('../lib/pricing.js');
const S = { shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 0, cod_upfront_percent: 0, prepaid_discount_type: 'flat', prepaid_discount_value: 100, prepaid_discount_min: 0, prepaid_discount_cap: 0, cod_free_shipping: true };
const one = (price) => [{ productId: 'p', price, qty: 1 }];
test('prepaid flat discount applies to online only; COD ships free', () => {
  const on = computeTotals({ lines: one(2000), method: 'online', settings: S });
  assert.equal(on.prepaid_discount, 100); assert.equal(on.shipping, 99); assert.equal(on.total, 2000 - 100 + 99);
  const cod = computeTotals({ lines: one(2000), method: 'cod', settings: S });
  assert.equal(cod.prepaid_discount, 0); assert.equal(cod.shipping, 0); assert.equal(cod.total, 2000);
  assert.equal(computeTotals({ lines: one(2000), method: 'cod', settings: { ...S, cod_free_shipping: false } }).shipping, 99);
});
test('prepaid discount: minimum value, percent with cap, never below zero, free shipping unaffected', () => {
  assert.equal(prepaidDiscount(1499, { ...S, prepaid_discount_min: 1500 }), 0);
  assert.equal(prepaidDiscount(1500, { ...S, prepaid_discount_min: 1500 }), 100);
  assert.equal(prepaidDiscount(3000, { ...S, prepaid_discount_type: 'percent', prepaid_discount_value: 10 }), 300);
  assert.equal(prepaidDiscount(3000, { ...S, prepaid_discount_type: 'percent', prepaid_discount_value: 10, prepaid_discount_cap: 150 }), 150);
  assert.equal(prepaidDiscount(50, S), 50);
  assert.equal(prepaidDiscount(5000, { ...S, prepaid_discount_type: 'none' }), 0);
  // 3000 order is over the free-shipping line; a 100 discount must not take it back under
  const t = computeTotals({ lines: one(3000), method: 'online', settings: S });
  assert.equal(t.shipping, 0); assert.equal(t.total, 2900);
});
test('prepaid discount settings are validated', () => {
  assert.throws(() => cleanSettings('commerce', { prepaid_discount_type: 'half' }), /Prepaid discount/);
  assert.throws(() => cleanSettings('commerce', { prepaid_discount_type: 'percent', prepaid_discount_value: 95 }), /90/);
  const o = cleanSettings('commerce', { prepaid_discount_type: 'flat', prepaid_discount_value: 100, cod_free_shipping: true });
  assert.equal(o.prepaid_discount_value, 100); assert.equal(o.cod_free_shipping, true);
});
