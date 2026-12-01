import { notFound } from 'next/navigation';
import { ProductView } from '@/components/store/PageClients';
import { getProducts } from '@/lib/catalogue';

// Each product page is cached the first time someone opens it. Nothing is read at build time.
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = (await getProducts()).find((x) => x.k === slug);
  return p ? { title: `${p.n} cargo joggers`, description: p.line, openGraph: { images: [p.img] } } : {};
}
export default async function Product({ params }) {
  const { slug } = await params;
  const products = await getProducts();
  if (!products.some((p) => p.k === slug)) notFound();
  return <ProductView products={products} slug={slug} />;
}
