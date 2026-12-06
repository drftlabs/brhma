import { unstable_cache } from 'next/cache';
import { db, hasSupabase } from './supabase-admin';
import { cacheFor } from './page-cache';
import { DEFAULT_SETTINGS } from './settings-defaults';
import { OLD_RISK_KEYS } from './risk-defaults.js';

export async function getSettings() {
  const out = { store: { ...DEFAULT_SETTINGS.store }, commerce: { ...DEFAULT_SETTINGS.commerce } };
  if (!hasSupabase()) return out;
  const { data, error } = await db().from('site_settings').select('key,value').in('key', ['store', 'commerce']);
  if (error) throw new Error(error.message);
  for (const row of data) Object.assign(out[row.key], row.value);
  for (const k of OLD_RISK_KEYS) delete out.commerce[k]; // values saved by the earlier points version are ignored
  // A database seeded before the company name was added still holds the placeholder.
  if (!out.store.legal_name || out.store.legal_name === '[LEGAL COMPANY NAME]') out.store.legal_name = DEFAULT_SETTINGS.store.legal_name;
  return out;
}

/** For pages only: may be about a minute behind. Prices and charges at checkout use getSettings(). */
// The PIN lists are not sent to browsers. The address form asks the server about one PIN at a time.
const readPublic = async () => {
  const s = await getSettings();
  const { blocked_pins: _a, cod_off_pins: _b, cod_on_pins: _c, wa_order_placed: _d, wa_shipped: _e, wa_delivered: _f, wa_recovery: _g, recovery_delay_min: _h, recovery_discount_percent: _i, recovery_valid_hours: _j, ...commerce } = s.commerce;
  for (const k of Object.keys(commerce)) if (k.startsWith('risk_')) delete commerce[k]; // the risk rules never reach a browser
  const { clarity_recordings_url: _r, ...store } = s.store; // only the Project ID is public
  return { store, commerce };
};
export const getPublicSettings = unstable_cache(readPublic, ['public-settings'], cacheFor('settings'));
