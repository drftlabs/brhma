// Can cash on delivery be offered for a PIN? Pure logic with the courier and the cache passed in, so every path is tested.
//   1. The admin lists in Settings: "COD off PINs" and "COD allowed PINs" (when filled, COD is only for those).
//   2. A courier provider (Shadowfax) if it is set up. Its answer is remembered in the database for a while.
// Shadowfax's serviceability API has NO cash on delivery field (it only lists service tiers per PIN), so the provider
// reports whether the courier can deliver to the PIN at all. "Cannot deliver" means no COD. "Can deliver" is the best answer available.
import { inPinList } from './pin-lookup.js';

/** What the admin lists say about one PIN: false (COD off), true (on the allowed list), or null (the lists have no opinion). */
export function adminAnswer(pin, lists = {}) {
  if (inPinList(pin, lists.codOffPins)) return false;
  const allowed = String(lists.codOnPins || '').trim();
  if (allowed) return inPinList(pin, allowed);
  return null;
}

/**
 * @param provider { name, configured:boolean, check(pin) -> Promise<{available:boolean}|null> }   null means it could not answer
 * @param cache    { get(pin) -> Promise<{available, checked_at, source}|null>, set(pin, available, source) -> Promise }
 * @returns { available:boolean, source:'admin_list'|'shadowfax'|'shadowfax_cache'|'shadowfax_stale_cache'|'none', unknown:boolean, note:string }
 *   unknown is true only when a courier is set up but gave no answer and nothing else knows: COD stays available, the checkout is treated as Risky.
 */
export async function codAvailability(pin, { lists = {}, provider = null, cache = null, ttlHours = 24, now = Date.now() } = {}) {
  const admin = adminAnswer(pin, lists);
  if (admin === false) return { available: false, source: 'admin_list', unknown: false, note: 'The admin PIN list does not allow cash on delivery here.' };

  if (provider?.configured) {
    const ttl = Math.max(0, Number(ttlHours) || 0) * 3600e3;
    const hit = cache ? await cache.get(pin).catch(() => null) : null;
    if (hit && now - new Date(hit.checked_at).getTime() < ttl) {
      return { available: Boolean(hit.available), source: 'shadowfax_cache', unknown: false, note: `${provider.name} answer from ${hit.checked_at}.` };
    }
    let fresh = null;
    try { fresh = await provider.check(pin); } catch { fresh = null; }
    if (fresh && typeof fresh.available === 'boolean') {
      if (cache) await cache.set(pin, fresh.available, provider.name).catch(() => {});
      return { available: fresh.available, source: 'shadowfax', unknown: false, note: fresh.available ? `${provider.name} can deliver to this PIN.` : `${provider.name} cannot deliver to this PIN.` };
    }
    // The courier did not answer: the last remembered answer (even an old one), then the admin list.
    if (hit) return { available: Boolean(hit.available), source: 'shadowfax_stale_cache', unknown: false, note: `${provider.name} did not answer; using the answer from ${hit.checked_at}.` };
    if (admin === true) return { available: true, source: 'admin_list', unknown: false, note: `${provider.name} did not answer; the admin list allows cash on delivery here.` };
    return { available: true, source: 'none', unknown: true, note: `${provider.name} did not answer and nothing is remembered for this PIN.` };
  }
  if (admin === true) return { available: true, source: 'admin_list', unknown: false, note: 'The admin PIN list allows cash on delivery here.' };
  return { available: true, source: 'none', unknown: false, note: 'No courier check is set up and the admin lists do not restrict this PIN.' };
}
