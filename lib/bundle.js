// The element combo: a cargo jogger bought together with its matching hoodie, or with its matching t-shirt, gets 20% off the pair.
// The discount belongs to the two bundled bag lines only. Pure code: the pages, the server and the tests all use it.
export const BUNDLE_PERCENT = 20;

/** 'hoodie', 'tee' or 'jogger'. Rows made before hoodies and tees existed have no line, so the slug decides. */
export const lineOf = (p) => {
  const slug = String(p?.slug || p?.k || '');
  return p?.content?.line || (slug.endsWith('-hoodie') ? 'hoodie' : slug.endsWith('-tee') ? 'tee' : 'jogger');
};

/**
 * The slug of the cargo jogger that a hoodie or tee goes with (Orbit Pocket Hoodie -> orbit).
 * A jogger has two partners (its hoodie and its tee), so for a jogger this is its hoodie, kept for older rows.
 */
export function pairSlugOf(p) {
  const slug = String(p?.slug || p?.k || '');
  return p?.content?.pair || (lineOf(p) === 'jogger' ? slug + '-hoodie' : slug.replace(/-(hoodie|street-tee|tee)$/, ''));
}

/** True for a cargo jogger and the hoodie or tee of the same element, in either order. */
export function isComboPair(a, b) {
  const [j, o] = lineOf(a) === 'jogger' ? [a, b] : [b, a];
  return lineOf(j) === 'jogger' && lineOf(o) !== 'jogger' && pairSlugOf(o) === String(j?.slug || j?.k || '');
}

export const isBundleId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(s);
export const newBundleId = () => 'b' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Rupees off for one pair at the given selling prices. */
export const bundleOff = (...prices) => Math.round((prices.reduce((s, n) => s + n, 0) * BUNDLE_PERCENT) / 100);

/**
 * Total combo discount for order lines. A bundle only counts when it is exactly two lines of one each.
 * (The server also checks that the two are a matching cargo jogger and hoodie, or cargo jogger and tee, before it keeps a bundle id on a line.)
 */
export function bundleDiscount(lines) {
  const groups = new Map();
  for (const l of lines || []) if (l.bundle) groups.set(l.bundle, [...(groups.get(l.bundle) || []), l]);
  let off = 0;
  for (const g of groups.values()) if (g.length === 2 && g.every((l) => l.qty === 1)) off += bundleOff(g[0].price, g[1].price);
  return off;
}
