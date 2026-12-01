// How light is the photo behind a point on screen? Lets the header logo and the floating bar
// switch between black and white over any photo, including ones uploaded later.
const W = 160; const H = 200;
const grids = new Map(); // src -> Uint8Array, or null while loading or if unreadable

function grid(src, onReady) {
  if (grids.has(src)) return grids.get(src);
  grids.set(src, null);
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data;
      const out = new Uint8Array(W * H);
      for (let i = 0; i < out.length; i++) out[i] = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2];
      grids.set(src, out); onReady?.();
    } catch { /* the photo's host does not allow reading it; the section's own tone is used */ }
  };
  im.src = src;
  return null;
}
const inside = (b, x, y) => x >= b.left && x < b.right && y >= b.top && y < b.bottom;
const part = (v, fallback) => (String(v).endsWith('%') ? parseFloat(v) / 100 : fallback);

/** Brightness 0-255 of the top photo at (x, y) among img[data-lum] inside `section`, or null. */
export function lumAt(section, x, y, onReady) {
  let found = null;
  section.querySelectorAll('img[data-lum]').forEach((img) => {
    const b = img.getBoundingClientRect();
    if (!inside(b, x, y) || !img.naturalWidth) return;
    const frame = img.closest('[data-frame]');
    if (frame && !inside(frame.getBoundingClientRect(), x, y)) return;
    let dim = 0;
    const slide = img.closest('[data-slide]');
    if (slide) {
      if (getComputedStyle(slide).visibility === 'hidden') return;
      // The next photo is revealed from the bottom up.
      const s = slide.getBoundingClientRect(); const clip = parseFloat(slide.style.getPropertyValue('--clip')) || 0;
      if (y < s.top + (s.height * clip) / 100) return;
      dim = parseFloat(slide.style.getPropertyValue('--dim')) || 0;
    }
    const style = getComputedStyle(img);
    if (parseFloat(style.opacity) < 0.5) return;
    const g = grid(img.currentSrc || img.src, onReady);
    if (!g) return;
    // Same maths as object-fit: cover.
    const k = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight);
    const dw = img.naturalWidth * k; const dh = img.naturalHeight * k;
    const [px, py] = style.objectPosition.split(' ');
    const u = (x - b.left - (b.width - dw) * part(px, 0.5)) / dw; const v = (y - b.top - (b.height - dh) * part(py, 0.5)) / dh;
    // Average about 18 screen pixels around the point, however far the photo is zoomed.
    const n = Math.max(1, Math.round(9 / (dw / W)));
    const cx = Math.floor(u * W); const cy = Math.floor(v * H);
    let sum = 0; let count = 0;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      sum += g[Math.max(0, Math.min(H - 1, cy + j)) * W + Math.max(0, Math.min(W - 1, cx + i))]; count++;
    }
    found = (sum / count) * (1 - dim); // later photos sit on top
  });
  return found;
}
