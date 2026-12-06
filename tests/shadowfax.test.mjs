import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseServiceability, checkServiceability, sfxConfig, clearServiceabilityCache } from '../lib/shadowfax.js';

const env = { SHADOWFAX_API_TOKEN: 'tok123' };
const ok = (body) => async () => ({ ok: true, status: 200, json: async () => body });

test('config: staging by default, token never required to build it', () => {
  assert.match(sfxConfig(env).base, /dale\.staging\.shadowfax\.in\/api$/);
  assert.match(sfxConfig({ ...env, SHADOWFAX_ENV: 'production' }).base, /^https:\/\/dale\.shadowfax\.in\/api$/);
  assert.equal(sfxConfig(env).service, 'customer_delivery'); assert.equal(sfxConfig(env).enforce, false);
});
test('parses the documented array and checks the tier when one is set', () => {
  const body = [{ code: 560007, services: ['Regular'] }, { code: 110005, services: ['Marketplace'] }];
  const r = parseServiceability(body, ['560007', '110005', '999999']);
  assert.equal(r['560007'].serviceable, true); assert.equal(r['999999'].serviceable, false);
  const t = parseServiceability(body, ['110005', '560007'], 'surface_mkt');
  assert.equal(t['110005'].serviceable, false, 'listed, but not with the Surface tier');
  assert.equal(parseServiceability({ nope: 1 }, ['1']), null);
});
test('sends the Token header and the pins, caches answers, and fails open', async () => {
  clearServiceabilityCache();
  let seen = null; let calls = 0;
  const f = async (url, o) => { calls += 1; seen = { url, auth: o.headers.Authorization }; return { ok: true, status: 200, json: async () => [{ code: 560034, services: ['Marketplace'] }] }; };
  const a = await checkServiceability(['560034', '560034', 'abc'], { env, fetchFn: f });
  assert.equal(a.results['560034'].serviceable, true); assert.equal(seen.auth, 'Token tok123');
  assert.match(seen.url, /service=customer_delivery&pincodes=560034/);
  await checkServiceability(['560034'], { env, fetchFn: f }); assert.equal(calls, 1, 'second answer comes from the cache');
  clearServiceabilityCache();
  const down = await checkServiceability(['560034'], { env, fetchFn: async () => { throw new Error('x'); } });
  assert.deepEqual(down.results, {}); assert.match(down.error, /could not be reached/);
  const bad = await checkServiceability(['560034'], { env, fetchFn: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.match(bad.error, /401/);
  assert.equal((await checkServiceability(['560034'], { env: {} })).configured, false);
});
