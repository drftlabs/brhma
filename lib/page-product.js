// Shapes a product row for the designed pages. Pure code, so the HTML preview can use it too.
import { rupees } from './format';
import { lineOf, pairSlugOf } from './bundle';

export const PLAIN_GRID = '1'.repeat(28 * 35);
export const FALLBACK_IMAGE = '/products/orbit.jpg';
const PLAIN_ZOOMS = [
  ['The waist', 0.54, 0.17, 2.7, 'A closer look at the waist.'],
  ['The pockets', 0.33, 0.39, 2.3, 'A closer look at the pockets.'],
  ['The finish', 0.5, 0.8, 2.2, 'A closer look at the finish.'],
];

// Home gallery: the strongest angles, in left/right pairs. Joggers (J), hoodies (H) and tees (T) take turns in the order
// J H T J H T J H T J H T, so each side of the gallery shows all three and no piece leads. Close-ups and movement take turns too.
const BEST_SHOTS = [
  'orbit-seated', 'orbit-hoodie-4', 'slipstream-tee-life-2', 'tide-pocket', 'slipstream-hoodie-2', 'ember-tee-life-3',
  'terrain-crouch', 'tide-hoodie-5', 'orbit-tee-life-2', 'ember-seated', 'terrain-hoodie-5', 'tide-tee-life-3',
  'terrain-tee-life-2', 'orbit-hoodie-2',
];
// Left-to-right centre of the subject in each photo, so edge-to-edge cropping keeps it in view.
const FOCUS = {
  'orbit-back': 0.44, 'orbit-cuff': 0.42, 'orbit-lean': 0.5, 'orbit-seated': 0.54, 'orbit-walk': 0.47,
  'slipstream-knee': 0.56, 'slipstream-lean': 0.45, 'slipstream-side': 0.47,
  'ember-back': 0.46, 'ember-knee': 0.56, 'ember-seated': 0.45, 'ember-side': 0.54,
  'tide-back': 0.45, 'tide-cuff': 0.5, 'tide-pocket': 0.52, 'tide-side': 0.52,
  'terrain-crouch': 0.5, 'terrain-knee': 0.54, 'terrain-side': 0.48,
};
const photoName = (src) => String(src).split('/').pop().replace(/\.\w+$/, '');
export const focusOf = (src) => FOCUS[photoName(src)] ?? 0.5;

export function toPageProduct(row, index = 0) {
  const c = row.content || {};
  const img = row.images?.[0] || FALLBACK_IMAGE;
  const extra = [...(row.images || []).slice(1), ...(row.extra_images || [])];
  const paragraphs = String(row.description || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  const zooms = Array.isArray(c.zooms) && c.zooms.length >= 2 ? c.zooms : PLAIN_ZOOMS;
  return {
    k: row.slug,
    id: row.id || row.slug,
    kind: lineOf(row),
    batch: c.batch || '',
    pairK: pairSlugOf(row),
    short: String(row.name).replace(/ (pocket hoodie|heavyweight tee|oversized tee|cargo joggers)$/i, ''),
    full: lineOf(row) !== 'jogger' || /cargo joggers$/i.test(row.name) ? row.name : row.name + ' cargo joggers',
    no: c.no || String(index + 1).padStart(2, '0'),
    n: row.name,
    el: c.element || 'BRHMA',
    hi: c.hindi || 'ब्रह्मा',
    hitag: c.hindi_tagline || '',
    line: c.tagline || '',
    line2: c.tagline2 || c.tagline || '',
    slogan: c.slogan || '',
    c: c.accent || '#141416',
    tint: c.tint || '#E9E7E3',
    intro: c.intro || paragraphs[0] || '',
    about: Array.isArray(c.piece) && c.piece.length >= 2 ? c.piece : [paragraphs[0] || '', paragraphs[1] || ''],
    story_pd: paragraphs,
    img,
    d: extra,
    alt: c.alt?.length ? c.alt : extra.map((_, i) => `photo ${i + 1}`),
    shotNames: c.gallery_labels || [],
    own: zooms,
    grid: typeof c.grid === 'string' && c.grid.length === PLAIN_GRID.length ? c.grid : PLAIN_GRID,
    edition: c.edition || '',
    pocket: c.pocket || '#141416',
    fabric: c.fabric || '[FABRIC AND GSM]',
    care: c.care || '[CARE INSTRUCTIONS FROM MAKER]',
    specs: (row.details || []).map((line) => {
      const i = String(line).indexOf(':');
      return i > 0 ? { a: line.slice(0, i), t: line.slice(i + 1).trim() } : { a: 'Detail', t: line };
    }),
    sizes: row.sizes || {},
    price: row.price,
    priceText: rupees(row.price),
  };
}

export function pickHomeShots(products) {
  const all = products.flatMap((p) => [p.img, ...p.d].map((src) => ({ img: src, tint: p.tint, alt: `${p.full} on a model`, name: photoName(src) })));
  const shots = BEST_SHOTS.map((n) => all.find((x) => x.name === n)).filter(Boolean);
  // Fill any gaps (new or replaced photos) by taking turns across products.
  for (let round = 0; round < 6 && shots.length < 14; round++) {
    for (const p of products) {
      const next = all.find((x) => x.img === p.d[round]);
      if (next && shots.length < 14 && !shots.includes(next)) shots.push(next);
    }
  }
  return shots.map(({ img, tint, alt }) => ({ img, tint, alt, focus: focusOf(img) }));
}

/** Gallery photos chosen in Admin > Home & story, in the same shape as the automatic ones. */
export function galleryShots(urls, products) {
  return urls.map((img) => {
    const p = products.find((x) => x.img === img || x.d.includes(img));
    return { img, tint: p?.tint || '#E9E7E3', alt: p ? `${p.full || p.n} on a model` : 'BRHMA gallery photo', focus: focusOf(img) };
  });
}
