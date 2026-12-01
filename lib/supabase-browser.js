'use client';
import { createBrowserClient } from '@supabase/ssr';
import { publicKey } from './supabase-keys';
let client;
export function browserClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  return (client ||= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, publicKey()));
}
