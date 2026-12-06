import StoreProvider from '@/components/store/StoreProvider';
import Analytics from '@/components/store/Analytics';
import MetaPixel from '@/components/store/MetaPixel';
import Clarity from '@/components/store/Clarity';
import { getPublicSettings } from '@/lib/settings';
import { getProducts } from '@/lib/catalogue';
import { getPolicies } from '@/lib/legal';
import '@/components/store/store.css';

// Pages are built once and served from the CDN, then rebuilt in the background at most once a minute.
// Do not add cookies(), headers() or force-dynamic here: every page view would run a server function again.
export const revalidate = 60;

export default async function StoreLayout({ children }) {
  const [settings, products, policies] = await Promise.all([getPublicSettings(), getProducts(), getPolicies()]);
  const menu = products.map((p) => ({ slug: p.k, name: p.n, short: p.kind === 'tee' ? p.short + (p.batch === 'oversized' ? ' Oversized' : ' Heavyweight') : p.short, kind: p.kind, element: p.el }));
  return (
    <StoreProvider settings={settings} menu={menu} policies={policies} googleOn={Boolean(process.env.GOOGLE_MAPS_API_KEY)}>
      <Analytics />
      <MetaPixel />
      <Clarity />
      {children}
    </StoreProvider>
  );
}
