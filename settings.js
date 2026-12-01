import { unstable_cache } from 'next/cache';
import { db, hasSupabase } from './supabase-admin';
import { cacheFor } from './page-cache';
import { DEFAULT_SETTINGS } from './settings-defaults';

export async function getSettings() {
  const out = { store: { ...DEFAULT_SETTINGS.store }, commerce: { ...DEFAULT_SETTINGS.commerce } };
  if (!hasSupabase()) return out;
  const { data, error } = await db().from('site_settings').select('key,value').in('key', ['store', 'commerce']);
  if (error) throw new Error(error.message);
  for (const row of data) Object.assign(out[row.key], row.value);
  // A database seeded before the company name was added still holds the placeholder.
  if (!out.store.legal_name || out.store.legal_name === '[LEGAL COMPANY NAME]') out.store.legal_name = DEFAULT_SETTINGS.store.legal_name;
  return out;
}

/** For pages only: may be about a minute behind. Prices and charges at checkout use getSettings(). */
export const getPublicSettings = unstable_cache(getSettings, ['public-settings'], cacheFor('settings'));
