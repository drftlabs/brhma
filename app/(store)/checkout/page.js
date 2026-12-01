import PageShell from '@/components/store/PageShell';
import CheckoutForm from '@/components/store/CheckoutForm';

// Personal page: never cached.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Checkout', robots: { index: false } };
export default function Checkout() {
  return <PageShell title="Checkout" className="s-checkpage"><CheckoutForm /></PageShell>;
}
