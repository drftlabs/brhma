import { notFound } from 'next/navigation';
import PageShell from '@/components/store/PageShell';
import { getHomeData } from '@/lib/catalogue';

// One short page per line: every element, each card is one big link to the product.
const LINES = {
  hoodies: { kind: 'hoodie', title: 'Hoodies', text: 'Five pocket hoodies, one for each element.' },
  't-shirts': { kind: 'tee', title: 'T-shirts', text: 'Ten tees, two for each element: five heavyweight puff-print tees and five oversized tees with a flat print and a colour pocket.' },
  cargos: { kind: 'jogger', title: 'Cargos', text: 'Five cargo joggers, one for each element.' },
};
const ALIAS = { tees: 't-shirts', hoodie: 'hoodies', 'cargo-joggers': 'cargos', joggers: 'cargos' };

export async function generateMetadata({ params }) {
  const { line } = await params;
  const l = LINES[ALIAS[line] || line];
  return { title: l ? l.title : 'Collection' };
}

export default async function Collection({ params }) {
  const { line } = await params;
  const l = LINES[ALIAS[line] || line];
  if (!l) notFound();
  const { products } = await getHomeData();
  // Heavyweight tees first, then the oversized ones, each in element order.
  const list = products.filter((p) => p.kind === l.kind).sort((a, b) => (a.batch === 'oversized') - (b.batch === 'oversized'));
  if (!list.length) notFound();
  return (
    <PageShell title={l.title} wide nav>
      <p className="s-collsub">{l.text}</p>
      <div className="s-coll">
        {list.map((p) => (
          <a key={p.k} href={'/products/' + p.k} className="s-collcard" aria-label={`${p.n}, ${p.priceText}`}>
            <span className="s-collimg" style={{ background: p.tint }}>
              <img src={p.img} alt={p.full} loading="lazy" />
            </span>
            <span className="s-collno">{p.no} · {p.el}</span>
            <span className="s-collname">{p.n}</span>
            <span className="s-collprice">{p.priceText}</span>
          </a>
        ))}
      </div>
    </PageShell>
  );
}
