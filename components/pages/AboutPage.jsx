'use client';
// Generated from the approved BRHMA page designs. Content arrives as props from the database.
import { Component, Fragment } from 'react';
import { SiteFooter, MenuExtras } from '@/components/store/FooterLinks';
import { css } from '@/components/pages/css';
import { lines } from '@/components/pages/text';
import MenuShop from '@/components/pages/MenuShop';
import './site.css';

const PagePhoto = ({ src, alt }) => (src ? <figure data-tone={"light"} className={"story-photo"}><img src={src} alt={alt} loading={"lazy"} /></figure> : null);

export default class AboutPage extends Component {
state = { menu: false, note: '' };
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
tone(r, z, G) {
  const app = r.closest('[data-app]'); const head = app.querySelector('[data-header]'); if (!head) return;
  const R = r.getBoundingClientRect(); const W = r.clientWidth || 1; const h = r.clientHeight || 1;
  const nodes = Array.from(r.querySelectorAll('[data-tone],[data-stage]'));
  const at = (sy) => {
    let sec = null;
    nodes.forEach((n) => { const b = n.getBoundingClientRect(); if (b.top <= R.top + sy && b.bottom > R.top + sy) sec = n; });
    const name = sec ? sec.getAttribute('data-stage') : 'hero';
    const dark = (sx) => {
      if (!name) return sec.getAttribute('data-tone') === 'dark';
      const v0 = z[name]; if (!v0) return false;
      const u = v0.x + (sx - W / 2 - v0.ox) / (h * 0.8 * v0.s); const v = v0.y + (sy - h / 2 - v0.ty) / (h * v0.s);
      if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
      return G[name][Math.floor(v * 35) * 28 + Math.floor(u * 28)] === '0';
    };
    return { name: name, vote: (xs) => xs.filter(dark).length * 2 > xs.length };
  };
  const top = at(28);
  const paint = (key, xs) => head.style.setProperty(key, top.vote(xs.map((x) => W / 2 + x)) ? '#FFFFFF' : '#141416');
  paint('--l', [-96, -80, -64]); paint('--c', [-36, -18, 0, 18, 36]); paint('--r', [76, 88, 100]);
  const mid = top.vote([-90, -30, 0, 30, 90].map((x) => W / 2 + x)); const alpha = top.name ? 0.1 : 0.5;
  head.style.setProperty('--bg', mid ? 'rgba(20,20,22,' + alpha + ')' : 'rgba(245,242,236,' + alpha + ')');
  head.style.setProperty('--blur', top.name ? '5px' : '14px');
  const bar = app.querySelector('[data-bar]'); if (!bar) return;
  const bw = Math.min(560, W - 20);
  const low = at(h - 42).vote([-0.42, -0.2, 0, 0.2, 0.42].map((x) => W / 2 + x * bw));
  bar.style.setProperty('--bc', low ? '#FFFFFF' : '#141416');
  bar.style.setProperty('--bi', low ? '#141416' : '#FFFFFF');
  bar.style.setProperty('--bb', low ? 'rgba(20,20,22,.36)' : 'rgba(245,242,236,.44)');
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
move(r) {
  const calm = this.isCalm(); const h = r.clientHeight || 1;
  r.querySelectorAll('[data-prog]').forEach((n) => {
    const p = calm ? 1 : this.clamp((r.scrollTop - n.offsetTop) / Math.max(1, n.offsetHeight - h));
    n.style.setProperty('--p', p.toFixed(3)); n.style.setProperty('--a', this.clamp(p / 0.55).toFixed(3)); n.style.setProperty('--b', this.clamp((p - 0.5) / 0.28).toFixed(3));
  });
  this.tone(r, {}, {}); if (!calm) this.par(r);
}
renderVals() {
return { ...this.menuVals(), bag: this.props.cartCount, showBag: () => this.props.actions.openBag(),
onScroll: (e) => this.move(e.currentTarget) };
}
componentDidMount() { requestAnimationFrame(() => this.el?.querySelector('[data-scroller]')?.dispatchEvent(new Event('scroll'))); }
  render() {
    const v = this.renderVals();
    const t = this.props.t;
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
            <section data-prog={"1"} data-tone={"dark"} className={"ov"}>
              <div className={"pin"}>
                <div className={"halo"} aria-hidden={"true"} />
                <div style={{"position": "absolute", "inset": "0", "display": "flex", "flexDirection": "column", "justifyContent": "center", "alignItems": "center", "textAlign": "center", "padding": "0 16px"}}>
                  <p style={{"margin": "0 0 20px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                    {t.intro_eyebrow}
                  </p>
                  <h1 className={"wm"} aria-label={"BRHMA"} style={{"margin": "0", "transform": "scale(calc(.94 + var(--p,0) * .12))"}}>
                    <span style={{"--dy": "-27vh"}}>
                      {"B"}
                    </span>
                    <span style={{"--dy": "19vh"}}>
                      {"R"}
                    </span>
                    <span style={{"--dy": "-12vh"}}>
                      {"H"}
                    </span>
                    <span style={{"--dy": "25vh"}}>
                      {"M"}
                    </span>
                    <span style={{"--dy": "-21vh"}}>
                      {"A"}
                    </span>
                  </h1>
                  <div style={{"opacity": "var(--b,0)", "transform": "translate3d(0,calc((1 - var(--b,0)) * 34px),0)"}}>
                    <p style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(19px,3vw,34px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "24px"}}>
                      {lines(t.intro_title)}
                    </p>
                    <p lang={"hi"} style={{"margin": "10px 0 0", "fontSize": "18px", "lineHeight": "1.7", "color": "#B9B6AE"}}>
                      {t.intro_hindi}
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <section data-prog={"1"} data-tone={"light"} className={"lit"} style={{"background": "#F2EFE8"}}>
              <div className={"pin"} style={{"display": "flex", "flexDirection": "column", "justifyContent": "center", "boxSizing": "border-box", "padding": "60px 24px 30px"}}>
                <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                    {t.name_eyebrow}
                  </p>
                  <p style={{"margin": "20px 0 0", "fontSize": "clamp(26px,4.6vw,56px)", "fontWeight": "300", "lineHeight": "1.5"}}>
                    {t.name_text.split(/\s+/).filter(Boolean).map((word, n, all) => (
                      <Fragment key={n}>
                        <span style={{"opacity": `clamp(.13,calc(var(--p,0) * ${all.length + 4} - ${n} + 1),1)`}}>{word}</span>{" "}
                      </Fragment>
                    ))}
                  </p>
                </div>
              </div>
            </section>
            <PagePhoto src={t.photo1} alt={t.photo1_alt} />
            <div>
              <div data-tone={"dark"} className={"card"} style={{"background": "#141416", "color": "#F2EFE8"}}>
                <span className={"wm2"} lang={"hi"} aria-hidden={"true"}>
                  {t.e1_hindi}
                </span>
                <div style={{"position": "relative", "width": "100%", "maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                    {t.e1_eyebrow}
                  </p>
                  <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                    {t.e1_title}
                  </h2>
                  <p lang={"hi"} style={{"margin": "12px 0 0", "fontSize": "24px", "lineHeight": "1.6", "color": "#B9B6AE"}}>
                    {t.e1_hindi}
                  </p>
                  <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                    {lines(t.e1_text)}
                  </p>
                </div>
              </div>
              <div data-tone={"light"} className={"card"} style={{"background": "#E9E7E3", "color": "#141416"}}>
                <span className={"wm2"} lang={"hi"} aria-hidden={"true"}>
                  {t.e2_hindi}
                </span>
                <div style={{"position": "relative", "width": "100%", "maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                    {t.e2_eyebrow}
                  </p>
                  <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                    {t.e2_title}
                  </h2>
                  <p lang={"hi"} style={{"margin": "12px 0 0", "fontSize": "24px", "lineHeight": "1.6", "color": "#4A4945"}}>
                    {t.e2_hindi}
                  </p>
                  <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                    {lines(t.e2_text)}
                  </p>
                </div>
              </div>
              <div data-tone={"light"} className={"card"} style={{"background": "#F2EFE8", "color": "#141416"}}>
                <span className={"wm2"} lang={"hi"} aria-hidden={"true"}>
                  {t.e3_hindi}
                </span>
                <div style={{"position": "relative", "width": "100%", "maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                    {t.e3_eyebrow}
                  </p>
                  <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                    {t.e3_title}
                  </h2>
                  <p lang={"hi"} style={{"margin": "12px 0 0", "fontSize": "24px", "lineHeight": "1.6", "color": "#4A4945"}}>
                    {t.e3_hindi}
                  </p>
                  <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                    {lines(t.e3_text)}
                  </p>
                </div>
              </div>
            </div>
            <PagePhoto src={t.photo2} alt={t.photo2_alt} />
            <section data-tone={"dark"} style={{"overflow": "hidden", "background": "#141416", "color": "#F2EFE8", "padding": "90px 0"}}>
              <div aria-hidden={"true"} className={"slide"} data-mx={"300"} style={{"marginLeft": "-30vw", "whiteSpace": "nowrap", "fontSize": "clamp(54px,12vw,170px)", "fontWeight": "900", "textTransform": "uppercase", "lineHeight": "1.2"}}>
                {t.focus_line1}
              </div>
              <div style={{"maxWidth": "820px", "margin": "0 auto", "padding": "46px 24px"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                  {t.focus_eyebrow}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {lines(t.focus_title)}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {lines(t.focus_text)}
                </p>
              </div>
              <div aria-hidden={"true"} className={"slide"} data-mx={"-300"} style={{"marginLeft": "-60vw", "whiteSpace": "nowrap", "fontSize": "clamp(54px,12vw,170px)", "fontWeight": "200", "textTransform": "uppercase", "lineHeight": "1.2"}}>
                {t.focus_line2}
              </div>
            </section>
            <section data-tone={"light"} style={{"position": "relative", "overflow": "hidden", "background": "#F2EFE8", "padding": "96px 24px"}}>
              <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                  {t.release_eyebrow}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {lines(t.release_title)}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {lines(t.release_text)}
                </p>
                <div style={{"marginTop": "46px"}}>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "24px 0", "overflow": "hidden"}}>
                    <span className={"drift"} data-par={"26"} style={{"flex": "0 0 70px", "fontSize": "48px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"I"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.r1_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.r1_b)}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "24px 0", "overflow": "hidden"}}>
                    <span className={"drift"} data-par={"26"} style={{"flex": "0 0 70px", "fontSize": "48px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"II"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.r2_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.r2_b)}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "24px 0", "overflow": "hidden"}}>
                    <span className={"drift"} data-par={"26"} style={{"flex": "0 0 70px", "fontSize": "48px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"III"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.r3_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.r3_b)}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </section>
            <section data-tone={"light"} style={{"background": "#E9E7E3", "padding": "96px 24px"}}>
              <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                  {t.make_eyebrow}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {lines(t.make_title)}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {lines(t.make_text)}
                </p>
                <div style={{"marginTop": "40px"}}>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0", "overflow": "hidden"}}>
                    <span style={{"flex": "0 0 70px", "fontSize": "34px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"01"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.m1_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.m1_b)}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0", "overflow": "hidden"}}>
                    <span style={{"flex": "0 0 70px", "fontSize": "34px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"02"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.m2_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.m2_b)}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0", "overflow": "hidden"}}>
                    <span style={{"flex": "0 0 70px", "fontSize": "34px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"03"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.m3_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.m3_b)}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0", "overflow": "hidden"}}>
                    <span style={{"flex": "0 0 70px", "fontSize": "34px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"04"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {t.m4_a}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {lines(t.m4_b)}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </section>
            <PagePhoto src={t.photo3} alt={t.photo3_alt} />
            <section data-prog={"1"} data-tone={"light"} className={"hz"} style={{"background": "#E9E7E3"}}>
              <div className={"pin"}>
                <div className={"track"}>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {t.standard_eyebrow}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {lines(t.standard_title)}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {lines(t.standard_text)}
                    </p>
                  </div>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {t.p1_eyebrow}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {lines(t.p1_title)}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {lines(t.p1_text)}
                    </p>
                  </div>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {t.p2_eyebrow}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {lines(t.p2_title)}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {lines(t.p2_text)}
                    </p>
                  </div>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {t.p3_eyebrow}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {lines(t.p3_title)}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {lines(t.p3_text)}
                    </p>
                  </div>
                </div>
                <div aria-hidden={"true"} style={{"position": "absolute", "left": "24px", "right": "24px", "bottom": "34px", "height": "1px", "background": "#CFCBC2"}}>
                  <span style={{"display": "block", "height": "1px", "background": "#141416", "transformOrigin": "left", "transform": "scaleX(calc(.25 + var(--p,0) * .75))"}} />
                </div>
              </div>
            </section>
            <section data-tone={"dark"} style={{"position": "relative", "overflow": "hidden", "background": "#141416", "color": "#F2EFE8", "padding": "100px 24px"}}>
              <p aria-hidden={"true"} className={"drift"} data-par={"-200"} lang={"hi"} style={{"position": "absolute", "left": "0", "right": "0", "top": "20%", "margin": "0", "textAlign": "center", "fontSize": "34vw", "fontWeight": "900", "lineHeight": "1.5", "opacity": ".06", "pointerEvents": "none"}}>
                {t.image_ghost}
              </p>
              <div style={{"position": "relative", "maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                  {t.image_eyebrow}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {lines(t.image_title)}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {lines(t.image_text)}
                </p>
                <div style={{"marginTop": "40px"}}>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {t.i1_a}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {lines(t.i1_b)}
                    </p>
                  </div>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {t.i2_a}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {lines(t.i2_b)}
                    </p>
                  </div>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {t.i3_a}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {lines(t.i3_b)}
                    </p>
                  </div>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {t.i4_a}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {lines(t.i4_b)}
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <section data-tone={"light"} style={{"background": "#F2EFE8", "padding": "100px 24px", "overflow": "hidden"}}>
              <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                  {t.stand_eyebrow}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {lines(t.stand_title)}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {lines(t.stand_text)}
                </p>
                <div style={{"marginTop": "44px"}}>
                  <div className={"drift"} data-par={"10"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {t.s1_a}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {t.s1_b}
                    </span>
                  </div>
                  <div className={"drift"} data-par={"16"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {t.s2_a}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {t.s2_b}
                    </span>
                  </div>
                  <div className={"drift"} data-par={"22"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {t.s3_a}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {t.s3_b}
                    </span>
                  </div>
                  <div className={"drift"} data-par={"28"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {t.s4_a}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {t.s4_b}
                    </span>
                  </div>
                </div>
              </div>
            </section>
            <PagePhoto src={t.photo4} alt={t.photo4_alt} />
            <section data-prog={"1"} data-tone={"dark"} className={"lit"} style={{"height": "220dvh", "background": "#141416", "color": "#F2EFE8"}}>
              <div className={"pin"} style={{"display": "flex", "flexDirection": "column", "justifyContent": "center", "alignItems": "center", "textAlign": "center", "padding": "0 20px", "boxSizing": "border-box"}}>
                <p style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(40px,9vw,128px)", "lineHeight": "1.18", "letterSpacing": ".04em", "transform": "scale(calc(.72 + var(--p,0) * .28))"}}>
                  {lines(t.end_title)}
                </p>
                <p style={{"margin": "42px 0 0", "fontWeight": "900", "fontSize": "22px", "letterSpacing": ".34em", "paddingLeft": ".34em"}}>
                  {t.end_sign}
                </p>
              </div>
            </section>
            <SiteFooter />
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
