'use client';
// Generated from the approved BRHMA page designs. Content arrives as props from the database.
import { Component, Fragment } from 'react';
import { SiteFooter, MenuExtras } from '@/components/store/FooterLinks';
import { css } from '@/components/pages/css';
import { lines } from '@/components/pages/text';
import { lumAt } from '@/components/pages/lum';
import { PLAIN_GRID } from '@/lib/page-product';
import MenuShop from '@/components/pages/MenuShop';
import './site.css';

// A moving line: the words, spaced wide around each dot, written twice so the band stays full.
const GAP = '\u00a0 \u00b7 \u00a0';
const loop = (value) => (String(value || '').split('\u00b7').map((w) => w.trim()).filter(Boolean).join(GAP) + GAP).repeat(2);

export default class HomePage extends Component {
state = { i: 0, dj: 0, ti: 0, menu: false, note: '' };
root(e) { return e.currentTarget.closest('[data-app]').querySelector('[data-scroller]'); }
clamp(v) { return Math.max(0, Math.min(1, v)); }
frameAt(K, p) {
  const pos = this.clamp(p) * (K.length - 1); const k = Math.min(K.length - 2, Math.floor(pos));
  let f = this.clamp((pos - k - 0.1) / 0.8); f = f * f * (3 - 2 * f);
  const m = (n) => K[k][n] + (K[k + 1][n] - K[k][n]) * f;
  return { x: m(0), y: m(1), s: m(2), j: Math.round(pos) };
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
  set('--zs', z.s.toFixed(3)); set('--zx', ((0.5 - z.x) * 100).toFixed(2) + '%'); set('--zy', ((0.5 - z.y) * 100).toFixed(2) + '%');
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
go(e, sel, step) { const r = this.root(e); const s = r.querySelector(sel); r.scrollTo({ top: s.offsetTop + (step || 0) * r.clientHeight, behavior: 'smooth' }); }
slide(e, dir) { const r = e.currentTarget.closest('[data-railbox]').querySelector('[data-rail]'); r.scrollBy({ left: dir * (r.firstElementChild.offsetWidth + 16), behavior: 'smooth' }); }
move(r, K, G) {
  const calm = this.isCalm(); const z = {};
  z.hero = this.heroDrop(r, r.querySelector('[data-stage="hero"]'));
  this.scaleText(r, calm); this.tone(r, z, G);
  this.settle(r, z, G);
  const h = r.clientHeight || 1;
  // Three scrolls of five elements: hoodies (state i), t-shirts (state ti) and cargos (state dj).
  r.querySelectorAll('[data-pin="five"]').forEach((pin) => {
    const len = this.props.D.filter((x) => x.kind === pin.dataset.kind).length;
    const at = Math.max(0, Math.min(len - 1, Math.round((r.scrollTop - pin.offsetTop) / h)));
    const key = { hoodie: 'i', tee: 'ti', jogger: 'dj' }[pin.dataset.kind];
    if (at !== this.state[key]) this.setState({ [key]: at });
  });
  if (!calm) this.par(r);
}
renderVals() {
const D = this.props.D;
const K = {};
const G = { hero: PLAIN_GRID };
const ease = 'cubic-bezier(.22,.7,.2,1)'; const fade = 'linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent)';
const first = D[0];
// One pinned scroll per line (hoodies, t-shirts, cargos), each walking through its five elements.
const LINE = { hoodie: ['hoodie', ' hoodie', 'i'], tee: ['tee', ' tee', 'ti'], jogger: ['cargo', ' cargo joggers', 'dj'] };
const five = (kind) => {
  const list = D.filter((x) => x.kind === kind);
  const i = Math.min(this.state[LINE[kind][2]], list.length - 1); const d = list[i];
  return {
    kind, list, i, fiveH: list.length * 100 + 'vh', price: d.priceText, stageStyle: 'background:' + d.tint + ';transition:background .7s ease',
    cur: { n: d.short, label: LINE[kind][0], meta: d.el + ' · ' + d.hi, line: d.line, story: d.intro, count: d.no + ' / ' + String(list.length).padStart(2, '0'), href: '/products/' + d.k },
    items: list.map((x, n) => ({ img: x.img, alt: x.full + ' worn by a model', hidden: n !== i, on: n === i, label: 'Show ' + x.short + LINE[kind][1],
      imgStyle: 'position:absolute;top:0;left:50%;height:100%;aspect-ratio:4/5;max-width:none;-webkit-mask-image:' + fade + ';mask-image:' + fade + ';transition:opacity .7s ease,transform 1.1s ' + ease + ';opacity:' + (n === i ? 1 : 0) + ';transform:translateX(-50%) scale(' + (n === i ? 1 : 1.12) + ')',
      bar: 'display:block;height:2px;margin:0 6px 0 0;background:' + (n === i ? '#141416' : 'rgba(20,20,22,.22)'),
      jump: (e) => this.go(e, '[data-pin="five"][data-kind="' + kind + '"]', n) })),
  };
};
const rail = (kind) => D.filter((x) => x.kind === kind).map((x) => ({ href: '/products/' + x.k, tint: x.tint, img: x.img, alt: x.full + ' worn by a model', n: x.short, price: x.priceText, sub: x.el + '. ' + x.line }));
const firstOf = (kind) => D.find((x) => x.kind === kind) || first;
const COLL = { hoodie: '/collections/hoodies', tee: '/collections/t-shirts', jogger: '/collections/cargos' };
const tile = (kind) => { const x = firstOf(kind); const low = Math.min(...D.filter((y) => y.kind === kind).map((y) => y.price)); return { href: COLL[kind], tint: x.tint, price: 'From ' + (D.find((y) => y.kind === kind && y.price === low) || x).priceText }; };
return {
...this.menuVals(), bag: this.props.cartCount,
showBag: () => this.props.actions.openBag(),
fives: ['jogger', 'tee', 'hoodie'].filter((k) => D.some((x) => x.kind === k)).map(five),
rails: ['jogger', 'tee', 'hoodie'].filter((k) => D.some((x) => x.kind === k)).map((kind) => ({ kind, items: rail(kind) })),
tiles: { hoodie: tile('hoodie'), tee: tile('tee'), jogger: tile('jogger') },
shots: this.props.shots,
onScroll: (e) => this.move(e.currentTarget, K, G),
prev: (e) => this.slide(e, -1), next: (e) => this.slide(e, 1),
cur: { first: '/products/' + first.k },
};
}
componentWillUnmount() { (this.timers || []).forEach(clearTimeout); }
componentDidMount() { requestAnimationFrame(() => this.el?.querySelector('[data-scroller]')?.dispatchEvent(new Event('scroll'))); }
  render() {
    const v = this.renderVals();
    const t = this.props.t;
    const S = {
      hero: (
        <section data-stage={"hero"} className={"hero hhome"} style={css(`background:${t.hero_tint}`)}>
          <div className={"pin"}>
            <div className={"mover"}>
              {/* A soft copy fills any space beside or above the photo, so the whole person stays in view. */}
              <picture>
                {t.hero_phone && <source media={"(max-aspect-ratio: 1/1)"} srcSet={t.hero_phone} />}
                <img className={"hback"} src={t.hero_desktop} alt={""} aria-hidden={"true"} />
              </picture>
              <div className={t.hero_caption ? "hshot capped" : "hshot"}>
                <picture>
                  {t.hero_phone && <source media={"(max-aspect-ratio: 1/1)"} srcSet={t.hero_phone} />}
                  <img data-lum={"1"} className={"himg"} src={t.hero_desktop} alt={t.hero_alt} fetchPriority={"high"} />
                </picture>
              </div>
              {t.hero_mark && (
                <div className={"mark"} aria-hidden={"true"}>
                  <span className={"w1"} style={{"display": "block", "whiteSpace": "nowrap", "textTransform": "uppercase", "fontWeight": "900", "fontSize": "min(25vw,300px)", "lineHeight": "1", "letterSpacing": "-.02em"}}>
                    {t.hero_mark_en}
                  </span>
                  <span lang={"hi"} className={"w2"} style={{"display": "block", "fontSize": "min(10vw,100px)", "fontWeight": "500", "lineHeight": "1.5"}}>
                    {t.hero_mark_hi}
                  </span>
                </div>
              )}
            </div>
            {t.hero_caption && (
            <div className={"cap"}>
              <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                {t.hero_eyebrow}
              </p>
              <h1 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(19px,2.8vw,32px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "4px"}}>
                {t.hero_title}
              </h1>
              <p lang={"hi"} style={{"margin": "2px 0 0", "fontSize": "15px", "lineHeight": "1.6", "color": "#4A4945"}}>
                {t.hero_hindi}
              </p>
            </div>
            )}
          </div>
        </section>
      ),
      scale: (
        <section data-scale={"1"} data-tone={"dark"} className={"scale over"}>
          <div className={"pin"}>
            <span className={"ghost"} lang={"hi"} aria-hidden={"true"}>
              {t.scale_ghost}
            </span>
            <div className={"layer l0"}>
              <div className={"up0"}>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,7.4vw,108px)", "lineHeight": "1.18", "letterSpacing": ".04em"}}>
                  {lines(t.scale_title)}
                </h2>
                <p lang={"hi"} style={{"margin": "22px 0 0", "fontSize": "clamp(21px,3.4vw,44px)", "lineHeight": "1.6", "color": "#B9B6AE"}}>
                  {t.scale_title_hi}
                </p>
              </div>
            </div>
            <div className={"layer l1"}>
              <div className={"up1"}>
                <h2 style={{"margin": "0", "fontWeight": "900", "textTransform": "uppercase", "fontSize": "clamp(60px,15vw,220px)", "lineHeight": "1.05", "letterSpacing": "-.01em"}}>
                  {t.scale_drop}
                </h2>
                <p style={{"margin": "14px 0 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                  {t.scale_drop_sub}
                </p>
              </div>
            </div>
            <div className={"layer l2"}>
              <div className={"up2"}>
                <p lang={"hi"} style={{"margin": "0", "fontWeight": "500", "fontSize": "clamp(62px,15vw,220px)", "lineHeight": "1.5"}}>
                  {t.scale_hi}
                </p>
                <p style={{"margin": "6px 0 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                  {t.scale_list}
                </p>
              </div>
            </div>
          </div>
        </section>
      ),
      tatva: (
        <div data-tone={"light"} aria-label={t.tatva_en} style={{"overflow": "hidden", "background": "#E9E7E3", "color": "#141416", "padding": "22px 0"}}>
          <div aria-hidden={"true"} className={"slide"} data-mx={"420"} style={{"marginLeft": "-25vw", "fontSize": "clamp(34px,6vw,84px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".06em", "lineHeight": "1.35"}}>
            {loop(t.tatva_en)}
          </div>
          <div aria-hidden={"true"} lang={"hi"} className={"slide"} data-mx={"-420"} style={{"marginLeft": "-55vw", "fontSize": "clamp(54px,10vw,140px)", "fontWeight": "200", "lineHeight": "1.5"}}>
            {loop(t.tatva_hi)}
          </div>
        </div>
      ),
      pair: (
        <section data-tone={"light"} data-sec={"pair"} style={{"background": "#F2EFE8", "padding": "56px 18px 48px"}}>
          <div style={{"maxWidth": "1100px", "margin": "0 auto"}}>
            <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
              {t.pair_eyebrow}
            </p>
            <h2 style={{"margin": "10px 0 0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(28px,5vw,64px)", "lineHeight": "1.18", "letterSpacing": ".04em"}}>
              {lines(t.pair_title)}
            </h2>
            <div style={{"display": "grid", "gridTemplateColumns": "repeat(auto-fit,minmax(min(100%,300px),1fr))", "gap": "14px", "marginTop": "26px"}}>
              {[['jogger', t.pair_cargo_label, t.pair_cargo_text, t.pair_cargo_button, t.pair_cargo_photo, t.pair_cargo_photo_alt], ['tee', t.pair_tee_label, t.pair_tee_text, t.pair_tee_button, t.pair_tee_photo, t.pair_tee_photo_alt], ['hoodie', t.pair_hoodie_label, t.pair_hoodie_text, t.pair_hoodie_button, t.pair_hoodie_photo, t.pair_hoodie_photo_alt]].filter(([kind]) => v.tiles[kind] && v.fives.some((f) => f.kind === kind)).map(([kind, label, text, button, photo, alt]) => (
                <a key={kind} href={v.tiles[kind].href} data-frame={"1"} style={{"position": "relative", "display": "block", "overflow": "hidden", "borderRadius": "20px", "background": v.tiles[kind].tint, "color": "#F2EFE8", "aspectRatio": "4/5"}}>
                  <img data-lum={"1"} src={photo} alt={alt} loading={"lazy"} style={{"position": "absolute", "inset": "0", "width": "100%", "height": "100%", "objectFit": "cover", "objectPosition": "50% 30%"}} />
                  <span aria-hidden={"true"} style={{"position": "absolute", "inset": "0", "background": "linear-gradient(180deg,rgba(20,20,22,0) 45%,rgba(20,20,22,.78))"}} />
                  <span style={{"position": "absolute", "left": "20px", "right": "20px", "bottom": "20px", "display": "block"}}>
                    <span style={{"display": "block", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(30px,4.4vw,52px)", "lineHeight": "1.1", "letterSpacing": ".04em"}}>
                      {label}
                    </span>
                    <span style={{"display": "block", "marginTop": "6px", "fontSize": "14px", "lineHeight": "1.6", "color": "#E4E1D8"}}>
                      {text}{" "}<b style={{"fontWeight": "500", "color": "#F2EFE8", "whiteSpace": "nowrap"}}>{v.tiles[kind].price}</b>
                    </span>
                    <span style={{"display": "inline-flex", "alignItems": "center", "justifyContent": "center", "marginTop": "14px", "minHeight": "46px", "padding": "0 28px", "borderRadius": "99px", "background": "#F2EFE8", "color": "#141416", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                      {button}
                    </span>
                  </span>
                </a>
              ))}
            </div>
            <p style={{"margin": "20px 0 0", "maxWidth": "620px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
              {t.pair_combo}
            </p>
          </div>
        </section>
      ),
      five: (
        <>
          {(v.fives || []).map((f) => (
        <section key={f.kind} data-pin={"five"} data-kind={f.kind} data-tone={"light"} style={css(`height:${f.fiveH}`)}>
          <div className={"stage vh"} style={css(f.stageStyle)}>
            <div className={"copy"}>
              <p style={{"margin": "0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                {f.kind === 'hoodie' ? t.five_hoodie_label : f.kind === 'tee' ? t.five_tee_label : t.five_cargo_label}{" · "}{f.cur?.count}
              </p>
              <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(32px,4.4vw,64px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "8px"}}>
                {f.cur?.n}
              </h2>
              <p style={{"margin": "4px 0 0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                {f.cur?.meta}
              </p>
              <p style={{"margin": "12px 0 0", "maxWidth": "400px", "fontSize": "clamp(17px,1.9vw,24px)", "lineHeight": "1.5"}}>
                {f.cur?.line}
              </p>
              <p className={"hide-s"} style={{"margin": "12px 0 0", "maxWidth": "400px", "fontSize": "14px", "lineHeight": "1.9", "color": "#4A4945"}}>
                {f.cur?.story}
              </p>
              <div style={{"display": "flex", "flexWrap": "wrap", "alignItems": "center", "gap": "10px 20px", "marginTop": "16px"}}>
                <a href={f.cur?.href} style={{"display": "inline-flex", "alignItems": "center", "justifyContent": "center", "minHeight": "52px", "padding": "0 34px", "borderRadius": "99px", "background": "#141416", "color": "#F2EFE8", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {t.five_button}
                </a>
                <span style={{"fontSize": "15px"}}>
                  {f.price}
                </span>
              </div>
              <div style={{"display": "flex", "gap": "2px", "marginTop": "12px", "marginBottom": "62px"}}>
                {(f.items || []).map((it, i_it) => (
                  <Fragment key={i_it}>
                    <button type={"button"} aria-label={it?.label} aria-pressed={it?.on} onClick={it?.jump} style={{"width": "48px", "height": "44px", "padding": "0", "background": "none", "border": "0"}}>
                      <span style={css(it?.bar)} />
                    </button>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className={"visual"}>
              {(f.items || []).map((it, i_it) => (
                <Fragment key={i_it}>
                  <img data-lum={"1"} src={it?.img} alt={it?.alt} aria-hidden={it?.hidden} style={css(it?.imgStyle)} />
                </Fragment>
              ))}
            </div>
          </div>
        </section>
      
          ))}
        </>
      ),
      gallery: (
        <section data-tone={"light"} aria-label={"Photo gallery"} className={"shots"}>
          {[0, 1].map((side) => (
            <div key={side} className={"col"} data-par={side ? "46" : "-46"}>
              {(v.shots || []).filter((_, n) => n % 2 === side).map((g, i_g) => (
                <div key={i_g} data-frame={"1"} className={"par"} style={{"background": g.tint}}>
                  <img data-lum={"1"} data-par={side ? "-20" : "20"} src={g.img} alt={g.alt} loading={"lazy"} style={{"objectPosition": `${Math.round(g.focus * 100)}% 50%`}} />
                </div>
              ))}
            </div>
          ))}
        </section>
      ),
      rail: (
        <section data-sec={"rail"} data-tone={"light"} style={{"boxSizing": "border-box", "padding": "48px 0 24px", "background": "#E9E7E3"}}>
          <h2 style={{"margin": "0", "padding": "0 18px 6px", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(24px,3.4vw,44px)", "lineHeight": "1.18", "letterSpacing": ".04em"}}>
            {t.rail_title}
          </h2>
          {(v.rails || []).map((rl) => (
            <div key={rl.kind} data-railbox={"1"} style={{"padding": "18px 0 22px"}}>
              <div style={{"display": "flex", "flexWrap": "wrap", "justifyContent": "space-between", "alignItems": "flex-end", "gap": "8px", "padding": "0 18px 14px"}}>
                <h3 style={{"margin": "0", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                  {rl.kind === 'hoodie' ? t.rail_hoodies : rl.kind === 'tee' ? t.rail_tees : t.rail_cargos}
                </h3>
                <div style={{"display": "flex", "gap": "24px"}}>
                  <button type={"button"} onClick={v.prev} style={{"minHeight": "44px", "padding": "0", "background": "none", "border": "0", "color": "inherit", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {"← Previous"}
                  </button>
                  <button type={"button"} onClick={v.next} style={{"minHeight": "44px", "padding": "0", "background": "none", "border": "0", "color": "inherit", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {"Next →"}
                  </button>
                </div>
              </div>
              <div className={"rail"} data-rail={"1"} style={{"padding": "0 18px", "scrollPadding": "0 18px"}}>
                {(rl.items || []).map((x, i_x) => (
                  <Fragment key={i_x}>
                    <a href={x?.href} style={{"flex": "0 0 clamp(230px,30vw,380px)", "display": "block"}}>
                      <span data-frame={"1"} className={"par"} style={css(`display:block;background:${x?.tint}`)}>
                        <img data-lum={"1"} data-par={"30"} src={x?.img} alt={x?.alt} loading={"lazy"} style={{"display": "block", "width": "100%", "aspectRatio": "4/5", "objectFit": "cover"}} />
                      </span>
                      <span style={{"display": "flex", "justifyContent": "space-between", "gap": "12px", "marginTop": "12px"}}>
                        <span style={{"fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                          {x?.n}
                        </span>
                        <span style={{"fontSize": "14px"}}>
                          {x?.price}
                        </span>
                      </span>
                      <span style={{"display": "block", "marginTop": "2px", "fontSize": "14px", "color": "#4A4945"}}>
                        {x?.sub}
                      </span>
                    </a>
                  </Fragment>
                ))}
              </div>
            </div>
          ))}
        </section>
      ),
      fit: (
        <section data-tone={"light"} style={{"padding": "56px 18px", "maxWidth": "1040px", "margin": "0 auto"}}>
          <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(24px,3.4vw,44px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginBottom": "24px"}}>
            {lines(t.fit_title)}
          </h2>
          <div style={{"display": "flex", "flexWrap": "wrap", "gap": "4px 40px", "padding": "20px 0", "borderTop": "1px solid #CFCBC2"}}>
            <h3 style={{"margin": "0", "flex": "0 0 200px", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "2"}}>
              {t.fit1_label}
            </h3>
            <p style={{"margin": "0", "flex": "1 1 280px", "fontSize": "16px", "lineHeight": "1.75"}}>
              {lines(t.fit1_text)}
            </p>
          </div>
          <div style={{"display": "flex", "flexWrap": "wrap", "gap": "4px 40px", "padding": "20px 0", "borderTop": "1px solid #CFCBC2"}}>
            <h3 style={{"margin": "0", "flex": "0 0 200px", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "2"}}>
              {t.fit2_label}
            </h3>
            <p style={{"margin": "0", "flex": "1 1 280px", "fontSize": "16px", "lineHeight": "1.75"}}>
              {lines(t.fit2_text)}
            </p>
          </div>
          <div style={{"display": "flex", "flexWrap": "wrap", "gap": "4px 40px", "padding": "20px 0", "borderTop": "1px solid #CFCBC2"}}>
            <h3 style={{"margin": "0", "flex": "0 0 200px", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "lineHeight": "2"}}>
              {t.fit3_label}
            </h3>
            <p style={{"margin": "0", "flex": "1 1 280px", "fontSize": "16px", "lineHeight": "1.75"}}>
              {lines(t.fit3_text)}
            </p>
          </div>
        </section>
      ),
      closing: (
        <section data-tone={"light"} style={{"background": "#E9E7E3", "padding": "76px 18px", "textAlign": "center", "overflow": "hidden"}}>
          <div className={"drift"} data-par={"60"}>
            <p style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(28px,5.6vw,76px)", "lineHeight": "1.18", "letterSpacing": ".04em"}}>
              {t.closing_title}
            </p>
          </div>
          <div style={{"marginTop": "28px"}}>
            <a href={v.cur?.first} style={{"display": "inline-flex", "alignItems": "center", "justifyContent": "center", "minHeight": "52px", "padding": "0 34px", "borderRadius": "99px", "background": "#141416", "color": "#F2EFE8", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
              {t.closing_button}
            </a>
          </div>
        </section>
      ),
      footer: (
        <SiteFooter />
      )
    };
    // Hero stays first and the footer last; the rest follows Admin > Home sections.
    const order = ['hero', ...(this.props.blockOrder || ["scale", "tatva", "five", "gallery", "rail", "fit", "closing"]).filter((k) => S[k] && k !== 'hero' && k !== 'footer'), 'footer'];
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
            {order.map((k) => <Fragment key={k}>{S[k]}</Fragment>)}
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
              <MenuShop D={this.props.D} current={null} />
              <a href={"/about"} style={{"display": "flex", "alignItems": "center", "minHeight": "50px", "borderTop": "1px solid #CFCBC2", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                {"Our story"}
              </a>
              <MenuExtras />
            </nav>
          </div>
        </div>
      </div>
      </div>
    );
  }
}
