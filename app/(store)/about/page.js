import { AboutView } from '@/components/store/PageClients';
import { getProducts } from '@/lib/catalogue';
import { getPageContent } from '@/lib/content';

export const metadata = { title: 'Our story' };
export default async function About() {
  const [products, content] = await Promise.all([getProducts(), getPageContent('story')]);
  return <AboutView products={products} content={content} />;
}
