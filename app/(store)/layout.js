import StoreProvider from '@/components/store/StoreProvider';
import Analytics from '@/components/store/Analytics';
import { getSettings } from '@/lib/settings';
import { getProducts } from '@/lib/catalogue';
import { getPolicies } from '@/lib/legal';
import '@/components/store/store.css';

export const dynamic = 'force-dynamic'; // stock, prices and settings are always current

export default async function StoreLayout({ children }) {
  const [settings, products, policies] = await Promise.all([getSettings(), getProducts(), getPolicies()]);
  const menu = products.map((p) => ({ slug: p.k, name: p.n, element: p.el }));
  return (
    <StoreProvider settings={settings} menu={menu} policies={policies}>
      <Analytics />
      {children}
    </StoreProvider>
  );
}
