import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { TABLES, cleanRow } from '@/lib/admin-tables';

export const dynamic = 'force-dynamic';

function config(name) {
  if (!Object.prototype.hasOwnProperty.call(TABLES, name)) throw new CheckoutError('Unknown section.', 404);
  return TABLES[name];
}
const friendly = (error) => {
  if (!error) return;
  if (error.code === '23505') throw new CheckoutError('That name, slug or code is already used.', 409);
  throw new Error(error.message);
};
const idOf = (v) => { const s = String(v || ''); if (!/^[0-9a-f-]{36}$/i.test(s)) throw new CheckoutError('Missing record.'); return s; };

export const GET = route(async (req, { params }) => {
  const { table } = await params;
  const c = config(table);
  await requireAdmin(req, c.perm, ...(c.readers || []));
  const rows = must(await db().from(table).select('*').order(c.order[0], { ascending: c.order[1] }).limit(1000));
  return json({ rows });
});
export const POST = route(async (req, { params }) => {
  const { table } = await params;
  const c = config(table);
  await requireAdmin(req, c.perm);
  if (c.noCreate) throw new CheckoutError('Items cannot be added here.', 405);
  const { data, error } = await db().from(table).insert(cleanRow(c, await readJson(req), { create: true })).select('*').single();
  friendly(error);
  return json({ row: data });
});
export const PATCH = route(async (req, { params }) => {
  const { table } = await params;
  const c = config(table);
  await requireAdmin(req, c.perm);
  const body = await readJson(req);
  const row = cleanRow(c, body, { create: false });
  if (!Object.keys(row).length) throw new CheckoutError('Nothing to save.');
  const { data, error } = await db().from(table).update(row).eq('id', idOf(body.id)).select('*').single();
  friendly(error);
  return json({ row: data });
});
export const DELETE = route(async (req, { params }) => {
  const { table } = await params;
  const c = config(table);
  await requireAdmin(req, c.perm);
  if (c.noDelete) throw new CheckoutError('Items cannot be deleted here.', 405);
  const { error } = await db().from(table).delete().eq('id', idOf(new URL(req.url).searchParams.get('id')));
  friendly(error);
  return json({ ok: true });
});
