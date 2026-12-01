import { notFound } from 'next/navigation';
import PageShell from '@/components/store/PageShell';
import PolicyText from '@/components/store/PolicyText';
import { getPolicies } from '@/lib/legal';
import { DEFAULT_POLICIES } from '@/lib/policies';

// The policy pages are a fixed list: any other address is a plain 404 and no new page is generated for it.
export const dynamicParams = false;
export function generateStaticParams() { return DEFAULT_POLICIES.map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = (await getPolicies()).find((x) => x.slug === slug);
  return p ? { title: p.title } : {};
}
export default async function Policy({ params }) {
  const { slug } = await params;
  const p = (await getPolicies()).find((x) => x.slug === slug);
  if (!p) notFound();
  return <PageShell title={p.title} wide><PolicyText body={p.body} /></PageShell>;
}
