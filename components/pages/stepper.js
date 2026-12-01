// "One scroll, one step". Inside a stepped zone, each wheel, swipe or key press moves exactly
// one stop, however fast it is. Outside the zones the page scrolls normally.
// getZones() returns lists of scroll positions, e.g. [[0, 500, 1000], [2400, 3200]].
export function attachStepper(el, getZones, isCalm = () => false) {
  const E = 3; const QUIET = 220;
  let animating = false; let frame = 0; let last = el.scrollTop;
  let locked = false; let quiet = 0; let touch = null; let release = 0;
  // True from a swipe or wheel until its momentum stops. Only those moves are caught;
  // scrollbar drags, links and restored positions are left alone.
  let flinging = false; let idle = 0; let held = null;
  const gesture = () => { flinging = true; clearTimeout(idle); idle = setTimeout(() => { if (!touch) { flinging = false; held = null; } else gesture(); }, 250); };
  // Scrolling is switched back on only after the finger has lifted.
  const unfreeze = () => { clearTimeout(release); release = setTimeout(() => { if (touch) unfreeze(); else el.style.overflowY = ''; }, 90); };
  const zones = () => getZones().filter((z) => z.length > 1);
  const inStep = (y, dir) => {
    for (const z of zones()) {
      const a = z[0]; const b = z[z.length - 1];
      if (dir > 0 && y >= a - E && y < b - E) return z.find((s) => s > y + E);
      if (dir < 0 && y > a + E && y <= b + E) return [...z].reverse().find((s) => s < y - E);
    }
    return null;
  };
  // Where a move from free scrolling would first enter a zone.
  const entry = (from, to) => {
    for (const z of zones()) {
      const a = z[0]; const b = z[z.length - 1];
      if (to > from && from < a - 0.5 && to >= a) return a;
      if (to < from && from > b + 0.5 && to <= b) return b;
    }
    return null;
  };
  const glide = (to) => {
    cancelAnimationFrame(frame); held = null;
    const from = el.scrollTop; const t0 = performance.now(); const ms = isCalm() ? 0 : 760;
    animating = true;
    const run = (now) => {
      const p = ms ? Math.max(0, Math.min(1, (now - t0) / ms)) : 1;
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      el.scrollTop = from + (to - from) * e; last = el.scrollTop;
      if (p < 1) frame = requestAnimationFrame(run); else animating = false;
    };
    frame = requestAnimationFrame(run);
  };
  const stayLocked = () => { clearTimeout(quiet); quiet = setTimeout(() => { locked = false; }, QUIET); };
  const wheel = (e) => {
    gesture();
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1);
    // The rest of a trackpad fling belongs to the step already taken.
    if (animating || locked) { e.preventDefault(); stayLocked(); return; }
    const y = el.scrollTop; const to = inStep(y, Math.sign(dy)) ?? entry(y, y + dy);
    if (to == null) return;
    e.preventDefault();
    if (Math.abs(dy) < 2) return;
    locked = true; stayLocked(); glide(to);
  };
  const start = (e) => { gesture(); held = null; el.style.overflowY = ''; touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, mode: '', done: false } : null; };
  const move = (e) => {
    if (!touch || e.touches.length !== 1) return;
    gesture();
    const dx = touch.x - e.touches[0].clientX; const dy = touch.y - e.touches[0].clientY;
    if (!touch.mode) {
      if (!dx && !dy) return;
      if (Math.abs(dx) > Math.abs(dy)) touch.mode = 'free';
      else touch.mode = animating || inStep(el.scrollTop, Math.sign(dy)) != null ? 'step' : 'free';
    }
    if (touch.mode !== 'step') return;
    if (e.cancelable) e.preventDefault();
    if (!touch.done && !animating && Math.abs(dy) > 24) {
      const to = inStep(el.scrollTop, Math.sign(dy));
      if (to != null) { touch.done = true; glide(to); }
    }
  };
  const end = () => { touch = null; };
  // Catches a momentum fling that is about to fly into or through a zone.
  const scroll = () => {
    if (animating) { last = el.scrollTop; return; }
    // Left-over momentum from the caught swipe is held at the stop.
    if (held != null) { if (Math.abs(el.scrollTop - held) > 1) el.scrollTop = held; last = held; gesture(); return; }
    const stop = flinging ? entry(last, el.scrollTop) : null;
    if (flinging) gesture();
    if (stop == null) { last = el.scrollTop; return; }
    el.style.overflowY = 'hidden'; el.scrollTop = stop; last = stop; held = stop; locked = true; stayLocked();
    if (touch) { touch.mode = 'step'; touch.done = true; }
    unfreeze();
  };
  const key = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.documentElement.classList.contains('s-lock')) return;
    if (e.target.closest?.('input,textarea,select,button,summary,a,[role="dialog"]')) return;
    const dir = ['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey) ? 1 : ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0;
    if (!dir) return;
    if (animating) { e.preventDefault(); return; }
    const to = inStep(el.scrollTop, dir);
    if (to != null) { e.preventDefault(); glide(to); }
  };
  el.addEventListener('wheel', wheel, { passive: false });
  el.addEventListener('touchstart', start, { passive: true });
  el.addEventListener('touchmove', move, { passive: false });
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('touchcancel', end, { passive: true });
  el.addEventListener('scroll', scroll, { passive: true });
  window.addEventListener('keydown', key);
  return () => {
    cancelAnimationFrame(frame); clearTimeout(idle); clearTimeout(quiet); clearTimeout(release); el.style.overflowY = '';
    el.removeEventListener('wheel', wheel); el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move);
    el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); el.removeEventListener('scroll', scroll);
    window.removeEventListener('keydown', key);
  };
}
