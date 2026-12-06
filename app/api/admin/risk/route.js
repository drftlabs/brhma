import { NextResponse } from 'next/server';
import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { fetchAll } from '@/lib/fetch-all';
import { toCsv } from '@/lib/csv';
import { fromLocal, DAY } from '@/lib/ranges';
import { chunks } from '@/lib/visitors';
import { visitorsForSessions } from '@/lib/visitors-load';
import { tokenStateOf, outcomeOf, riskReport, TOKEN_STATES, OUTCOMES } from '@/lib/risk-report';
import { CheckoutError } from '@/lib/pricing';

export const dynamic = 'force-dynamic';
const SIZE = 50;
const ORDER_COLS = 'id,order_number,name,status,payment_method,amount_paid,token_required,token_amount,token_refund_due,total,rto_reason,risk_verdict';

export const GET = route(async (req) => {
  await requireAdmin(req, 'risk');
  const p = new URL(req.url).searchParams;
  const day = (k) => { const v = p.get(k); if (!v) return null; const ms = fromLocal(v); if (ms === null) throw new CheckoutError('Enter a valid date.', 422); return ms; };
  const from = day('from'); const to = day('to');
  if (from !== null && to !== null && to < from) throw new CheckoutError('The end date is before the start date.', 422);
  const { rows } = await fetchAll(() => {
    let q = db().from('checkout_risk').select('*').or('token_shown.eq.true,and(verdict.eq.risky,mode.eq.shadow)').order('created_at', { ascending: false });
    if (from !== null) q = q.gte('created_at', new Date(from).toISOString());
    if (to !== null) q = q.lt('created_at', new Date(to + DAY).toISOString());
    return q;
  }, 20000);

  const ids = [...new Set(rows.map((r) => r.order_id).filter(Boolean))];
  const orders = new Map();
  for (const g of chunks(ids, 100)) for (const o of must(await db().from('orders').select(ORDER_COLS).in('id', g))) orders.set(o.id, o);
  const names = new Map();
  for (const g of chunks(rows.map((r) => r.session_id), 100)) for (const c of must(await db().from('checkouts').select('session_id,name').in('session_id', g))) names.set(c.session_id, c.name);
  const visitors = await visitorsForSessions(rows.map((r) => r.session_id)).catch(() => new Map());

  const now = Date.now();
  let list = rows.map((r) => {
    const o = r.order_id ? orders.get(r.order_id) : null;
    const v = visitors.get(r.session_id) || null;
    const state = tokenStateOf(r, o, now);
    const outcome = outcomeOf(o);
    return {
      id: r.session_id, at: r.created_at, name: r.name || o?.name || names.get(r.session_id) || '', visitor: v ? { label: v.label, clarity: v.clarity } : null,
      phone: r.phone || '', email: r.email || '', order_id: o?.id || null, order_number: o?.order_number || r.order_number || '',
      reasons: r.reasons || [], codOff: r.cod_available === false ? (r.cod_source || '') : '', state, stateText: TOKEN_STATES[state] || '', total: o?.total ?? r.total ?? null,
      outcome, outcomeText: OUTCOMES[outcome] || '', refundDue: Boolean(o?.token_refund_due), tokenAmount: r.token_amount || 0,
    };
  });
  const state = p.get('state'); const reason = p.get('reason'); const outcome = p.get('outcome');
  const term = String(p.get('q') || '').toLowerCase().trim();
  if (state) list = list.filter((r) => r.state === state);
  if (reason) list = list.filter((r) => r.reasons.some((x) => x.code === reason));
  if (outcome) list = list.filter((r) => r.outcome === outcome);
  if (term) list = list.filter((r) => `${r.name} ${r.phone} ${r.order_number} ${r.visitor?.label || ''}`.toLowerCase().includes(term));

  if (p.get('format') === 'csv') {
    const csv = toCsv([['at', 'Time'], ['who', 'Customer'], ['phone', 'Phone'], ['order_number', 'Order'], ['why', 'Reasons'], ['stateText', 'Token'], ['total', 'Order total'], ['outcomeText', 'Outcome'], ['refund', 'Token refund due']],
      list.map((r) => ({ ...r, at: new Date(r.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), who: r.name || r.visitor?.label || '', why: r.reasons.map((x) => x.text).join(' | '), refund: r.refundDue ? 'Yes' : '' })));
    return new NextResponse('﻿' + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="risky-checkouts.csv"', 'Cache-Control': 'no-store' } });
  }
  const page = Math.max(0, Number(p.get('page')) || 0);
  const { rows: scored } = await fetchAll(() => db().from('orders').select('risk_verdict,payment_method,status,token_required,token_amount,amount_paid').not('risk_verdict', 'is', null), 50000);
  return json({ rows: list.slice(page * SIZE, page * SIZE + SIZE), total: list.length, size: SIZE, report: riskReport(scored), states: TOKEN_STATES, outcomes: OUTCOMES });
});
