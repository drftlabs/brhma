import { revalidateTag } from 'next/cache';
import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { PAGE_SECTIONS, pageContent, pageChanges } from '@/lib/page-content';

export const dynamic = 'force-dynamic';
const pageName = (value) => {
  if (!Object.prototype.hasOwnProperty.call(PAGE_SECTIONS, value)) throw new CheckoutError('Unknown page.');
  return value;
};

export const GET = route(async (req) => {
  await requireAdmin(req, 'content');
  const page = pageName(new URL(req.url).searchParams.get('page'));
  const row = must(await db().from('site_settings').select('value').eq('key', 'page_' + page).maybeSingle());
  return json({ values: pageContent(page, row?.value) });
});
export const PUT = route(async (req) => {
  await requireAdmin(req, 'content');
  const body = await readJson(req, 100000);
  const page = pageName(body.page);
  let value;
  try { value = pageChanges(page, body.values); } catch (e) { throw new CheckoutError(e.message); }
  must(await db().from('site_settings').upsert({ key: 'page_' + page, value, updated_at: new Date().toISOString() }).select('key'));
  revalidateTag('content');
  return json({ values: pageContent(page, value) });
});
