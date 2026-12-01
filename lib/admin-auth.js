import { currentUser } from './supabase-server';
import { db } from './supabase-admin';
import { effectivePermissions } from './permissions';
import { CheckoutError } from './pricing';

export async function getAdmin() {
  const user = await currentUser();
  if (!user) return null;
  const { data: admin } = await db().from('admins').select('*, role:admin_roles(name,permissions)').eq('user_id', user.id).maybeSingle();
  if (!admin || !admin.active) return null;
  return { ...admin, perms: effectivePermissions(admin, admin.role) };
}
/** Every admin API calls this. Middleware alone is not trusted. */
export async function requireAdmin(req, ...anyOf) {
  if (req && req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== req.headers.get('host')) throw new CheckoutError('Blocked request.', 403);
  }
  const admin = await getAdmin();
  if (!admin) throw new CheckoutError('Please sign in.', 401);
  if (anyOf.length && !anyOf.some((p) => admin.perms.includes(p))) throw new CheckoutError('You do not have access to this.', 403);
  return admin;
}
