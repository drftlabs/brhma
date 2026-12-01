import PageShell from '@/components/store/PageShell';
import AccountView from '@/components/store/AccountView';

// Personal page: never cached.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'My account', robots: { index: false } };
export default function Account() { return <PageShell title="My account"><AccountView /></PageShell>; }
