// Reads the catalogue from Supabase and shapes it for the designed pages.
// Without Supabase keys (first local run or first build) it shows the sample catalogue.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { cacheFor } from './page-cache';
import seed from './seed-products.json';
import { db, hasSupabase, must } from './supabase-admin';
import { toPageProduct, pickHomeShots, PLAIN_GRID, FALLBACK_IMAGE } from './page-product';

export const HOME_BLOCKS = [
  { key: 'scale', label: 'Big words (scroll zoom)' },
  { key: 'tatva', label: 'Panch Tatva banner' },
  { key: 'five', label: 'Five elements scroll' },
  { key: 'gallery', label: 'Photo gallery' },
  { key: 'rail', label: 'Product row' },
  { key: 'fit', label: 'Fit and fabric notes' },
  { key: 'closing', label: 'Closing line' },
];

const sample = () => seed.map((row) => ({ ...row, active: true, sizes: Object.fromEntries(Object.keys(row.sizes).map((s) => [s, 10])) }));

const readProducts = async () => {
  if (!hasSupabase()) return sample().map(toPageProduct);
  const rows = must(await db().from('products').select('*').eq('active', true).order('sort_order').order('created_at'));
  return rows.map(toPageProduct);
};
export const getProducts = cache(unstable_cache(readProducts, ['products'], cacheFor('catalogue')));

const readHomeLayout = unstable_cache(async () => {
  const [s, b] = await Promise.all([
    db().from('slides').select('*').eq('active', true).order('sort_order'),
    db().from('blocks').select('key,visible,sort_order').order('sort_order'),
  ]);
  return { slides: must(s), rows: must(b) };
}, ['home-layout'], cacheFor('catalogue'));

export const getHomeData = cache(async () => {
  const products = await getProducts();
  let slides = [];
  let blockOrder = HOME_BLOCKS.map((b) => b.key);
  if (hasSupabase()) {
    const layout = await readHomeLayout();
    slides = layout.slides;
    const rows = layout.rows;
    if (rows.length) blockOrder = rows.filter((r) => r.visible).map((r) => r.key);
  }
  const heroImg = slides[0]?.image_desktop || slides[0]?.image_mobile || products[0]?.img || FALLBACK_IMAGE;
  const owner = products.find((p) => p.img === heroImg);
  return { products, blockOrder, shots: pickHomeShots(products), heroImg, heroTint: owner?.tint || '#E9E7E3', heroGrid: owner?.grid || PLAIN_GRID };
});
