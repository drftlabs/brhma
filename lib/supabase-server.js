import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { publicKey } from './supabase-keys';

/** Auth client bound to the visitor's cookies (anon key, subject to RLS). */
export async function authClient() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, publicKey(), {
    cookies: { getAll: () => jar.getAll(), setAll: (list) => { try { list.forEach((c) => jar.set(c.name, c.value, c.options)); } catch { /* read-only in server components */ } } },
  });
}
export async function currentUser() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const { data } = await (await authClient()).auth.getUser();
  return data?.user || null;
}
