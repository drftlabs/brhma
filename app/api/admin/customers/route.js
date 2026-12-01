import { NextResponse } from 'next/server';
import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { fetchAll } from '@/lib/fetch-all';
import { toCsv } from '@/lib/csv';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  await requireAdmin(req, 'customers');
  const { rows } = await fetchAll(() => db().from('customers').select('*').order('last_order_at', { ascending: false, nullsFirst: false }));
  if (new URL(req.url).searchParams.get('format') !== 'csv') return json({ rows });
  const csv = toCsv([['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['city', 'City'], ['state', 'State'], ['orders_count', 'Orders'], ['total_spent', 'Total spent'], ['last_order_at', 'Last order'], ['notes', 'Notes']], rows);
  return new NextResponse('﻿' + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="customers.csv"', 'Cache-Control': 'no-store' } });
});
export const PATCH = route(async (req) => {
  await requireAdmin(req, 'customers');
  const b = await readJson(req, 6000);
  must(await db().from('customers').update({ notes: String(b.notes || '').slice(0, 2000) }).eq('id', String(b.id)).select('id'));
  return json({ ok: true });
});
