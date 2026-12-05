// Sizes in the order people expect: XS S M L XL XXL, and waist sizes 30 32 34 by number.
const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'XXXL', '4XL'];
const rank = (s) => LETTERS.indexOf(String(s).toUpperCase());
export function compareSizes(a, b) {
  const ra = rank(a); const rb = rank(b);
  if (ra >= 0 && rb >= 0) return ra - rb;
  if (ra >= 0) return -1;
  if (rb >= 0) return 1;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}
export const sortedSizes = (sizes) => Object.keys(sizes || {}).sort(compareSizes);
