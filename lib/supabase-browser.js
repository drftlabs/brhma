'use client';
import { createBrowserClient } from '@supabase/ssr';
let client;
export function browserClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  return (client ||= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
}
