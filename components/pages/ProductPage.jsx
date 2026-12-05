'use client';
// Generated from the approved BRHMA page designs. Content arrives as props from the database.
import { Component, Fragment } from 'react';
import { DeliveryNote, SiteFooter, MenuExtras, ReplacementPill } from '@/components/store/FooterLinks';
import { attachStepper } from '@/components/pages/stepper';
import { focusOf } from '@/lib/page-product';
import { rupees } from '@/lib/format';
import { sortedSizes } from '@/lib/sizes';
import { bundleOff, BUNDLE_PERCENT } from '@/lib/bundle';
import { css } from '@/components/pages/css';
import { lumAt } from '@/components/pages/lum';
import MenuShop from '@/components/pages/MenuShop';
import './site.css';

export default class ProductPage extends Component {
state = { el: null, size: null, bag: 0, note: '', dj: 0, menu: false, guide: false, wish: {}, pin: '', pinMsg: '', sz: {}, cn: {} };
root(e) { return e.currentTarget.closest('[data-app]').querySelector('[data-scroller]'); }
clamp(v) { return Math.max(0, Math.min(1, v)); }
frameAt(K, p) {
  const pos = this.clamp(p) * (K.length - 1); const k = Math.min(K.length - 2, Math.floor(pos));
  let f = this.clamp((pos - k - 0.1) / 0.8); f = f * f * (3 - 2 * f);
  const m = (n) => K[k][n] + (K[k + 1][n] - K[k][n]) * f;
  const w = (K[k][3] || 0) + ((K[k + 1][3] || 0) - (K[k][3] || 0)) * f;
  return { x: m(0), y: m(1), s: m(2), w, j: Math.round(pos) };
}
stage(r, el, K, side, calm) {
  const h = r.clientHeight || 1; const W = r.clientWidth || 1;
  const into = r.scrollTop - el.offsetTop; const span = Math.max(1, el.offsetHeight - 2 * h);
  const p = this.clamp(into / span); const at = this.frameAt(K, p);
  const z = calm ? { x: 0.5, y: 0.5, s: 1, j: at.j } : at;
  const out = calm ? 0 : this.clamp((into - span) / h);
  z.ty = -out * h * 0.34; z.ox = side && !calm ? W * (W > 760 ? 0.12 : 0.23) : 0;
  const fade = this.clamp(1 - p * 6);
  const drift = calm ? 0 : p * W * 0.2;
  el.style.setProperty('--w1', (-drift).toFixed(0) + 'px'); el.style.setProperty('--w2', drift.toFixed(0) + 'px');
  const set = (k, v) => el.style.setProperty(k, v);
  set('--fm', (calm ? 0 : z.w || 0).toFixed(3)); set('--zs', z.s.toFixed(3)); set('--zx', ((0.5 - z.x) * 100).toFixed(2) + '%'); set('--zy', ((0.5 - z.y) * 100).toFixed(2) + '%');
  set('--ty', z.ty.toFixed(1) + 'px'); set('--ox', z.ox.toFixed(0) + 'px'); set('--ms', (1 - out * 0.09).toFixed(3));
  set('--fade', fade.toFixed(3)); set('--vis', fade > 0.05 ? 'visible' : 'hidden'); set('--cy', ((1 - fade) * 30).toFixed(0) + 'px');
  set('--mk', (-p * h * 0.5).toFixed(0) + 'px'); set('--mks', (1 + p * 1.1).toFixed(3));
  return z;
}
scaleText(r, calm) {
  const el = r.querySelector('[data-scale]'); if (!el || calm) return;
  const p = this.clamp((r.scrollTop - el.offsetTop) / Math.max(1, el.offsetHeight - r.clientHeight));
  [0, 1, 2].forEach((i) => {
    const t = p * 3 - i; const c = this.clamp(t);
    const inn = i === 0 ? 1 : this.clamp(t / 0.22); const gone = i === 2 ? 1 : this.clamp((1 - t) / 0.22);
    el.style.setProperty('--o' + i, Math.min(inn, gone).toFixed(3));
    el.style.setProperty('--k' + i, (i === 0 ? 0.94 + c * 0.42 : 0.62 + c * 0.62).toFixed(3));
    el.style.setProperty('--d' + i, ((0.5 - c) * 70).toFixed(1) + 'px');
  });
  el.style.setProperty('--gs', (0.7 + p * 1.1).toFixed(3));
}
// Photos keep gliding for a moment after a scroll, so read the colours again as they come to rest.
settle(r, z, G) {
  (this.timers || []).forEach(clearTimeout);
  this.timers = [160, 360, 720, 1300].map((ms) => setTimeout(() => { if (r.isConnected) this.tone(r, z, G); }, ms));
}
tone(r, z, G) {
  const app = r.closest('[data-app]'); const head = app.querySelector('[data-header]'); if (!head) return;
  const R = r.getBoundingClientRect(); const W = r.clientWidth || 1; const h = r.clientHeight || 1;
  const nodes = Array.from(r.querySelectorAll('[data-tone],[data-stage]'));
  const at = (sy) => {
    let sec = null;
    nodes.forEach((n) => { const b = n.getBoundingClientRect(); if (b.top <= R.top + sy && b.bottom > R.top + sy) sec = n; });
    const name = sec ? sec.getAttribute('data-stage') : 'hero';
    let photo = false;
    const again = () => r.dispatchEvent(new Event('scroll'));
    const dark = (sx) => {
      // A photo behind this point decides first; otherwise the section does.
      const lum = sec ? lumAt(sec, R.left + sx, R.top + sy, again) : null;
      if (lum != null) { photo = true; return lum < 118; }
      if (!name) return sec.getAttribute('data-tone') === 'dark';
      const v0 = z[name]; if (!v0) return false;
      const u = v0.x + (sx - W / 2 - v0.ox) / (h * 0.8 * v0.s); const v = v0.y + (sy - h / 2 - v0.ty) / (h * v0.s);
      if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
      return G[name][Math.floor(v * 35) * 28 + Math.floor(u * 28)] === '0';
    };
    return { name: name, photo: () => photo, vote: (xs) => xs.filter(dark).length * 2 > xs.length };
  };
  const top = at(24);
  // Sample right behind the back and menu icons, the logo and the bag.
  const spots = (node, n) => { const b = node.getBoundingClientRect(); return Array.from({ length: n }, (_, i) => b.left - R.left + (b.width * (i + 0.5)) / n); };
  const [left, logo, right] = head.children;
  const paint = (key, node, n) => head.style.setProperty(key, top.vote(spots(node, n)) ? '#FFFFFF' : '#141416');
  Array.from(left.children).forEach((icon) => { icon.style.color = top.vote(spots(icon, 3)) ? '#FFFFFF' : '#141416'; });
  paint('--c', logo, 6); paint('--r', right, 3);
  const mid = top.vote([-90, -30, 0, 30, 90].map((x) => W / 2 + x));
  // Over any photo the header is almost clear, so the picture shows through.
  const clear = Boolean(top.name) || top.photo(); const alpha = clear ? 0.1 : 0.5;
  head.style.setProperty('--bg', mid ? 'rgba(20,20,22,' + alpha + ')' : 'rgba(245,242,236,' + alpha + ')');
  head.style.setProperty('--blur', clear ? '5px' : '14px');
  const bar = app.querySelector('[data-bar]'); if (!bar) return;
  const bw = Math.min(560, W - 20);
  const low = at(h - 42).vote([-0.42, -0.2, 0, 0.2, 0.42].map((x) => W / 2 + x * bw));
  bar.style.setProperty('--bc', low ? '#FFFFFF' : '#141416');
  bar.style.setProperty('--bi', low ? '#141416' : '#FFFFFF');
  bar.style.setProperty('--bbg', low ? 'rgba(255,255,255,.9)' : 'rgba(20,20,22,.9)');
  bar.style.setProperty('--bb', low ? 'rgba(20,20,22,.26)' : 'rgba(245,242,236,.34)');
}
heroDrop(r, el) {
  const h = r.clientHeight || 1; const q = this.isCalm() ? 0 : this.clamp(r.scrollTop / h);
  const set = (k, v) => el.style.setProperty(k, v);
  set('--ty', (-q * h * 0.3).toFixed(1) + 'px'); set('--ms', (1 + q * 0.12).toFixed(3));
  set('--mk', (q * h * 0.16).toFixed(0) + 'px'); set('--mks', (1 + q * 0.12).toFixed(3));
  const fade = this.clamp(1 - q * 1.8);
  set('--fade', fade.toFixed(3)); set('--vis', fade > 0.05 ? 'visible' : 'hidden'); set('--cy', (-q * 90).toFixed(0) + 'px');
  return { x: 0.5, y: 0.5, s: 1 + q * 0.12, ty: -q * h * 0.3, ox: 0, j: 0 };
}
par(r) {
  const R = r.getBoundingClientRect(); const h = r.clientHeight || 1;
  const each = (sel, attr, prop) => r.querySelectorAll(sel).forEach((n) => {
    const b = n.parentElement.getBoundingClientRect(); const q = Math.max(-1, Math.min(1, (b.top + b.height / 2 - R.top - h / 2) / h));
    n.style.setProperty(prop, (q * Number(n.getAttribute(attr))).toFixed(1) + 'px');
  });
  each('[data-par]', 'data-par', '--y'); each('[data-mx]', 'data-mx', '--x');
}
isCalm() { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; }
menuVals() {
  const { menu, note } = this.state;
  return { menuOpen: menu, menuShow: menu ? 'block' : 'none', openMenu: () => this.setState({ menu: true }), closeMenu: () => this.setState({ menu: false }), stay: (e) => e.stopPropagation(), note: note, toastShow: note ? 'flex' : 'none', clearNote: () => this.setState({ note: '' }) };
}
// Only the opening zoom moves one step per swipe. Everything after it scrolls freely.
stops(r) {
  const hero = r.querySelector('[data-stage="hero"]');
  if (!hero || this.isCalm()) return [];
  const span = hero.offsetHeight - 2 * (r.clientHeight || 1);
  return [[0, 1, 2, 3, 4].map((i) => (span * i) / 4)];
}
// The next photo rises over the current one, each moving at its own speed.
gallery(r, calm) {
  const gal = r.querySelector('[data-gal]'); if (!gal) return;
  const h = r.clientHeight || 1; const n = Number(gal.getAttribute('data-gal'));
  const raw = (r.scrollTop - gal.offsetTop) / h; const f = Math.max(0, Math.min(n - 1, raw / 0.75)); // three quarters of a screen per photo
  gal.querySelectorAll('[data-slide]').forEach((node, i) => {
    const t = calm ? (Math.round(f) === i ? 0 : 2) : f - i;
    const seen = t > -1 && t < 1;
    node.style.visibility = seen ? 'visible' : 'hidden';
    if (!seen) return;
    let clip = 0; let shift = 0; let scale = 1; let dim = 0;
    // The incoming photo zooms out into place; the one leaving zooms in.
    if (t < 0) { clip = -t * 100; shift = -t * 42; scale = 1 - t * 0.24; }
    else { shift = -t * 16; scale = 1 + t * 0.16; dim = t * 0.45; }
    if (!calm && i === 0 && raw < 0) shift = Math.max(-26, raw * 26);
    node.style.setProperty('--clip', clip.toFixed(3) + '%'); node.style.setProperty('--shift', shift.toFixed(3) + '%');
    node.style.setProperty('--grow', scale.toFixed(4)); node.style.setProperty('--dim', dim.toFixed(3));
  });
}
move(r, K, G) {
  const calm = this.isCalm(); const z = {};
  z.hero = this.stage(r, r.querySelector('[data-stage="hero"]'), K.hero, false, calm);
  z.deep = this.stage(r, r.querySelector('[data-stage="deep"]'), K.deep, true, calm);
  this.scaleText(r, calm); this.tone(r, z, G);
  this.settle(r, z, G);
  if (z.deep.j !== this.state.dj) this.setState({ dj: z.deep.j });
  this.gallery(r, calm);
  if (!calm) this.par(r);
}
renderVals() {
const D = this.props.D;
const key = this.state.el || this.props.start || 'orbit';
const d = D.find((x) => x.k === key) || D[0];
const { size, guide, dj, wish, pin, pinMsg } = this.state;
// A tee's hero walks the back print (whole, top, lower), then turns to the front (whole, close). The fourth number is how much of the front photo shows.
const TEE_HERO = [[0.5, 0.5, 1, 0], [0.5, 0.27, 2.3, 0], [0.5, 0.6, 2.2, 0], [0.5, 0.5, 1, 1], [0.5, 0.37, 1.7, 1]];
const K = { hero: d.kind === 'tee' ? TEE_HERO : d.kind === 'hoodie' ? [[0.5, 0.5, 1], [0.58, 0.26, 2.4], [0.5, 0.54, 1.9], [0.78, 0.4, 2], [0.5, 0.5, 1]] : [[0.5, 0.5, 1], [0.54, 0.19, 2.5], [0.37, 0.58, 1.9], [0.63, 0.58, 1.9], [0.5, 0.5, 1]], deep: d.own.map((o) => [o[1], o[2], o[3]]) };
const G = { hero: d.grid, deep: d.grid };
const o = d.own[Math.min(dj, d.own.length - 1)] || ['', 0.5, 0.5, 1, ''];
const stockOf = (v) => Number((d.sizes || {})[v]) || 0;
// Five or six real angles. The front view and the close-ups already shown above are left out. A tee has only its two studio photos so far, so both are shown, front first.
const isTee = d.kind === 'tee';
const front = isTee ? d.d.find((x) => /-front(\.\w+)?$/.test(x)) || d.d[0] || null : null;
const slides = (isTee
  ? [front && { src: front, what: 'front view', focus: focusOf(front) }, { src: d.img, what: 'back view', focus: focusOf(d.img) }, ...d.d.map((x, n) => ({ x, n })).filter(({ x }) => x !== front).map(({ x, n }) => ({ src: x, what: (d.alt || [])[n] || 'photo ' + (n + 1), focus: focusOf(x) }))].filter(Boolean)
  : d.d.map((x, n) => ({ src: x, what: (d.alt || [])[n] || 'photo ' + (n + 1), focus: focusOf(x) })).filter((x) => !/-front(\.\w+)?$/.test(x.src))).slice(0, 6);
const chip = (on) => 'height:42px;border-radius:99px;font-size:13px;font-weight:400;border:1px solid ' + (on ? '#141416;background:#141416;color:#F2EFE8' : '#CFCBC2;background:transparent;color:#141416');
const mini = (on) => 'height:44px;padding:0;border:0;border-radius:99px;font-family:Poppins,sans-serif;font-size:13px;font-weight:500;' + (on ? 'background:var(--bc,#141416);color:var(--bi,#F2EFE8)' : 'background:transparent;color:inherit');
const sizeKeys = sortedSizes(d.sizes);
const sizeList = (style) => sizeKeys.map((v) => ({ v: v, off: stockOf(v) < 1, on: size === v, pick: () => this.setState({ size: v, note: '' }), style: style(size === v) + (stockOf(v) < 1 ? ';opacity:.35;text-decoration:line-through' : '') }));
const need = 'Choose your size first.';
const liked = wish[d.k] ?? (this.props.wished || []).includes(d.k);
const act = this.props.actions; const price = d.priceText;
// The element combo is always a cargo jogger plus its hoodie or its tee. A cargo page shows both combos, tee first.
const jogger = d.kind === 'jogger' ? d : D.find((x) => x.k === d.pairK && x.kind === 'jogger');
const mates = d.kind === 'jogger' ? ['tee', 'hoodie'].map((kd) => D.find((x) => x.kind === kd && x.pairK === d.k)).filter(Boolean) : jogger ? [d] : [];
const NOUN = { hoodie: ['pocket hoodie', 'Hoodie size'], tee: ['heavyweight tee', 'Tee size'], jogger: ['cargo joggers', 'Cargo joggers size'] };
const comboChips = (p, key, id) => sortedSizes(p.sizes).map((v) => { const cur = this.state.sz[key]; const out = (Number(p.sizes[v]) || 0) < 1; return { v, off: out, on: cur === v, pick: () => this.setState((st) => ({ sz: { ...st.sz, [key]: v }, cn: { ...st.cn, [id]: '' } })), style: chip(cur === v) + (out ? ';opacity:.35;text-decoration:line-through' : '') }; });
const piece = (p, key, id) => ({ n: p.short + ' ' + NOUN[p.kind][0], img: p.img, tint: p.tint, href: '/products/' + p.k, price: p.priceText, chips: comboChips(p, key, id), what: NOUN[p.kind][1] });
const combos = jogger ? mates.map((m) => {
  const id = m.kind; const ok = id + '-o'; const jk = id + '-j';
  const sum = m.price + jogger.price; const off = bundleOff(m.price, jogger.price);
  const go = (buy) => {
    const os = this.state.sz[ok]; const js = this.state.sz[jk];
    const say = (text) => this.setState((st) => ({ cn: { ...st.cn, [id]: text } }));
    if (!os || !js) return say(!os && !js ? `Choose both sizes: the ${id === 'tee' ? 'tee' : 'hoodie'} and the cargo joggers.` : !os ? `Choose the ${id === 'tee' ? 'tee' : 'hoodie'} size.` : 'Choose the cargo joggers size.');
    if (buy) act.buyBundle(m, os, jogger, js); else act.addBundle(m, os, jogger, js);
  };
  return { id, name: m.short, pair: ' ' + (id === 'tee' ? 'tee' : 'hoodie') + ' and cargo joggers together. ', other: piece(m, ok, id), jog: piece(jogger, jk, id), sum: rupees(sum), off: rupees(off), total: rupees(sum - off), pct: BUNDLE_PERCENT, note: this.state.cn[id] || '', add: () => go(false), buy: () => go(true) };
}) : [];
// Pieces that go with this one, shown under Buy now.
const matches = (d.kind === 'jogger' ? mates : jogger ? [jogger] : []).map((x) => ({ href: '/products/' + x.k, img: x.img, tint: x.tint, label: d.kind === 'jogger' ? (x.kind === 'tee' ? 'Matching tee' : 'Matching hoodie') : 'Matching cargo joggers', name: x.n, price: x.priceText }));
return {
...this.menuVals(),
k: d.k, isHoodie: d.kind === 'hoodie', isTee, heroFront: front, full: d.full, short: d.short,
markSize: 'min(' + Math.min(26, 124 / d.short.length).toFixed(1) + 'vw,' + Math.round(Math.min(300, 1500 / d.short.length)) + 'px)',
matches, combos,
slides: slides, edition: d.edition, pocket: d.pocket,
img: d.img, ...Object.fromEntries(d.d.map((s, n) => ['g' + (n + 1), s])), ...Object.fromEntries(d.alt.map((t, n) => ['a' + (n + 1), d.full + ', ' + t])), tint: d.tint, name: d.n, el: d.el, hi: d.hi, hitag: d.hitag, line: d.line, line2: d.line2, slogan: d.slogan, story: d.story_pd, accent: d.c, about0: d.about[0], about1: d.about[1],
kicker: 'Drop 01 · ' + d.no + ' · ' + d.el,
det: { t: o[0], p: o[4] },
onScroll: (e) => this.move(e.currentTarget, K, G),
sizes: sizeList(chip), barSizes: sizeList(mini),
bag: this.props.cartCount, price: price,
add: () => size ? act.add(d, size) : this.setState({ note: need }),
buyNow: () => size ? act.buy(d, size) : this.setState({ note: need }),
showBag: () => act.openBag(),
wished: liked, heartFill: liked ? 'currentColor' : 'none', wishLabel: liked ? 'Remove from wishlist' : 'Add to wishlist',
wish: async () => { const r = await act.wish(d, !liked); this.setState(r.ok ? { wish: { ...this.state.wish, [d.k]: !liked }, note: liked ? 'Removed from wishlist.' : 'Added to wishlist.' } : { note: r.error }); },
share: async () => { const r = await act.share(d); if (r) this.setState({ note: r }); },
guideShow: guide ? 'block' : 'none', openGuide: () => this.setState({ guide: true }), closeGuide: () => this.setState({ guide: false }),
pin: pin, pinMsg: pinMsg || 'Enter your 6-digit PIN code.',
setPin: (e) => this.setState({ pin: e.target.value.replace(/[^0-9]/g, '').slice(0, 6), pinMsg: '' }),
checkPin: async (e) => { e.preventDefault(); const v = this.state.pin; if (!/^[1-9][0-9]{5}$/.test(v)) { this.setState({ pinMsg: 'Enter a valid 6-digit PIN code.' }); return; } this.setState({ pinMsg: 'Checking…' }); this.setState({ pinMsg: await act.checkPin(v) }); },
galN: slides.length,
others: D.filter((x) => x.k !== d.k && x.kind === d.kind).map((x) => ({ href: '/products/' + x.k, img: x.img, tint: x.tint, n: x.n, price: x.priceText })),
specRows: d.specs, fabric: d.fabric, care: d.care,
};
}
componentDidMount() {
  const r = this.el?.querySelector('[data-scroller]');
  if (!r) return;
  this.detach = attachStepper(r, () => this.stops(r), () => this.isCalm());
  requestAnimationFrame(() => r.dispatchEvent(new Event('scroll')));
}
componentWillUnmount() { this.detach?.(); (this.timers || []).forEach(clearTimeout); }
  render() {
    const v = this.renderVals();
    return (
      <div ref={(n) => { this.el = n; }} style={{ display: 'contents' }}>
      <div data-app={"1"} className={"p-app"} style={{"fontFamily": "'Poppins',sans-serif", "background": "#F2EFE8", "color": "#141416", "fontWeight": "300"}}>
        <header data-header={"1"} className={"hd"}>
          <div style={{"display": "flex", "justifySelf": "start", "color": "var(--l,#141416)", "transition": "color .25s"}}>
            <a className={"ib"} href={"/"} aria-label={"Back"}>
              <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
                <path d={"M20 12H5M11 5.5 4.5 12 11 18.500"} />
              </svg>
            </a>
            <button type={"button"} className={"ib"} aria-label={"Menu"} aria-expanded={v.menuOpen} onClick={v.openMenu}>
              <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
                <path d={"M4 7h16M4 12h16M4 17h16"} />
              </svg>
            </button>
          </div>
          <a href={"/"} aria-label={"BRHMA home"} style={{"display": "inline-flex", "alignItems": "center", "minHeight": "38px", "padding": "0 6px 0 calc(6px + .24em)", "color": "var(--c,#141416)", "transition": "color .25s", "fontWeight": "900", "fontSize": "16.25px", "letterSpacing": ".24em"}}>
            {"BRHMA"}
          </a>
          <div style={{"display": "flex", "justifySelf": "end", "color": "var(--r,#141416)", "transition": "color .25s"}}>
            <button type={"button"} className={"ib"} aria-label={"Bag"} onClick={v.showBag}>
              <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
                <path d={"M5.500 8.500h13l-1 12h-11zM9 8.500V7a3 3 0 0 1 6 0v1.500"} />
              </svg>
              <span style={{"position": "absolute", "right": "2px", "top": "6px", "fontSize": "9px", "fontWeight": "500"}}>
                {v.bag}
              </span>
            </button>
          </div>
        </header>
        <div data-scroller={"1"} className={"p-scroll"} onScroll={v.onScroll}>
          <div>
            <section data-stage={"hero"} className={"hero "} style={css(`background:${v.tint}`)}>
              <div className={"pin"}>
                <div className={"mover"}>
                  <div className={"shot"}>
                    <div className={"frame"}>
                      <img data-lum={"1"} src={v.img} alt={`${v.full}, back view`} style={v.heroFront ? css("opacity:calc(1 - var(--fm,0))") : undefined} />
                      {v.heroFront ? <img data-lum={"1"} src={v.heroFront} alt={`${v.full}, front view`} style={css("opacity:var(--fm,0)")} /> : null}
                    </div>
                  </div>
                  <div className={"mark"} aria-hidden={"true"}>
                    <span className={"w1"} style={css(`display:block;white-space:nowrap;text-transform:uppercase;font-weight:900;font-size:${v.markSize};line-height:1;letter-spacing:-.02em`)}>
                      {v.short}
                    </span>
                    <span lang={"hi"} className={"w2"} style={{"display": "block", "fontSize": "min(10vw,100px)", "fontWeight": "500", "lineHeight": "1.5"}}>
                      {v.hi}
                    </span>
                  </div>
                </div>
              </div>
            </section>
            <section data-tone={"light"} data-sec={"info"} className={"over"} style={{"background": "#F2EFE8", "borderRadius": "22px 22px 0 0", "boxShadow": "0 -14px 32px rgba(0,0,0,.14)"}}>
              <div style={{"maxWidth": "560px", "margin": "0 auto", "boxSizing": "border-box", "padding": "62px 18px 22px"}}>
                <p style={{"margin": "0", "display": "flex", "flexWrap": "wrap", "alignItems": "baseline", "gap": "0 7px", "fontSize": "14px", "lineHeight": "24px", "fontWeight": "500", "color": "#4A4945"}}>
                  <span style={{"textTransform": "uppercase", "letterSpacing": ".14em"}}>
                    {"Drop 01 – "}{v.el}
                  </span>
                  <span aria-hidden={"true"}>
                    {"·"}
                  </span>
                  <span lang={"hi"} style={{"fontSize": "14px", "lineHeight": "24px", "letterSpacing": "0"}}>
                    {v.hi}
                  </span>
                </p>
                <h1 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,5vw,50px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "4px"}}>
                  {v.name}
                </h1>
                <p style={{"margin": "4px 0 0", "fontSize": "32px", "fontWeight": "400", "lineHeight": "1.3"}}>
                  {v.price}
                </p>
                {v.edition ? <p className={"edition"}>{v.edition}</p> : null}
                <p style={{"margin": "10px 0 0", "fontSize": "clamp(18px,2.4vw,23px)", "lineHeight": "1.45"}}>
                  {v.line2}
                </p>
                <div style={{"display": "flex", "justifyContent": "space-between", "alignItems": "center", "marginTop": "10px", "borderTop": "1px solid #CFCBC2"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {"Size"}
                  </p>
                  <button type={"button"} aria-haspopup={"dialog"} onClick={v.openGuide} style={{"minHeight": "40px", "padding": "0", "border": "0", "background": "none", "color": "#141416", "fontSize": "12px", "textDecoration": "underline", "textUnderlineOffset": "3px"}}>
                    {"Size guide"}
                  </button>
                </div>
                <div style={{"display": "grid", "gridTemplateColumns": "repeat(auto-fit,minmax(58px,1fr))", "gap": "6px"}}>
                  {(v.sizes || []).map((s, i_s) => (
                    <Fragment key={i_s}>
                      <button type={"button"} aria-pressed={s?.on} disabled={s?.off} onClick={s?.pick} style={css(s?.style)}>
                        {s?.v}
                      </button>
                    </Fragment>
                  ))}
                </div>
                <div style={{"display": "flex", "gap": "6px", "marginTop": "8px"}}>
                  <button type={"button"} onClick={v.add} style={{"flex": "1", "border": "1px solid #141416", "background": "transparent", "color": "#141416", "minHeight": "48px", "borderRadius": "99px", "fontSize": "11px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {"Add to bag"}
                  </button>
                  <button type={"button"} aria-label={v.wishLabel} aria-pressed={v.wished} onClick={v.wish} className={"ib"} style={{"flex": "0 0 48px", "width": "48px", "height": "48px", "borderRadius": "50%", "border": "1px solid #CFCBC2", "background": "transparent", "color": "#141416"}}>
                    <svg viewBox={"0 0 24 24"} aria-hidden={"true"} style={css(`fill:${v.heartFill}`)}>
                      <path d={"M12 20s-7.500-4.600-7.500-10.200A4.200 4.200 0 0 1 12 7.200a4.200 4.200 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"} />
                    </svg>
                  </button>
                  <button type={"button"} aria-label={"Share"} onClick={v.share} className={"ib"} style={{"flex": "0 0 48px", "width": "48px", "height": "48px", "borderRadius": "50%", "border": "1px solid #CFCBC2", "background": "transparent", "color": "#141416"}}>
                    <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
                      <path d={"M12 15V4M8 7.500 12 3.500l4 4M7 11H5.500v9.500h13V11H17"} />
                    </svg>
                  </button>
                </div>
                <button type={"button"} onClick={v.buyNow} style={{"width": "100%", "marginTop": "6px", "border": "0", "background": v.pocket, "color": "#FFFFFF", "minHeight": "48px", "borderRadius": "99px", "fontSize": "11px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Buy now"}
                </button>
                {(v.matches || []).map((mt) => (
                  <a key={mt.href} href={mt.href} aria-label={`${mt.label}: ${mt.name}`} style={css(`display:flex;align-items:center;gap:14px;margin-top:14px;padding:10px 14px 10px 10px;border:1px solid #CFCBC2;border-radius:18px;color:#141416;background:#F2EFE8`)}>
                    <span style={css(`flex:0 0 64px;width:64px;height:80px;border-radius:12px;overflow:hidden;background:${mt.tint}`)}>
                      <img src={mt.img} alt={""} style={{"display": "block", "width": "100%", "height": "100%", "objectFit": "cover", "objectPosition": "50% 28%"}} />
                    </span>
                    <span style={{"flex": "1", "minWidth": "0"}}>
                      <span style={{"display": "block", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                        {mt.label}
                      </span>
                      <span style={{"display": "block", "marginTop": "4px", "fontSize": "15px", "lineHeight": "1.4"}}>
                        {mt.name}
                      </span>
                      <span style={{"display": "block", "fontSize": "13px", "color": "#4A4945"}}>
                        {mt.price}
                      </span>
                    </span>
                    <svg viewBox={"0 0 24 24"} width={"22"} height={"22"} aria-hidden={"true"} style={{"flex": "0 0 22px", "fill": "none", "stroke": "currentColor", "strokeWidth": "1.5", "strokeLinecap": "round", "strokeLinejoin": "round"}}>
                      <path d={"M5 12h14M13 6l6 6-6 6"} />
                    </svg>
                  </a>
                ))}
                <div style={{"marginTop": "20px", "paddingTop": "16px", "borderTop": "1px solid #CFCBC2"}}>
                  <h2 style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {"The piece"}
                  </h2>
                  <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8"}}>
                    {v.about0}
                  </p>
                  <p style={{"margin": "10px 0 0", "fontSize": "14px", "lineHeight": "1.8", "color": "#4A4945"}}>
                    {v.about1}
                  </p>
                </div>
                <form onSubmit={v.checkPin} style={{"marginTop": "18px", "padding": "14px", "borderRadius": "18px", "background": "#E9E7E3"}}>
                  <ReplacementPill />
                  <label htmlFor={"pin"} style={{"display": "block", "margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {"Delivery time and cash on delivery"}
                  </label>
                  <div style={{"display": "flex", "gap": "6px", "marginTop": "8px"}}>
                    <input id={"pin"} type={"text"} inputMode={"numeric"} autoComplete={"postal-code"} maxLength={"6"} placeholder={"Enter PIN code"} value={v.pin} onChange={v.setPin} style={{"flex": "1", "minWidth": "0", "height": "46px", "boxSizing": "border-box", "padding": "0 16px", "border": "1px solid #CFCBC2", "borderRadius": "99px", "background": "#fff", "color": "#141416", "fontFamily": "Poppins,sans-serif", "fontSize": "16px"}} />
                    <button type={"submit"} style={{"height": "46px", "padding": "0 22px", "border": "0", "borderRadius": "99px", "background": "#141416", "color": "#F2EFE8", "fontSize": "11px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                      {"Check"}
                    </button>
                  </div>
                  <p role={"status"} style={{"margin": "8px 0 0", "fontSize": "13px", "lineHeight": "1.7", "color": "#4A4945"}}>
                    {v.pinMsg}
                  </p>
                </form>
                {(v.combos || []).map((cb) => (
                  <section key={cb.id} aria-label={"Buy the element combo"} data-combo={cb.id} style={{"marginTop": "18px", "padding": "16px 14px", "borderRadius": "18px", "background": "#E9E7E3"}}>
                    <h2 style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                      {"Buy the element combo"}
                    </h2>
                    <p style={{"margin": "6px 0 0", "fontSize": "14px", "lineHeight": "1.6", "color": "#4A4945"}}>
                      {cb.name}{cb.pair}{cb.pct}{"% off both, applied automatically."}
                    </p>
                    <div style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "12px", "marginTop": "14px"}}>
                    <div style={{"minWidth": "0"}}>
                      <a href={cb.other.href} style={{"display": "block", "color": "inherit"}}>
                        <span style={css(`display:block;overflow:hidden;border-radius:14px;background:${cb.other.tint}`)}>
                          <img src={cb.other.img} alt={cb.other.n} loading={"lazy"} style={{"display": "block", "width": "100%", "aspectRatio": "4/5", "objectFit": "cover"}} />
                        </span>
                        <span style={{"display": "block", "marginTop": "8px", "fontSize": "13px", "lineHeight": "1.4"}}>
                          {cb.other.n}
                        </span>
                      </a>
                      <span style={{"display": "block", "fontSize": "13px", "color": "#4A4945"}}>
                        {cb.other.price}
                      </span>
                      <p style={{"margin": "10px 0 0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".22em", "textTransform": "uppercase"}}>
                        {cb.other.what}
                      </p>
                      <div style={{"display": "grid", "gridTemplateColumns": "repeat(auto-fit,minmax(40px,1fr))", "gap": "4px", "marginTop": "8px"}}>
                        {(cb.other.chips || []).map((s, i_s) => (
                          <Fragment key={i_s}>
                            <button type={"button"} aria-pressed={s?.on} aria-label={`${cb.other.what} ${s?.v}`} disabled={s?.off} onClick={s?.pick} style={css(s?.style + ";height:38px;font-size:12px")}>
                              {s?.v}
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    </div>
                    <div style={{"minWidth": "0"}}>
                      <a href={cb.jog.href} style={{"display": "block", "color": "inherit"}}>
                        <span style={css(`display:block;overflow:hidden;border-radius:14px;background:${cb.jog.tint}`)}>
                          <img src={cb.jog.img} alt={cb.jog.n} loading={"lazy"} style={{"display": "block", "width": "100%", "aspectRatio": "4/5", "objectFit": "cover"}} />
                        </span>
                        <span style={{"display": "block", "marginTop": "8px", "fontSize": "13px", "lineHeight": "1.4"}}>
                          {cb.jog.n}
                        </span>
                      </a>
                      <span style={{"display": "block", "fontSize": "13px", "color": "#4A4945"}}>
                        {cb.jog.price}
                      </span>
                      <p style={{"margin": "10px 0 0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".22em", "textTransform": "uppercase"}}>
                        {cb.jog.what}
                      </p>
                      <div style={{"display": "grid", "gridTemplateColumns": "repeat(auto-fit,minmax(40px,1fr))", "gap": "4px", "marginTop": "8px"}}>
                        {(cb.jog.chips || []).map((s, i_s) => (
                          <Fragment key={i_s}>
                            <button type={"button"} aria-pressed={s?.on} aria-label={`${cb.jog.what} ${s?.v}`} disabled={s?.off} onClick={s?.pick} style={css(s?.style + ";height:38px;font-size:12px")}>
                              {s?.v}
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    </div>
                    </div>
                    <div style={{"marginTop": "16px", "paddingTop": "12px", "borderTop": "1px solid #CFCBC2", "fontSize": "14px", "lineHeight": "1.9"}}>
                      <p style={{"margin": "0", "display": "flex", "justifyContent": "space-between"}}>
                        <span>{"Selling price of both"}</span>
                        <span>{cb.sum}</span>
                      </p>
                      <p style={{"margin": "0", "display": "flex", "justifyContent": "space-between"}}>
                        <span>{"Combo discount ("}{cb.pct}{"%)"}</span>
                        <span>{"−"}{cb.off}</span>
                      </p>
                      <p style={{"margin": "0", "display": "flex", "justifyContent": "space-between", "fontSize": "18px", "fontWeight": "500"}}>
                        <span>{"Combo price"}</span>
                        <span>{cb.total}</span>
                      </p>
                    </div>
                    <div style={{"display": "flex", "gap": "6px", "marginTop": "12px"}}>
                      <button type={"button"} onClick={cb.add} style={{"flex": "1", "border": "1px solid #141416", "background": "transparent", "color": "#141416", "minHeight": "48px", "borderRadius": "99px", "fontSize": "11px", "fontWeight": "500", "letterSpacing": ".2em", "textTransform": "uppercase"}}>
                        {"Add the bundle"}
                      </button>
                      <button type={"button"} onClick={cb.buy} style={{"flex": "1", "border": "0", "background": "#141416", "color": "#F2EFE8", "minHeight": "48px", "borderRadius": "99px", "fontSize": "11px", "fontWeight": "500", "letterSpacing": ".2em", "textTransform": "uppercase"}}>
                        {"Buy now"}
                      </button>
                    </div>
                    <p role={"status"} style={{"margin": "8px 0 0", "minHeight": "20px", "fontSize": "13px", "lineHeight": "1.7", "color": "#4A4945"}}>
                      {cb.note || "The discount applies to these two pieces only. Anything else in your bag is charged at its own price."}
                    </p>
                  </section>
                ))}
              </div>
            </section>
            <section data-scale={"1"} data-tone={"dark"} className={"scale"}>
              <div className={"pin"}>
                <span className={"ghost"} lang={"hi"} aria-hidden={"true"} style={css(`color:${v.accent}`)}>
                  {v.hi}
                </span>
                <div className={"layer l0"}>
                  <div className={"up0"}>
                    <p style={css(`margin:0;font-size:12px;font-weight:500;letter-spacing:.28em;text-transform:uppercase;color:${v.accent}`)}>
                      {v.name}
                    </p>
                    <h2 style={{"margin": "18px auto 0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(36px,7.4vw,104px)", "lineHeight": "1.18", "letterSpacing": ".04em", "maxWidth": "960px"}}>
                      {v.line}
                    </h2>
                  </div>
                </div>
                <div className={"layer l1"}>
                  <div className={"up1"}>
                    <p style={{"margin": "0", "fontWeight": "900", "textTransform": "uppercase", "fontSize": "clamp(64px,18vw,240px)", "lineHeight": "1.05"}}>
                      {v.el}
                    </p>
                    <p style={css(`margin:14px 0 0;font-size:12px;font-weight:500;letter-spacing:.28em;text-transform:uppercase;color:${v.accent}`)}>
                      {"The element of "}{v.short}
                    </p>
                  </div>
                </div>
                <div className={"layer l2"}>
                  <div className={"up2"}>
                    <p lang={"hi"} style={{"margin": "0", "fontWeight": "500", "fontSize": "clamp(76px,21vw,250px)", "lineHeight": "1.5"}}>
                      {v.hi}
                    </p>
                    <p lang={"hi"} style={css(`margin:8px auto 0;max-width:800px;font-size:clamp(22px,3.4vw,42px);line-height:1.65;color:${v.accent}`)}>
                      {v.hitag}
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <div className={"thin"} style={{"position": "relative", "zIndex": "4", "background": "#F2EFE8", "color": "#141416"}}>
              <div className={"run"} aria-hidden={"true"}>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {v.name}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  <span lang={"hi"} style={{"letterSpacing": "0", "fontSize": "12px"}}>
                    {v.hi}
                  </span>
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Drop 01: Elements"}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"My energy, my rule."}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {v.name}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  <span lang={"hi"} style={{"letterSpacing": "0", "fontSize": "12px"}}>
                    {v.hi}
                  </span>
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Drop 01: Elements"}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"My energy, my rule."}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {v.name}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  <span lang={"hi"} style={{"letterSpacing": "0", "fontSize": "12px"}}>
                    {v.hi}
                  </span>
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Drop 01: Elements"}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"My energy, my rule."}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {v.name}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  <span lang={"hi"} style={{"letterSpacing": "0", "fontSize": "12px"}}>
                    {v.hi}
                  </span>
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Drop 01: Elements"}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"My energy, my rule."}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {v.name}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  <span lang={"hi"} style={{"letterSpacing": "0", "fontSize": "12px"}}>
                    {v.hi}
                  </span>
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Drop 01: Elements"}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"My energy, my rule."}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {v.name}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  <span lang={"hi"} style={{"letterSpacing": "0", "fontSize": "12px"}}>
                    {v.hi}
                  </span>
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Drop 01: Elements"}
                </span>
                <span style={{"paddingRight": "28px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"My energy, my rule."}
                </span>
              </div>
            </div>
            <section data-stage={"deep"} className={"deep"} style={css(`background:${v.tint}`)}>
              <div className={"pin"}>
                <div className={"mover"}>
                  <div className={"shot"}>
                    <div className={"frame"}>
                      <img data-lum={"1"} src={v.img} alt={`${v.name} design detail`} />
                    </div>
                  </div>
                </div>
                <div className={"dcard"} aria-live={"polite"}>
                  <h2 className={"dtitle"}>
                    {v.det?.t}
                  </h2>
                  <p className={"dtext"}>
                    {v.det?.p}
                  </p>
                </div>
              </div>
            </section>
            <section data-gal={v.galN} data-tone={"light"} className={"gal"} aria-label={"Product gallery"} style={{"--n": Math.max(1, v.galN)}}>
              <div className={"gpin"}>
                {(v.slides || []).map((g, i_g) => (
                  <figure key={i_g} data-slide={i_g} className={"gslide"} style={{"zIndex": i_g + 1, "--fx": g.focus, "background": v.tint}}>
                    <div className={"gmove"}>
                      <img data-lum={"1"} className={"gback"} src={g.src} alt={""} aria-hidden={"true"} />
                      <div data-frame={"1"} className={"gframe"}>
                        <img data-lum={"1"} src={g.src} alt={`${v.full}, ${g.what}`} />
                      </div>
                    </div>
                  </figure>
                ))}
                <p className={"gpill"}>{"Discover the element"}</p>
              </div>
            </section>
            <section data-after-gal={"1"} data-tone={"light"} className={"over know"} style={{"background": "#F2EFE8"}}>
              <div style={{"maxWidth": "760px", "margin": "0 auto", "padding": "22px 18px 8px"}}>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(20px,3vw,34px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginBottom": "2px"}}>
                  {"Good to know."}
                </h2>
                <details open={true} style={{"borderTop": "1px solid #CFCBC2"}}>
                  <summary style={{"cursor": "pointer", "padding": "12px 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "1.6"}}>
                    {"Description"}
                  </summary>
                  <div style={{"padding": "0 0 8px", "fontSize": "15px", "lineHeight": "1.7", "color": "#4A4945"}}>
                    {(v.story || []).map((p, i_p) => (
                      <Fragment key={i_p}>
                        <p style={{"margin": "0 0 7px"}}>
                          {p}
                        </p>
                      </Fragment>
                    ))}
                  </div>
                </details>
                <details style={{"borderTop": "1px solid #CFCBC2"}}>
                  <summary style={{"cursor": "pointer", "padding": "12px 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "1.6"}}>
                    {"Product details"}
                  </summary>
                  <div style={{"padding": "0 0 8px", "fontSize": "15px", "lineHeight": "1.7", "color": "#4A4945"}}>
                    {(v.specRows || []).map((r, i_r) => (
                      <Fragment key={i_r}>
                        <p style={{"margin": "0 0 8px"}}>
                          <strong style={{"fontWeight": "500", "color": "#141416"}}>
                            {r?.a}{":"}
                          </strong>
                          {" "}{r?.t}
                        </p>
                      </Fragment>
                    ))}
                  </div>
                </details>
                <details style={{"borderTop": "1px solid #CFCBC2"}}>
                  <summary style={{"cursor": "pointer", "padding": "12px 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "1.6"}}>
                    {"How to wear"}
                  </summary>
                  <div style={{"padding": "0 0 8px", "fontSize": "15px", "lineHeight": "1.7", "color": "#4A4945"}}>
                    <p style={{"margin": "0 0 8px"}}>
                      <strong style={{"fontWeight": "500", "color": "#141416"}}>
                        {"With a tee:"}
                      </strong>
                      {" A plain boxy or oversized tee keeps the colour pockets in focus."}
                    </p>
                    <p style={{"margin": "0 0 8px"}}>
                      <strong style={{"fontWeight": "500", "color": "#141416"}}>
                        {"With layers:"}
                      </strong>
                      {" A short jacket or overshirt that ends near the waist leaves the pockets clear."}
                    </p>
                    <p style={{"margin": "0 0 8px"}}>
                      <strong style={{"fontWeight": "500", "color": "#141416"}}>
                        {"With shoes:"}
                      </strong>
                      {" Clean sneakers. Let the cuff sit on top of the shoe."}
                    </p>
                  </div>
                </details>
                <details style={{"borderTop": "1px solid #CFCBC2"}}>
                  <summary style={{"cursor": "pointer", "padding": "12px 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "1.6"}}>
                    {"Fabric and care"}
                  </summary>
                  <div style={{"padding": "0 0 8px", "fontSize": "15px", "lineHeight": "1.7", "color": "#4A4945"}}>
                    <p style={{"margin": "0 0 8px"}}>
                      <strong style={{"fontWeight": "500", "color": "#141416"}}>
                        {"Planned fabric:"}
                      </strong>
                      {" "}{v.fabric}
                    </p>
                    <p style={{"margin": "0 0 8px"}}>
                      <strong style={{"fontWeight": "500", "color": "#141416"}}>
                        {"Wash and care:"}
                      </strong>
                      {" "}{v.care}
                    </p>
                  </div>
                </details>
                <details style={{"borderTop": "1px solid #CFCBC2"}}>
                  <summary style={{"cursor": "pointer", "padding": "12px 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "1.6"}}>
                    {"Delivery and replacement"}
                  </summary>
                  <div style={{"padding": "0 0 8px", "fontSize": "15px", "lineHeight": "1.7", "color": "#4A4945"}}>
                    <DeliveryNote />
                  </div>
                </details>
              </div>
            </section>
            <section data-tone={"light"} style={{"padding": "30px 0 40px", "background": "#F2EFE8"}}>
              <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(22px,3vw,36px)", "lineHeight": "1.18", "letterSpacing": ".04em", "padding": "0 18px 20px"}}>
                {"The other elements."}
              </h2>
              <div className={"rail"} style={{"padding": "0 18px", "scrollPadding": "0 18px"}}>
                {(v.others || []).map((x, i_x) => (
                  <Fragment key={i_x}>
                    <a href={x?.href} style={{"flex": "0 0 clamp(180px,23vw,280px)", "display": "block"}}>
                      <span style={css(`display:block;background:${x?.tint};overflow:hidden`)}>
                        <img data-lum={"1"} src={x?.img} alt={""} style={{"display": "block", "width": "100%", "aspectRatio": "4/5", "objectFit": "cover"}} />
                      </span>
                      <span style={{"display": "flex", "justifyContent": "space-between", "marginTop": "10px"}}>
                        <span style={{"fontSize": "11px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                          {x?.n}
                        </span>
                        <span style={{"fontSize": "13px"}}>
                          {x?.price}
                        </span>
                      </span>
                    </a>
                  </Fragment>
                ))}
              </div>
            </section>
            <SiteFooter bar />
          </div>
        </div>
        <div className={"toast"} role={"status"} style={css(`display:${v.toastShow}`)}>
          <span>
            {v.note}
          </span>
          <button type={"button"} className={"ib"} aria-label={"Dismiss message"} onClick={v.clearNote}>
            <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
              <path d={"M6 6l12 12M18 6 6 18"} />
            </svg>
          </button>
        </div>
        <div data-bar={"1"} className={"buybar"} role={"group"} aria-label={"Choose size and buy"}>
          <div className={"bsz"}>
            {(v.barSizes || []).map((s, i_s) => (
              <Fragment key={i_s}>
                <button type={"button"} aria-label={`Size ${s?.v}`} aria-pressed={s?.on} onClick={s?.pick} style={css(s?.style)}>
                  {s?.v}
                </button>
              </Fragment>
            ))}
          </div>
          <button type={"button"} className={"bbuy"} style={{"padding": "0 clamp(12px,3.4vw,28px)", "letterSpacing": ".08em"}} onClick={v.buyNow}>
            {"Buy now · "}{v.price}
          </button>
        </div>
        <div className={"menuwrap" + (v.menuOpen ? " on" : "")}>
          <div className={"shade"} onClick={v.closeMenu}>
            <nav className={"drawer"} aria-label={"Menu"} onClick={v.stay}>
              <div style={{"display": "flex", "justifyContent": "space-between", "alignItems": "center", "marginBottom": "12px"}}>
                <span style={{"fontWeight": "900", "fontSize": "17px", "letterSpacing": ".3em"}}>
                  {"BRHMA"}
                </span>
                <button type={"button"} className={"ib"} aria-label={"Close menu"} onClick={v.closeMenu}>
                  <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
                    <path d={"M6 6l12 12M18 6 6 18"} />
                  </svg>
                </button>
              </div>
              <a href={"/"} style={{"display": "flex", "alignItems": "center", "minHeight": "50px", "borderTop": "1px solid #CFCBC2", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                {"Home"}
              </a>
              <MenuShop D={this.props.D} current={v.k} />
              <a href={"/about"} style={{"display": "flex", "alignItems": "center", "minHeight": "50px", "borderTop": "1px solid #CFCBC2", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                {"Our story"}
              </a>
              <MenuExtras />
            </nav>
          </div>
        </div>
        <div style={css(`display:${v.guideShow}`)}>
          <div className={"shade"} onClick={v.closeGuide}>
            <div className={"modal"} role={"dialog"} aria-modal={"true"} aria-label={"Size guide"} onClick={v.stay}>
              <div style={{"display": "flex", "justifyContent": "space-between", "alignItems": "center"}}>
                <h2 style={{"margin": "0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {"Size guide"}
                </h2>
                <button type={"button"} className={"ib"} aria-label={"Close size guide"} onClick={v.closeGuide}>
                  <svg viewBox={"0 0 24 24"} aria-hidden={"true"}>
                    <path d={"M6 6l12 12M18 6 6 18"} />
                  </svg>
                </button>
              </div>
              <p style={{"margin": "6px 0 12px", "fontSize": "13px", "lineHeight": "1.7", "color": "#4A4945"}}>
                {v.isHoodie || v.isTee ? "If you are between sizes, choose the larger one." : "Standard body measurements. If you are between sizes, choose the larger one."}
              </p>
              {v.isHoodie || v.isTee ? (
                <p style={{"margin": "0", "fontSize": "14px", "lineHeight": "1.8"}}>
                  {v.isTee ? "This tee is cut boxy, with dropped shoulders, short wide sleeves and the hem at the hip. Choose your usual size for the intended roomy fit, or one size down for a closer one. A full chest and length chart is added once the sample is measured." : "This hoodie is cut boxy, with a dropped shoulder, a wide sleeve and the hem at the hip. Choose your usual size for the intended roomy fit, or one size down for a closer one. A full chest and length chart is added once the sample is measured."}
                </p>
              ) : (
              <table style={{"width": "100%", "borderCollapse": "collapse", "fontSize": "13px", "lineHeight": "1.7"}}>
                  <thead>
                    <tr>
                      <th scope={"col"} style={{"textAlign": "left", "padding": "8px 6px", "fontWeight": "500"}}>
                        {"Size"}
                      </th>
                      <th scope={"col"} style={{"textAlign": "left", "padding": "8px 6px", "fontWeight": "500"}}>
                        {"Waist"}
                      </th>
                      <th scope={"col"} style={{"textAlign": "left", "padding": "8px 6px", "fontWeight": "500"}}>
                        {"Hip"}
                      </th>
                      <th scope={"col"} style={{"textAlign": "left", "padding": "8px 6px", "fontWeight": "500"}}>
                        {"Inseam"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope={"row"} style={{"textAlign": "left", "padding": "11px 6px", "borderTop": "1px solid #CFCBC2", "fontWeight": "500"}}>
                        {"30"}
                      </th>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"30 in"}
                        <br />
                        {"76 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"38 in"}
                        <br />
                        {"97 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"30 in"}
                        <br />
                        {"76 cm"}
                      </td>
                    </tr>
                    <tr>
                      <th scope={"row"} style={{"textAlign": "left", "padding": "11px 6px", "borderTop": "1px solid #CFCBC2", "fontWeight": "500"}}>
                        {"32"}
                      </th>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"32 in"}
                        <br />
                        {"81 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"40 in"}
                        <br />
                        {"102 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"32 in"}
                        <br />
                        {"81 cm"}
                      </td>
                    </tr>
                    <tr>
                      <th scope={"row"} style={{"textAlign": "left", "padding": "11px 6px", "borderTop": "1px solid #CFCBC2", "fontWeight": "500"}}>
                        {"34"}
                      </th>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"34 in"}
                        <br />
                        {"86 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"42 in"}
                        <br />
                        {"107 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"32 in"}
                        <br />
                        {"81 cm"}
                      </td>
                    </tr>
                    <tr>
                      <th scope={"row"} style={{"textAlign": "left", "padding": "11px 6px", "borderTop": "1px solid #CFCBC2", "fontWeight": "500"}}>
                        {"36"}
                      </th>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"36 in"}
                        <br />
                        {"91 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"44 in"}
                        <br />
                        {"112 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"34 in"}
                        <br />
                        {"86 cm"}
                      </td>
                    </tr>
                    <tr>
                      <th scope={"row"} style={{"textAlign": "left", "padding": "11px 6px", "borderTop": "1px solid #CFCBC2", "fontWeight": "500"}}>
                        {"38"}
                      </th>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"38 in"}
                        <br />
                        {"97 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"46 in"}
                        <br />
                        {"117 cm"}
                      </td>
                      <td style={{"padding": "11px 6px", "borderTop": "1px solid #CFCBC2"}}>
                        {"34 in"}
                        <br />
                        {"86 cm"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
              <p style={{"margin": "12px 0 0", "fontSize": "12px", "lineHeight": "1.6", "color": "#4A4945"}}>
                {"Reference chart. Final fit will be confirmed on our sample."}
              </p>
              <p style={{"margin": "16px 0 6px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                {"How to measure"}
              </p>
              <ol style={{"margin": "0", "paddingLeft": "18px", "fontSize": "13px", "lineHeight": "1.9", "color": "#4A4945"}}>
                <li>
                  {"Waist: around where you wear your trousers."}
                </li>
                <li>
                  {"Hip: around the fullest part."}
                </li>
                <li>
                  {"Inseam: from the crotch to the ankle, along the inside leg."}
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
      </div>
    );
  }
}
