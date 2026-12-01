import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { TABS, effectivePermissions } from './lib/permissions';
import { publicKey, secretKey } from './lib/supabase-keys';

export async function middleware(req) {
  const path = req.nextUrl.pathname;
  let res = NextResponse.next({ request: req });
  const go = (to) => { const r = NextResponse.redirect(new URL(to, req.url)); res.cookies.getAll().forEach((c) => r.cookies.set(c)); return r; };
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return path === '/admin/login' ? res : go('/admin/login');
  const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, publicKey(), {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => { list.forEach((c) => req.cookies.set(c.name, c.value)); res = NextResponse.next({ request: req }); list.forEach((c) => res.cookies.set(c.name, c.value, c.options)); },
    },
  });
  const { data: { user } } = await auth.auth.getUser();
  if (path === '/admin/login') return res;
  if (!user) return go('/admin/login');
  const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, secretKey(), { auth: { persistSession: false } });
  const { data: admin } = await svc.from('admins').select('active,is_owner,permissions,role:admin_roles(permissions)').eq('user_id', user.id).maybeSingle();
  if (!admin || !admin.active) return go('/admin/login?denied=1');
  const perms = effectivePermissions(admin, admin.role);
  const first = TABS.find(([k]) => perms.includes(k));
  const home = first ? `/admin/${first[0]}` : '/admin/no-access';
  if (path === '/admin') return go(home);
  const tab = path.split('/')[2];
  if (tab !== 'no-access' && !perms.includes(tab)) return go(home);
  return res;
}
export const config = { matcher: ['/admin', '/admin/:path*'] };
