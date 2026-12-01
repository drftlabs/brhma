import '@/components/store/store.css';
import '@/components/admin/admin.css';

export const metadata = { title: 'Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default function AdminRoot({ children }) { return children; }
