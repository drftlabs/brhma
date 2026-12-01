import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { getSettings } from '@/lib/settings';
import { cleanSettings } from '@/lib/settings-clean';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => { await requireAdmin(req, 'settings'); return json(await getSettings()); });
export const PUT = route(async (req) => {
  await requireAdmin(req, 'settings');
  const b = await readJson(req, 20000);
  if (!['store', 'commerce'].includes(b.key)) throw new CheckoutError('Unknown settings.');
  const current = (await getSettings())[b.key];
  const value = cleanSettings(b.key, b.value, current);
  must(await db().from('site_settings').upsert({ key: b.key, value, updated_at: new Date().toISOString() }).select('key'));
  return json({ value });
});
