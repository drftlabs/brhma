'use client';
// Connects the designed pages to the live bag, wishlist and settings.
import { useStore } from './StoreProvider';
import HomePage from '@/components/pages/HomePage';
import ProductPage from '@/components/pages/ProductPage';
import AboutPage from '@/components/pages/AboutPage';

export function HomeView({ data }) {
  const { count, actions } = useStore();
  return <HomePage D={data.products} blockOrder={data.blockOrder} shots={data.shots} heroImg={data.heroImg} heroTint={data.heroTint} heroGrid={data.heroGrid} cartCount={count} actions={actions} />;
}
export function ProductView({ products, slug }) {
  const { count, actions, wished } = useStore();
  return <ProductPage key={slug} D={products} start={slug} cartCount={count} actions={actions} wished={wished} />;
}
export function AboutView({ products }) {
  const { count, actions } = useStore();
  return <AboutPage D={products} cartCount={count} actions={actions} />;
}
