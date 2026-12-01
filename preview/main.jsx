// Entry point of the single-file preview. Uses the same page components as the real store.
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useState } from 'react';
import seed from '../lib/seed-products.json';
import { toPageProduct, pickHomeShots } from '../lib/page-product';
import { pageContent } from '../lib/page-content';
import { DEFAULT_SETTINGS } from '../lib/settings-defaults';
import { DEFAULT_POLICIES, fillPolicy } from '../lib/policies';
import { publicOrder } from '../lib/public-order';
import StoreProvider, { useStore } from '../components/store/StoreProvider';
import { HomeView, ProductView, AboutView } from '../components/store/PageClients';
import PageShell from '../components/store/PageShell';
import CheckoutForm from '../components/store/CheckoutForm';
import TrackForm from '../components/store/TrackForm';
import ContactForm from '../components/store/ContactForm';
import PolicyText from '../components/store/PolicyText';
import OrderView from '../components/store/OrderView';
import { ContactCard } from '../components/store/FooterLinks';
import { orders } from './demo-client';
import { RouteContext } from './next-navigation';

const photo = (src) => window.__PHOTOS[src] || src;
const products = seed.map((row, i) => toPageProduct({ ...row, images: row.images.map(photo), extra_images: row.extra_images.map(photo), sizes: Object.fromEntries(Object.keys(row.sizes).map((s) => [s, 10])) }, i));
const home = { products, blockOrder: ['scale', 'tatva', 'five', 'gallery', 'rail', 'fit', 'closing'], shots: pickHomeShots(products) };
const homeText = pageContent('home', {});
homeText.hero_desktop = photo(homeText.hero_desktop); homeText.hero_phone = photo(homeText.hero_phone);
const storyText = pageContent('story', {});
const policies = DEFAULT_POLICIES.map((p) => ({ slug: p.slug, title: p.title, body: fillPolicy(p.body, DEFAULT_SETTINGS.store) }));
const menu = products.map((p) => ({ slug: p.k, name: p.n, element: p.el }));

function Success() {
  const { clear, ready } = useStore();
  const order = orders[orders.length - 1];
  useEffect(() => { if (ready && order) clear(); }, [ready, order, clear]);
  if (!order) return <PageShell title="No preview order yet"><p><a className="s-btn" href="/">Back to the shop</a></p></PageShell>;
  return (
    <PageShell title="Thank you. Your order is in.">
      <p className="p-note">Preview only. {order.payment_method === 'online' ? 'In the live store the Razorpay payment window opens before this screen. No money was taken.' : 'No order, email or WhatsApp message was sent.'}</p>
      <OrderView order={publicOrder(order)} />
      <p><a className="s-btn s-full" href="/track">Track order</a></p>
      <p style={{ textAlign: 'center' }}><a href="/">Back to the shop</a></p>
    </PageShell>
  );
}

function Screen({ path }) {
  const part = path.split('/').filter(Boolean);
  if (!part.length) return <HomeView data={home} content={homeText} />;
  if (part[0] === 'products') return <ProductView key={part[1]} products={products} slug={part[1]} />;
  if (part[0] === 'about') return <AboutView products={products} content={storyText} />;
  if (path === '/checkout/success') return <Success />;
  if (part[0] === 'checkout') return <PageShell title="Checkout" className="s-checkpage"><CheckoutForm /></PageShell>;
  if (part[0] === 'track') return <PageShell title="Track your order"><TrackForm /></PageShell>;
  if (part[0] === 'contact') return <PageShell title="Talk to us."><ContactCard /><ContactForm /></PageShell>;
  const policy = part[0] === 'policies' && policies.find((p) => p.slug === part[1]);
  if (policy) return <PageShell title={policy.title} wide><PolicyText body={policy.body} /></PageShell>;
  return <PageShell title="Not in this preview"><p>This screen needs the live store.</p><p><a className="s-btn" href="/">Back to the shop</a></p></PageShell>;
}

function App() {
  const [view, setView] = useState({ path: '/', n: 0 });
  const go = useCallback((path, push = true) => {
    if (push) { try { history.pushState({ path }, ''); } catch { /* some file viewers block history */ } }
    setView((v) => ({ path, n: v.n + 1 })); window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    // Internal links change the screen without leaving the file.
    const click = (e) => {
      const a = e.target.closest?.('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href.startsWith('/') || (e.defaultPrevented)) return;
      e.preventDefault(); go(href.split(/[?#]/)[0] || '/');
    };
    const back = (e) => go(e.state?.path || '/', false);
    const jump = (e) => go(e.detail);
    // Also on the root: the menu stops clicks from travelling further up.
    const rootNode = document.getElementById('root'); rootNode.addEventListener('click', click);
    window.addEventListener('click', click); window.addEventListener('popstate', back); window.addEventListener('preview-go', jump);
    return () => { rootNode.removeEventListener('click', click); window.removeEventListener('click', click); window.removeEventListener('popstate', back); window.removeEventListener('preview-go', jump); };
  }, [go]);
  return (
    <RouteContext.Provider value={view.path}>
      <StoreProvider settings={DEFAULT_SETTINGS} menu={menu} policies={policies}>
        <Screen key={view.n} path={view.path} />
      </StoreProvider>
    </RouteContext.Provider>
  );
}
createRoot(document.getElementById('root')).render(<App />);
