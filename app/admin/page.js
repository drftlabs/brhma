import { redirect } from 'next/navigation';

// Middleware sends each person to their first allowed tab.
export default function Admin() { redirect('/admin/login'); }
