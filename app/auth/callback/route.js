import { NextResponse } from 'next/server';
import { authClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export async function GET(req) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  let ok = false;
  if (code) { const { error } = await (await authClient()).auth.exchangeCodeForSession(code); ok = !error; }
  return NextResponse.redirect(new URL(ok ? '/account' : '/account?error=1', url.origin));
}
