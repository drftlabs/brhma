import { db } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { hmacHex, safeEqual } from '@/lib/tokens';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === token) return new Response(q.get('hub.challenge') || '', { status: 200 });
  return new Response('Forbidden', { status: 403 });
}
export const POST = route(async (req) => {
  const raw = await req.text();
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (appSecret && !safeEqual(req.headers.get('x-hub-signature-256') || '', 'sha256=' + hmacHex(appSecret, raw))) return json({ error: 'Bad signature' }, 401);
  let body; try { body = JSON.parse(raw); } catch { return json({ ok: false }, 400); }
  const rows = [];
  for (const e of body.entry || []) for (const ch of e.changes || []) for (const s of ch.value?.statuses || []) {
    rows.push({ message_id: s.id, phone: String(s.recipient_id || '').replace(/^91/, ''), status: s.status, error_code: s.errors?.[0]?.code?.toString() || null, error_text: s.errors?.[0]?.title || null });
  }
  if (rows.length) await db().from('whatsapp_events').insert(rows.slice(0, 100));
  // A reply of STOP (or the "Stop messages" button) means no more cart reminders to that number.
  const stops = [];
  for (const e of body.entry || []) for (const ch of e.changes || []) for (const m of ch.value?.messages || []) {
    const said = String(m.button?.text || m.interactive?.button_reply?.title || m.text?.body || '').trim();
    if (/^(stop|unsubscribe|stop messages|stop promotions)\b/i.test(said)) stops.push({ phone: String(m.from || '').replace(/^91/, '') });
  }
  if (stops.length) await db().from('wa_optouts').upsert(stops.filter((r) => /^[6-9]\d{9}$/.test(r.phone)).slice(0, 50), { onConflict: 'phone', ignoreDuplicates: true });
  return json({ ok: true });
});
