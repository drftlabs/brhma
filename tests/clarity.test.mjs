import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

process.env.SUPABASE_SERVICE_ROLE_KEY = 'unit-test-only';
const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const { lastActionFor, clarityAllowed, clarityLinks, recordingExpired, CLARITY_ID, CLARITY_HOME, actionLabel, RECORDING_DAYS } = await import('../lib/clarity.js');
const { visitorView, sourceOf, chunks, duration } = await import('../lib/visitors.js');
const { cleanSettings } = await import('../lib/settings-clean.js');

test('last action uses the existing event names', () => {
  assert.deepEqual(lastActionFor('view', '/'), { action: 'view_home', detail: null });
  assert.deepEqual(lastActionFor('view', '/products/orbit'), { action: 'view_product', detail: 'orbit' });
  assert.deepEqual(lastActionFor('cart', '/products/orbit'), { action: 'add_to_cart', detail: null });
  assert.deepEqual(lastActionFor('checkout', '/'), { action: 'checkout', detail: null });
  assert.equal(lastActionFor('view', '/policies/terms').action, 'other');
  assert.equal(lastActionFor('nonsense', '/').action, null);
  assert.equal(actionLabel('view_product', 'orbit'), 'Viewed product (orbit)');
  assert.equal(actionLabel('purchase'), 'Placed order');
});

test('no Clarity, and no visitor beacon, for staff, bots or admin pages', async () => {
  assert.equal(clarityAllowed({ path: '/' }), true);
  assert.equal(clarityAllowed({ path: '/admin/orders' }), false);
  assert.equal(clarityAllowed({ path: '/', staff: true }), false);
  assert.equal(clarityAllowed({ path: '/', webdriver: true }), false);
  assert.equal(clarityAllowed({ path: '/', userAgent: 'Googlebot/2.1' }), false);
  // The browser beacon (which also updates the visitor row) is skipped for staff and bots.
  const sent = [];
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  globalThis.location = { pathname: '/' };
  Object.defineProperty(globalThis, 'navigator', { value: { webdriver: false, userAgent: 'Mozilla/5.0 iPhone', sendBeacon: (u, b) => { sent.push(JSON.parse(b)); return true; } }, configurable: true });
  const { track } = await import('../components/store/client.js');
  track('view'); assert.equal(sent.length, 1);
  store.set('brhma_staff', '1'); track('view'); assert.equal(sent.length, 1, 'staff flag blocks the beacon');
  store.delete('brhma_staff');
  Object.defineProperty(globalThis, 'navigator', { value: { webdriver: false, userAgent: 'Googlebot', sendBeacon: (u, b) => { sent.push(1); return true; } }, configurable: true });
  track('view'); assert.equal(sent.length, 1, 'bots send nothing');
  const route = read('app/api/events/route.js');
  assert.match(route, /bot\|crawl\|spider\|preview\|headless/);
});

test('Clarity ids ride on an existing beacon, once', async () => {
  const sent = []; const store = new Map([['brhma_clarity', JSON.stringify({ u: 'abc', s: 'def', sent: false })]]);
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  Object.defineProperty(globalThis, 'navigator', { value: { webdriver: false, userAgent: 'Mozilla/5.0', sendBeacon: (u, b) => { sent.push(JSON.parse(b)); return true; } }, configurable: true });
  const { track } = await import('../components/store/client.js');
  track('view'); track('view');
  assert.equal(sent[0].clarityUser, 'abc'); assert.equal(sent[0].claritySession, 'def');
  assert.equal(sent[1].clarityUser, undefined, 'sent only once');
});

