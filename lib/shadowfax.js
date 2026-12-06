// Shadowfax forward logistics. Step 1: serviceability (can Shadowfax deliver to this PIN?).
// Docs: https://developer.shadowfax.in/docs/forward-logistics/quickstart
// Server only. The API token is read from the environment and is never sent to a browser.
//   SHADOWFAX_API_TOKEN   required. Staging and production tokens are different.
//   SHADOWFAX_ENV         "staging" (default) or "production". SHADOWFAX_BASE_URL overrides both.
//   SHADOWFAX_SERVICE     the leg to check. Default "customer_delivery" (the customer's PIN). Other values: seller_pickup, seller_delivery, warehouse_pickup, warehouse_return, marketplace, regular.
//   SHADOWFAX_TIER        optional tier label that must be listed for the PIN, for example "Marketplace" or "Surface_Mkt". Empty: any listed tier counts.
//   SHADOWFAX_ENFORCE     "1" stops orders to PINs Shadowfax says it cannot serve. Default off: the answer is only recorded and shown to staff.
const BASES = { staging: 'https://dale.staging.shadowfax.in/api', production: 'https://dale.shadowfax.in/api' };
const TTL = 6 * 3600e3;
const cache = new Map();

export const sfxConfig = (env = process.env) => ({
  token: String(env.SHADOWFAX_API_TOKEN || '').trim(),
  base: String(env.SHADOWFAX_BASE_URL || BASES[env.SHADOWFAX_ENV === 'production' ? 'production' : 'staging']).replace(/\/+$/, ''),
  service: String(env.SHADOWFAX_SERVICE || 'customer_delivery').trim(),
  tier: String(env.SHADOWFAX_TIER || '').trim().toLowerCase(),
  enforce: env.SHADOWFAX_ENFORCE === '1',
});
export const sfxOn = (env = process.env) => Boolean(sfxConfig(env).token);

/** Reads the answer for the pins asked about. The API returns an array of { code, services }. */
export function parseServiceability(body, pins, tier = '') {
  const rows = Array.isArray(body) ? body : Array.isArray(body?.results) ? body.results : Array.isArray(body?.data) ? body.data : null;
  if (!rows) return null;
  const found = new Map(rows.map((r) => [String(r.code), Array.isArray(r.services) ? r.services.map(String) : []]));
  return Object.fromEntries(pins.map((p) => {
    const services = found.get(String(p)) || [];
    const ok = services.length > 0 && (!tier || services.some((s) => s.toLowerCase() === tier));
    return [p, { serviceable: ok, services }];
  }));
}

/**
 * Asks Shadowfax about up to 50 PINs. Returns { configured, results: { pin: { serviceable, services } }, error }.
 * If Shadowfax cannot be reached, results is empty and error says why, so the shop keeps working (never blocks a customer by mistake).
 */
export async function checkServiceability(pins, { env = process.env, fetchFn = fetch, now = Date.now() } = {}) {
  const cfg = sfxConfig(env);
  if (!cfg.token) return { configured: false, results: {}, error: 'not configured' };
  const list = [...new Set(pins.map(String).filter((p) => /^[1-9]\d{5}$/.test(p)))].slice(0, 50);
  const results = {}; const ask = [];
  for (const p of list) {
    const hit = cache.get(`${cfg.base}|${cfg.service}|${cfg.tier}|${p}`);
    if (hit && now - hit.at < TTL) results[p] = hit.value; else ask.push(p);
  }
  if (!ask.length) return { configured: true, results, error: '' };
  try {
    const url = `${cfg.base}/v1/clients/serviceability/?service=${encodeURIComponent(cfg.service)}&pincodes=${ask.join(',')}&count=${Math.max(25, ask.length)}`;
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 4000);
    let res;
    try { res = await fetchFn(url, { headers: { Authorization: `Token ${cfg.token}`, Accept: 'application/json' }, signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(timer); }
    if (!res.ok) return { configured: true, results, error: res.status === 401 ? 'Shadowfax rejected the token (401). Staging and production tokens differ.' : `Shadowfax answered ${res.status}.` };
    const parsed = parseServiceability(await res.json().catch(() => null), ask, cfg.tier);
    if (!parsed) return { configured: true, results, error: 'Shadowfax sent an answer we could not read.' };
    for (const [p, value] of Object.entries(parsed)) { cache.set(`${cfg.base}|${cfg.service}|${cfg.tier}|${p}`, { at: now, value }); results[p] = value; }
    return { configured: true, results, error: '' };
  } catch (e) {
    return { configured: true, results, error: e?.name === 'AbortError' ? 'Shadowfax did not answer in time.' : 'Shadowfax could not be reached.' };
  }
}
export const clearServiceabilityCache = () => cache.clear();
