import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { ALL_PERMISSIONS, loginEmail } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

async function requireOwner(req) {
  const a = await requireAdmin(req);
  if (!a.is_owner) throw new CheckoutError('Only the owner can manage the team.', 403);
  return a;
}
const perms = (list) => (Array.isArray(list) ? list.filter((p) => ALL_PERMISSIONS.includes(p)) : []);
const password = (v) => { const s = String(v || ''); if (s.length < 10 || s.length > 72) throw new CheckoutError('Use a password of at least 10 characters.'); return s; };
const uuid = (v) => (/^[0-9a-f-]{36}$/i.test(String(v)) ? v : null);

export const GET = route(async (req) => {
  await requireOwner(req);
  return json({
    members: must(await db().from('admins').select('*').order('created_at')),
    roles: must(await db().from('admin_roles').select('*').order('name')),
  });
});

export const POST = route(async (req) => {
  await requireOwner(req);
  const b = await readJson(req, 8000);
  if (b.type === 'role') {
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) throw new CheckoutError('Name the role.');
    const row = { name, permissions: perms(b.permissions) };
    const q = uuid(b.id) ? db().from('admin_roles').update(row).eq('id', b.id) : db().from('admin_roles').insert(row);
    const { error } = await q.select('id');
    if (error) throw new CheckoutError(error.code === '23505' ? 'That role name is already used.' : 'Could not save the role.');
    return json({ ok: true });
  }
  const userId = String(b.userId || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,30}$/.test(userId)) throw new CheckoutError('User ID: 3 to 31 letters, numbers, dot, dash or underscore.');
  const taken = must(await db().from('admins').select('user_id').eq('username', userId).maybeSingle());
  if (taken) throw new CheckoutError('That User ID is already used.');
  // Staff need no email. Supabase gets a placeholder address that never receives mail.
  const { data, error } = await db().auth.admin.createUser({ email: loginEmail(userId), password: password(b.password), email_confirm: true });
  if (error) throw new CheckoutError('Could not create the login: ' + error.message);
  const insert = await db().from('admins').insert({ user_id: data.user.id, username: userId, display_name: String(b.displayName || userId).slice(0, 80), role_id: uuid(b.roleId), permissions: perms(b.permissions) }).select('user_id');
  if (insert.error) { await db().auth.admin.deleteUser(data.user.id); throw new Error(insert.error.message); }
  return json({ ok: true });
});

async function staff(id) {
  const m = uuid(id) ? must(await db().from('admins').select('*').eq('user_id', id).maybeSingle()) : null;
  if (!m) throw new CheckoutError('Team member not found.', 404);
  if (m.is_owner) throw new CheckoutError('The owner account cannot be changed here.', 403);
  return m;
}
export const PATCH = route(async (req) => {
  await requireOwner(req);
  const b = await readJson(req, 8000);
  const m = await staff(b.id);
  if (b.password !== undefined) {
    const { error } = await db().auth.admin.updateUserById(m.user_id, { password: password(b.password) });
    if (error) throw new CheckoutError('Could not reset the password: ' + error.message);
    return json({ ok: true });
  }
  const changes = {};
  if (b.active !== undefined) changes.active = Boolean(b.active);
  if (b.roleId !== undefined) changes.role_id = uuid(b.roleId);
  if (b.permissions !== undefined) changes.permissions = perms(b.permissions);
  if (b.displayName !== undefined) changes.display_name = String(b.displayName).slice(0, 80);
  must(await db().from('admins').update(changes).eq('user_id', m.user_id).select('user_id'));
  return json({ ok: true });
});
export const DELETE = route(async (req) => {
  await requireOwner(req);
  const p = new URL(req.url).searchParams;
  if (p.get('role')) { must(await db().from('admin_roles').delete().eq('id', uuid(p.get('role'))).select('id')); return json({ ok: true }); }
  const m = await staff(p.get('id'));
  must(await db().from('admins').delete().eq('user_id', m.user_id).select('user_id'));
  // Staff logins are removed completely. Accounts with a real email may also be shoppers, so they are kept.
  if (!m.username.includes('@')) await db().auth.admin.deleteUser(m.user_id);
  return json({ ok: true });
});