test('nothing personal is sent through the Clarity API', () => {
  const files = ['components/store/Clarity.jsx', 'components/store/client.js'];
  const calls = [];
  for (const f of files) for (const line of read(f).split('\n')) if (/clarity\??\.?\(|clarityTag\(/.test(line) && !/^\s*(\/\/|\*|export function clarityTag)/.test(line)) calls.push(line);
  assert.ok(calls.length >= 5);
  for (const l of calls) assert.ok(!/name|email|phone|address|landmark|customer|form\b|\.value/i.test(l.replace(/friendly|clarity_user|userId/gi, '')), 'personal data in: ' + l.trim());
  const keys = new Set([...calls.join('\n').matchAll(/'set',\s*'([a-z_]+)'|clarityTag\('([a-z_]+)'/g)].map((m) => m[1] || m[2]));
  assert.deepEqual([...keys].sort(), ['last_action', 'order', 'visitor']);
  // identify gets only our own random visitor id and session id
  assert.match(read('components/store/Clarity.jsx'), /clarity\('identify', vid, sessionId\(\)\)/);
});

test('password, code and payment fields are masked; name, phone and address fields are unmasked', () => {
  const MASK = 'data-clarity-mask="True"'; const UNMASK = 'data-clarity-unmask="True"';
  assert.ok(/<input id="ac-pass"[^>]*data-clarity-mask="True"/.test(read('components/store/AccountView.jsx')), 'password');
  const otp = read('components/store/OtpModal.jsx');
  assert.ok(/<input key=\{i\}[^>]*data-clarity-mask="True"/.test(otp), 'code boxes');
  assert.ok(otp.includes('s-boxes') && otp.includes(MASK));
  const checkout = read('components/store/CheckoutForm.jsx');
  assert.ok(/<input id=\{'co-' \+ k\} name=\{k\} data-clarity-unmask="True"/.test(checkout), 'name, email');
  assert.ok(/<input id="co-phone" name="phone" data-clarity-unmask="True"/.test(checkout), 'phone');
  assert.ok(checkout.includes('<ul className="s-mini" ' + UNMASK), 'order summary');
  assert.ok(read('components/store/AddressFields.jsx').includes("'data-clarity-unmask': 'True'"), 'address fields');
  assert.ok(read('components/store/ContactForm.jsx').includes(UNMASK));
  // No card, UPI or bank field exists in our pages: payment is entered in Razorpay's own window.
  for (const f of fs.readdirSync(path.join(root, 'components/store')).filter((x) => x.endsWith('.jsx'))) assert.ok(!/cardnumber|cc-number|autoComplete="cc-/i.test(read('components/store/' + f)), f);
});

test('Clarity project id and recordings link are validated', () => {
  assert.ok(CLARITY_ID.test('abcd1234ef'));
  assert.ok(!CLARITY_ID.test('ab c'));
  assert.equal(cleanSettings('store', { clarity_project_id: ' abcd1234ef ' }).clarity_project_id, 'abcd1234ef');
  assert.equal(cleanSettings('store', { clarity_project_id: '' }).clarity_project_id, '');
  assert.throws(() => cleanSettings('store', { clarity_project_id: '<script>' }), /Clarity Project ID/);
  assert.throws(() => cleanSettings('store', { clarity_recordings_url: 'https://evil.example/x' }), /Clarity recordings link/);
  assert.equal(cleanSettings('store', { clarity_recordings_url: 'https://clarity.microsoft.com/projects/view/abc/impressions' }).clarity_recordings_url, 'https://clarity.microsoft.com/projects/view/abc/impressions');
  assert.ok(!('clarity_recordings_url' in (() => { const { clarity_recordings_url: _r, ...s } = { clarity_recordings_url: 1 }; return s; })()));
});

test('link builder: no direct link, filter value is the visitor id, 30-day expiry', () => {
  const now = Date.parse('2026-12-31T00:00:00Z');
  const fresh = clarityLinks({ visitorId: 'v-1', lastSeen: '2026-12-20T00:00:00Z', now });
  assert.equal(fresh.expired, false); assert.equal(fresh.direct, false); assert.equal(fresh.url, CLARITY_HOME); assert.equal(fresh.filterValue, 'v-1');
  assert.equal(clarityLinks({ visitorId: 'v-1', lastSeen: '2026-12-20T00:00:00Z', now, recordingsUrl: 'https://clarity.microsoft.com/projects/view/p/impressions' }).url, 'https://clarity.microsoft.com/projects/view/p/impressions');
  assert.equal(clarityLinks({ visitorId: 'v-1', lastSeen: '2026-12-20T00:00:00Z', now, recordingsUrl: 'https://evil.example/' }).url, CLARITY_HOME);
  assert.match(clarityLinks({ visitorId: 'v-1', clarityUser: 'u9', lastSeen: '2026-12-20T00:00:00Z', now }).help, /u9/);
  assert.equal(RECORDING_DAYS, 30);
  assert.equal(recordingExpired('2026-12-01T00:00:00Z', now), false);   // exactly 30 days
  assert.equal(recordingExpired('2026-11-30T23:59:00Z', now), true);
  assert.equal(clarityLinks({ visitorId: 'v-1', lastSeen: '2026-10-01T00:00:00Z', now }).url, '');
  assert.equal(recordingExpired(null, now), true);
});

test('visitor view: name from order, order links, timeline, personal details kept off the row', () => {
  const v = { visitor_id: 'v1', number: 123, first_seen: '2026-12-02T10:00:00Z', last_seen: '2026-12-02T10:20:00Z', landing_path: '/', seconds: 400, pages: 5, last_action: 'purchase', last_action_detail: null,
    utm_source: 'instagram', device: 'mobile', first_cart_at: '2026-12-02T10:03:00Z', checkout_at: '2026-12-02T10:10:00Z', session_ids: ['s1', 's2'], clarity_user: 'u1' };
  const orders = [{ id: 'o1', order_number: 'BR-10', name: 'Asha', created_at: '2026-12-02T10:15:30Z', session_id: 's2' }, { id: 'o9', order_number: 'BR-99', name: 'Other', created_at: '2026-12-02T10:15:30Z', session_id: 'zz' }];
  const w = visitorView(v, { orders, now: Date.parse('2026-12-03T00:00:00Z') });
  assert.equal(w.label, 'Visitor 123'); assert.equal(w.name, 'Asha'); assert.deepEqual(w.orders, [{ id: 'o1', number: 'BR-10' }]);
  assert.equal(w.timeline.secondsToFirstBag, 180); assert.equal(w.timeline.secondsCheckoutToOrder, 330); assert.equal(w.lastActionText, 'Placed order'); assert.equal(w.source, 'instagram');
  const anon = visitorView({ ...v, session_ids: ['q'] }, {});
  assert.equal(anon.name, ''); assert.equal(anon.label, 'Visitor 123');
  assert.equal(visitorView({ ...v, session_ids: ['c1'] }, { checkouts: [{ session_id: 'c1', name: 'Ravi' }] }).name, 'Ravi');
  // the visitors table holds no personal columns
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/009_visitors.sql'), 'utf8').split('create or replace function')[0];
  assert.ok(!/\b(name|email|phone|address)\b\s+text/i.test(sql));
  assert.equal(sourceOf({ referrer: 'https://www.google.com/search?q=x' }), 'google.com'); assert.equal(sourceOf({}), 'Direct');
  assert.deepEqual(chunks([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.equal(duration(75), '1m 15s'); assert.equal(duration(null), '—');
});

test('Visitors tab uses its own permission and reads in pages of 50', () => {
  assert.ok(read('lib/permissions.js').includes("['visitors', 'Visitors']"));
  const api = read('app/api/admin/visitors/route.js');
  assert.match(api, /requireAdmin\(req, 'visitors'\)/);
  assert.match(read('lib/visitors.js'), /PAGE_SIZE = 50/);
  const sql = read('supabase/migrations/009_visitors.sql');
  assert.match(sql, /visitors_last_seen_idx/); assert.match(sql, /visitors_number_idx/); assert.match(sql, /gin \(session_ids\)/);
});
