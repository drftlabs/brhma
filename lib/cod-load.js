// Server only: the Shadowfax provider and the database cache for cash on delivery by PIN.
import { db, hasSupabase } from './supabase-admin';
import { checkServiceability, sfxOn } from './shadowfax';
import { codAvailability } from './cod-availability';
import { deliveryLists } from './address-api';

export const shadowfaxProvider = {
  name: 'Shadowfax',
  get configured() { return sfxOn(); },
  async check(pin) {
    const r = await checkServiceability([pin]);
    const one = r.results[pin];
    return one && typeof one.serviceable === 'boolean' ? { available: one.serviceable } : null;
  },
};

const memory = new Map();
/** One row per PIN in pin_cod_cache (memory only when there is no database). */
export const dbCache = {
  async get(pin) {
    if (!hasSupabase()) return memory.get(pin) || null;
    const { data, error } = await db().from('pin_cod_cache').select('available,source,checked_at').eq('pin', pin).maybeSingle();
    return error ? null : data || null;
  },
  async set(pin, available, source) {
    const row = { pin, available, source, checked_at: new Date().toISOString() };
    if (!hasSupabase()) { memory.set(pin, row); return; }
    await db().from('pin_cod_cache').upsert(row, { onConflict: 'pin' });
  },
};

/** The answer for one PIN, with the admin lists read fresh and the saved settings' cache time. */
export async function codFor(pin, commerce, { provider = shadowfaxProvider, cache = dbCache, lists = null } = {}) {
  return codAvailability(pin, { lists: lists || (await deliveryLists()), provider, cache, ttlHours: commerce?.risk_cod_cache_hours ?? 24 });
}
