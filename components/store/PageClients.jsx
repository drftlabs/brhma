'use client';
// Connects the designed pages to the live bag, wishlist and settings.
import { useStore } from './StoreProvider';
import HomePage from '@/components/pages/HomePage';
import ProductPage from '@/components/pages/ProductPage';
import AboutPage from '@/components/pages/AboutPage';
import { useEffect } from 'react';
import { pixel } from './pixel';
import { lineData } from '@/lib/meta-pixel';

export function HomeView({ data, content }) {
  const { count, actions } = useStore();
  return <HomePage D={data.products} blockOrder={data.blockOrder} shots={data.shots} t={content} cartCount={count} actions={actions} />;
}
export function ProductView({ products, slug }) {
  const { count, actions, wished } = useStore();
  useEffect(() => {
    const p = products.find((x) => x.k === slug);
    if (p) pixel('ViewContent', { ...lineData([{ id: p.k, price: p.price, qty: 1 }]), content_name: p.n });
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  return <ProductPage key={slug} D={products} start={slug} cartCount={count} actions={actions} wished={wished} />;
}
export function AboutView({ products, content }) {
  const { count, actions } = useStore();
  return <AboutPage D={products} t={content} cartCount={count} actions={actions} />;
}
