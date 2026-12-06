import { route, json, limit, clientIp } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { checkServiceability, sfxConfig } from '@/lib/shadowfax';

export const dynamic = 'force-dynamic';

/** Staff check: /api/admin/shadowfax?pins=560034,110005 shows what Shadowfax says, and which setup is in use (never the token). */
export const GET = route(async (req) => {
  await requireAdmin(req, 'orders', 'settings');
  await limit('sfx:' + clientIp(req), 60, 600);
  const pins = String(new URL(req.url).searchParams.get('pins') || '').split(/[,\s]+/).filter(Boolean);
  const cfg = sfxConfig();
  const r = await checkServiceability(pins);
  return json({ ...r, using: { base: cfg.base, service: cfg.service, tier: cfg.tier || '(any)', enforce: cfg.enforce, tokenSet: Boolean(cfg.token) } });
});
