import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import { getAdmin } from '@/lib/admin-auth';
import { hasSupabase } from '@/lib/supabase-admin';

export default async function PanelLayout({ children }) {
  const admin = hasSupabase() ? await getAdmin() : null;
  if (!admin) redirect('/admin/login');
  return <AdminShell name={admin.display_name || admin.username} perms={admin.perms}>{children}</AdminShell>;
}
