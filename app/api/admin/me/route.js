import { route, json } from '@/lib/http';
import { getAdmin } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
export const GET = route(async () => {
  const a = await getAdmin();
  return json({ admin: a ? { name: a.display_name || a.username, isOwner: a.is_owner, perms: a.perms } : null });
});
