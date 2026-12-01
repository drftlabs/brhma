import { HomeView } from '@/components/store/PageClients';
import { getHomeData } from '@/lib/catalogue';

export default async function Home() {
  const data = await getHomeData();
  if (!data.products.length) return <main style={{ padding: 40, textAlign: 'center' }}><h1>BRHMA</h1><p>New drop coming soon.</p></main>;
  return <HomeView data={data} />;
}
