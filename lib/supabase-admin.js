import { createClient } from '@supabase/supabase-js';

export const hasSupabase = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Service role client. Server code only: never import this from a client component. */
export function db() {
  if (typeof window !== 'undefined') throw new Error('The service role client must not run in the browser.');
  if (!hasSupabase()) throw new Error('Supabase environment variables are missing.');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, opts) => fetch(url, { ...opts, cache: 'no-store' }) },
  });
}
export function must({ data, error }) { if (error) throw new Error(error.message); return data; }
