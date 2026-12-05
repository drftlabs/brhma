import { route, json } from '@/lib/http';
import { safeEqual } from '@/lib/tokens';
import { runRecovery } from '@/lib/recovery-run';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Vercel calls this on the schedule in vercel.json and sends "Authorization: Bearer <CRON_SECRET>". Nobody else can run it.
export const GET = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(req.headers.get('authorization') || '', 'Bearer ' + secret)) return json({ error: 'Not allowed' }, 401);
  return json(await runRecovery());
});
