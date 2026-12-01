import { db, hasSupabase } from './supabase-admin';
import { DEFAULT_SETTINGS } from './settings-defaults';

export async function getSettings() {
  const out = { store: { ...DEFAULT_SETTINGS.store }, commerce: { ...DEFAULT_SETTINGS.commerce } };
  if (!hasSupabase()) return out;
  const { data, error } = await db().from('site_settings').select('key,value').in('key', ['store', 'commerce']);
  if (error) throw new Error(error.message);
  for (const row of data) Object.assign(out[row.key], row.value);
  return out;
}
