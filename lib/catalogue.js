// Reads the catalogue from Supabase and shapes it for the designed pages.
// Without Supabase keys (first local run or first build) it shows the sample catalogue.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { cacheFor } from './page-cache';
import seed from './seed-products.json';
import { db, hasSupabase, must } from './supabase-admin';
import { toPageProduct, pickHomeShots } from './page-product';

export const HOME_BLOCKS = [
  { key: 'scale', label: 'Big words (scroll zoom)' },
  { key: 'tatva', label: 'Panch Tatva banner' },
  { key: 'pair', label: 'Hoodies, t-shirts and cargos' },
  { key: 'five', label: 'Five elements scroll (hoodies, t-shirts, then cargos)' },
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
export const getProducts = cache(unstable_cache(readProducts, ['products', 'v4-oversized'], cacheFor('catalogue')));

const readHomeLayout = unstable_cache(async () => must(await db().from('blocks').select('key,visible,sort_order').order('sort_order')), ['home-blocks'], cacheFor('catalogue'));

// The words and banner photos of the home page come from lib/content.js.
export const getHomeData = cache(async () => {
  const products = await getProducts();
  let blockOrder = HOME_BLOCKS.map((b) => b.key);
  if (hasSupabase()) {
    const rows = await readHomeLayout();
    if (rows.length) blockOrder = rows.filter((r) => r.visible).map((r) => r.key);
  }
  return { products, blockOrder, shots: pickHomeShots(products) };
});
