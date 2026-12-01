import { AboutView } from '@/components/store/PageClients';
import { getProducts } from '@/lib/catalogue';

export const metadata = { title: 'Our story' };
export default async function About() { return <AboutView products={await getProducts()} />; }
