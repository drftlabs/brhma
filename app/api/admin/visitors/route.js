import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { fromLocal, DAY } from '@/lib/ranges';
import { ACTION_KEYS } from '@/lib/clarity';
import { PAGE_SIZE, VISITOR_CSV } from '@/lib/visitors';
import { attach } from '@/lib/visitors-load';
import { toCsv } from '@/lib/csv';
import { csvResponse } from '@/lib/csv-response';
import { when } from '@/lib/format';

export const dynamic = 'force-dynamic';
const clean = (v, n = 60) => String(v || '').replace(/[^\p{L}\p{N}@._+ -]/gu, '').trim().slice(0, n);

/** Search by visitor number, order number or name. Names live on orders and abandoned checkouts, not on the visitor row. */
async function searchSessions(term) {
  const like = `%${term}%`;
  const [a, b] = await Promise.all([
    db().from('orders').select('session_id').or(`order_number.ilike."${like}",name.ilike."${like}"`).not('session_id', 'is', null).limit(100).then(must),
    db().from('checkouts').select('session_id').ilike('name', like).limit(100).then(must),
  ]);
  return [...new Set([...a, ...b].map((r) => r.session_id))];
}

async function filtered(p, range) {
  let q = db().from('visitors').select('*', { count: 'exact' });
  const day = (key) => { const v = p.get(key); if (!v) return null; const ms = fromLocal(v); if (ms === null) throw new CheckoutError('Enter a valid date.', 422); return ms; };
  const from = day('from') ?? Date.now() - 7 * DAY; const to = day('to');
  if (to !== null && to < from) throw new CheckoutError('The end date is before the start date.', 422);
  q = q.gte('last_seen', new Date(from).toISOString());
  q = to !== null ? q.lt('last_seen', new Date(to + DAY).toISOString()) : q;
  const ordered = p.get('ordered');
  if (ordered === 'yes') q = q.not('ordered_at', 'is', null); else if (ordered === 'no') q = q.is('ordered_at', null);
  const action = p.get('action');
  if (action) { if (!ACTION_KEYS.includes(action)) throw new CheckoutError('Unknown action.', 422); q = q.eq('last_action', action); }
  const device = p.get('device');
  if (device) { if (!['mobile', 'desktop', 'tablet'].includes(device)) throw new CheckoutError('Unknown device.', 422); q = q.eq('device', device); }
  const source = clean(p.get('source'));
  if (source) q = source.toLowerCase() === 'direct' ? q.is('utm_source', null).is('referrer', null) : q.or(`utm_source.ilike."${source}",referrer.ilike."%${source}%"`);
  const term = clean(p.get('q'));
  if (term) {
    const digits = term.replace(/^visitor\s*/i, '');
    if (/^\d{1,9}$/.test(digits)) q = q.eq('number', Number(digits));
    else { const ids = await searchSessions(term); q = q.overlaps('session_ids', ids.length ? ids : ['none']); }
  }
  return q.order('last_seen', { ascending: false });
}

export const GET = route(async (req) => {
  await requireAdmin(req, 'visitors');
  const p = new URL(req.url).searchParams;
  if (p.get('format') === 'csv') {
    const rows = []; let capped = false;
    for (let at = 0; at < 5000; at += 1000) {
      const { data, error } = await (await filtered(p)).range(at, at + 999);
      if (error) throw new Error(error.message);
      rows.push(...data);
      if (data.length < 1000) break;
      if (at + 1000 >= 5000) capped = true;
    }
    const views = [];
    for (let i = 0; i < rows.length; i += 200) views.push(...(await attach(rows.slice(i, i + 200))));
    const out = views.map((v, i) => ({
      label: v.label, name: v.name, first: when(v.firstSeen), last: when(v.lastSeen), landing: v.landing, time: v.seconds, pages: v.pages, action: v.lastActionText, source: v.source, device: v.device,
      orders: v.orders.map((o) => o.number).join(' '), visitor_id: v.id, clarity_user: rows[i].clarity_user || '',
    }));
    return csvResponse(`visitors-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(VISITOR_CSV, out) + (capped ? '\r\n"Only the first 5000 are shown. Narrow the dates."' : ''));
  }
  const page = Math.max(0, Number(p.get('page')) || 0);
  const { data, error, count } = await (await filtered(p)).range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  return json({ rows: await attach(data), total: count || 0, page, size: PAGE_SIZE });
});
