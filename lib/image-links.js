// Helpers for bulk photo uploads. Pure code.
import { toCsv } from './csv';

/**
 * Files named like orbit-1.jpg, orbit-2.jpg (web name, then a number) are grouped by product.
 * Number 1 (the lowest) becomes the main photo; the others become the gallery, in number order.
 */
export function groupByProduct(done) {
  const groups = new Map(); const unmatched = [];
  for (const f of done) {
    const m = String(f.file).replace(/\.[^.]+$/, '').toLowerCase().trim().match(/^(.+?)[\s_-]+(\d{1,3})$/);
    const slug = m && m[1].replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!slug) { unmatched.push(f.file); continue; }
    groups.set(slug, [...(groups.get(slug) || []), { n: Number(m[2]), url: f.url }]);
  }
  const rows = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([slug, list]) => {
    const [main, ...rest] = list.sort((a, b) => a.n - b.n);
    return { slug, images: main.url, extra_images: rest.map((x) => x.url).join(' | '), count: list.length };
  });
  return { rows, unmatched };
}
export const productImagesCsv = (rows) => toCsv([['slug', 'slug'], ['images', 'images'], ['extra_images', 'extra_images']], rows);
export const linksCsv = (done) => toCsv([['file', 'file'], ['url', 'link']], done);
