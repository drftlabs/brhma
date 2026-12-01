import C from '@/components/admin/Dashboard';
import { getAdmin } from '@/lib/admin-auth';
export default async function Page() {
  const admin = await getAdmin();
  return <C canOrders={Boolean(admin?.perms.includes('orders'))} />;
}
