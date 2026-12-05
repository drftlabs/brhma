import PageShell from '@/components/store/PageShell';
import OrderLink from '@/components/store/OrderLink';

// Private link from the WhatsApp message: never indexed, and never sends the address to other sites.
export const metadata = { title: 'Your order', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';
export default async function Page({ params }) { return <PageShell title="Your order"><OrderLink token={(await params).token} /></PageShell>; }
