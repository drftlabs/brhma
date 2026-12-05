import PageShell from '@/components/store/PageShell';
import RecoverBag from '@/components/store/RecoverBag';

export const metadata = { title: 'Your bag', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function Page({ params }) { return <PageShell title="Your bag"><RecoverBag token={(await params).token} /></PageShell>; }
