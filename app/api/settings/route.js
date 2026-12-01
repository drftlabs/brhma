import { route, json } from '@/lib/http';
import { getSettings } from '@/lib/settings';
export const dynamic = 'force-dynamic';
export const GET = route(async () => json((await getSettings()).commerce));
