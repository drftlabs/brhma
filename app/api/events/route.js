import { db, hasSupabase } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, allow } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  if (!hasSupabase()) return json({ ok: false });
  const b = await readJson(req, 3000);
  const ua = req.headers.get('user-agent') || '';
  if (!['view', 'cart', 'checkout'].includes(b.type) || /bot|crawl|spider|preview|headless/i.test(ua)) return json({ ok: false });
  if (!(await allow('ev:' + clientIp(req), 240, 600))) return json({ ok: false });
  const s = (v, n) => (v ? String(v).slice(0, n) : null);
  const geo = (h) => { const v = req.headers.get(h); try { return v ? decodeURIComponent(v) : null; } catch { return v; } };
  const duration = Number.isFinite(b.duration) ? Math.max(0, Math.min(3600, Math.round(b.duration))) : null;
  await db().from('site_events').insert({
    session_id: s(b.sessionId, 64), visitor_id: s(b.visitorId, 64), type: b.type, path: s(String(b.path || '').split('?')[0], 200), referrer: s(b.referrer, 200), utm_source: s(b.utm, 60),
    device: /ipad|tablet/i.test(ua) ? 'tablet' : /mobi|android|iphone/i.test(ua) ? 'mobile' : 'desktop',
    city: geo('x-vercel-ip-city'), region: geo('x-vercel-ip-country-region'), country: geo('x-vercel-ip-country'), duration,
  });
  return json({ ok: true });
});
