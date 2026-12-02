import { db, hasSupabase } from '@/lib/supabase-admin';
import { lastActionFor } from '@/lib/clarity';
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
  const path = s(String(b.path || '').split('?')[0], 200);
  const device = /ipad|tablet/i.test(ua) ? 'tablet' : /mobi|android|iphone/i.test(ua) ? 'mobile' : 'desktop';
  const { action, detail } = duration ? { action: null, detail: null } : lastActionFor(b.type, path || '');
  // One small row per visitor, updated by the same beacon (no extra request from the browser).
  const touch = db().rpc('touch_visitor', {
    p_visitor: s(b.visitorId, 64), p_session: s(b.sessionId, 64), p_type: b.type, p_path: path, p_referrer: s(b.referrer, 200), p_utm: s(b.utm, 60), p_device: device,
    p_city: geo('x-vercel-ip-city'), p_duration: duration, p_action: action, p_detail: detail,
    p_clarity_user: /^[a-z0-9]{1,40}$/i.test(String(b.clarityUser || '')) ? String(b.clarityUser) : null,
    p_clarity_session: /^[a-z0-9]{1,40}$/i.test(String(b.claritySession || '')) ? String(b.claritySession) : null,
  }).then(() => null, () => null);
  const insert = db().from('site_events').insert({
    session_id: s(b.sessionId, 64), visitor_id: s(b.visitorId, 64), type: b.type, path, referrer: s(b.referrer, 200), utm_source: s(b.utm, 60),
    device,
    city: geo('x-vercel-ip-city'), region: geo('x-vercel-ip-country-region'), country: geo('x-vercel-ip-country'), duration,
  });
  await Promise.all([insert, b.visitorId ? touch : null]);
  return json({ ok: true });
});
