import { HomeView } from '@/components/store/PageClients';
import { getHomeData } from '@/lib/catalogue';
import { getPageContent } from '@/lib/content';
import { galleryShots } from '@/lib/page-product';

export default async function Home() {
  const [data, content] = await Promise.all([getHomeData(), getPageContent('home')]);
  if (!data.products.length) return <main style={{ padding: 40, textAlign: 'center' }}><h1>BRHMA</h1><p>New drop coming soon.</p></main>;
  const shots = content.gallery_photos.length ? galleryShots(content.gallery_photos, data.products) : data.shots;
  return <HomeView data={{ ...data, shots }} content={content} />;
}
