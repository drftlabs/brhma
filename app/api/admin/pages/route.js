import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { DEFAULT_POLICIES } from '@/lib/policies';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  await requireAdmin(req, 'pages');
  const rows = must(await db().from('pages').select('*'));
  return json({ pages: DEFAULT_POLICIES.map((d) => { const o = rows.find((r) => r.slug === d.slug); return { slug: d.slug, title: o?.title || d.title, body: o?.body || '', defaultBody: d.body, updated_at: o?.updated_at }; }) });
});
export const PUT = route(async (req) => {
  await requireAdmin(req, 'pages');
  const b = await readJson(req, 60000);
  const d = DEFAULT_POLICIES.find((x) => x.slug === b.slug);
  if (!d) throw new CheckoutError('Unknown page.', 404);
  const body = String(b.body || '').replace(/\r/g, '');
  must(await db().from('pages').upsert({ slug: d.slug, title: String(b.title || d.title).slice(0, 120), body: body.trim() === d.body.trim() ? '' : body, updated_at: new Date().toISOString() }).select('slug'));
  return json({ ok: true });
});
