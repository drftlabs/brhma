'use client';
// Generated from the approved BRHMA page designs. Content arrives as props from the database.
import { Component, Fragment } from 'react';
import { SiteFooter, MenuExtras } from '@/components/store/FooterLinks';
import { css } from '@/components/pages/css';
import './site.css';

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
menuLinks: this.props.D.map((x) => ({ href: '/products/' + x.k, label: x.n + ' · ' + x.el })), onScroll: (e) => this.move(e.currentTarget) };
}
componentDidMount() { requestAnimationFrame(() => this.el?.querySelector('[data-scroller]')?.dispatchEvent(new Event('scroll'))); }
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
            <section data-prog={"1"} data-tone={"dark"} className={"ov"}>
              <div className={"pin"}>
                <div className={"halo"} aria-hidden={"true"} />
                <div style={{"position": "absolute", "inset": "0", "display": "flex", "flexDirection": "column", "justifyContent": "center", "alignItems": "center", "textAlign": "center", "padding": "0 16px"}}>
                  <p style={{"margin": "0 0 20px", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                    {"Our story"}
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
                      {"One origin."}
                      <br />
                      {"Infinite energy."}
                    </p>
                    <p lang={"hi"} style={{"margin": "10px 0 0", "fontSize": "18px", "lineHeight": "1.7", "color": "#B9B6AE"}}>
                      {"एक स्रोत। अनंत ऊर्जा।"}
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <section data-prog={"1"} data-tone={"light"} className={"lit"} style={{"background": "#F2EFE8"}}>
              <div className={"pin"} style={{"display": "flex", "flexDirection": "column", "justifyContent": "center", "boxSizing": "border-box", "padding": "60px 24px 30px"}}>
                <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                    {"The name"}
                  </p>
                  <p style={{"margin": "20px 0 0", "fontSize": "clamp(26px,4.6vw,56px)", "fontWeight": "300", "lineHeight": "1.5"}}>
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 0 + 1),1)"}}>
                      {"Before"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 1 + 1),1)"}}>
                      {"the"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 2 + 1),1)"}}>
                      {"outfit,"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 3 + 1),1)"}}>
                      {"there"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 4 + 1),1)"}}>
                      {"is"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 5 + 1),1)"}}>
                      {"an"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 6 + 1),1)"}}>
                      {"energy."}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 7 + 1),1)"}}>
                      {"The"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 8 + 1),1)"}}>
                      {"pull"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 9 + 1),1)"}}>
                      {"to"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 10 + 1),1)"}}>
                      {"create,"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 11 + 1),1)"}}>
                      {"to"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 12 + 1),1)"}}>
                      {"move,"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 13 + 1),1)"}}>
                      {"to"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 14 + 1),1)"}}>
                      {"become"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 15 + 1),1)"}}>
                      {"someone"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 16 + 1),1)"}}>
                      {"on"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 17 + 1),1)"}}>
                      {"your"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 18 + 1),1)"}}>
                      {"own"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 19 + 1),1)"}}>
                      {"terms."}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 20 + 1),1)"}}>
                      {"BRHMA"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 21 + 1),1)"}}>
                      {"is"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 22 + 1),1)"}}>
                      {"the"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 23 + 1),1)"}}>
                      {"name"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 24 + 1),1)"}}>
                      {"we"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 25 + 1),1)"}}>
                      {"give"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 26 + 1),1)"}}>
                      {"that"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 27 + 1),1)"}}>
                      {"first"}
                    </span>
                    {" "}
                    <span style={{"opacity": "clamp(.13,calc(var(--p,0) * 33 - 28 + 1),1)"}}>
                      {"spark."}
                    </span>
                  </p>
                </div>
              </div>
            </section>
            <div>
              <div data-tone={"dark"} className={"card"} style={{"background": "#141416", "color": "#F2EFE8"}}>
                <span className={"wm2"} lang={"hi"} aria-hidden={"true"}>
                  {"ऊर्जा"}
                </span>
                <div style={{"position": "relative", "width": "100%", "maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                    {"Our essence · 01"}
                  </p>
                  <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                    {"Energy first."}
                  </h2>
                  <p lang={"hi"} style={{"margin": "12px 0 0", "fontSize": "24px", "lineHeight": "1.6", "color": "#B9B6AE"}}>
                    {"ऊर्जा"}
                  </p>
                  <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                    {"Everything we make begins with a feeling, not a trend. If an idea does not carry energy, it does not carry our name."}
                  </p>
                </div>
              </div>
              <div data-tone={"light"} className={"card"} style={{"background": "#E9E7E3", "color": "#141416"}}>
                <span className={"wm2"} lang={"hi"} aria-hidden={"true"}>
                  {"पहचान"}
                </span>
                <div style={{"position": "relative", "width": "100%", "maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                    {"Our essence · 02"}
                  </p>
                  <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                    {"Self, over uniform."}
                  </h2>
                  <p lang={"hi"} style={{"margin": "12px 0 0", "fontSize": "24px", "lineHeight": "1.6", "color": "#4A4945"}}>
                    {"पहचान"}
                  </p>
                  <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                    {"We do not tell you who to be. We create with a point of view, then leave room for yours. What you make of it is the final detail."}
                  </p>
                </div>
              </div>
              <div data-tone={"light"} className={"card"} style={{"background": "#F2EFE8", "color": "#141416"}}>
                <span className={"wm2"} lang={"hi"} aria-hidden={"true"}>
                  {"संयम"}
                </span>
                <div style={{"position": "relative", "width": "100%", "maxWidth": "820px", "margin": "0 auto"}}>
                  <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                    {"Our essence · 03"}
                  </p>
                  <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                    {"Power, held."}
                  </h2>
                  <p lang={"hi"} style={{"margin": "12px 0 0", "fontSize": "24px", "lineHeight": "1.6", "color": "#4A4945"}}>
                    {"संयम"}
                  </p>
                  <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                    {"Presence does not need to shout. We choose restraint, so that every decision we keep has room to be felt."}
                  </p>
                </div>
              </div>
            </div>
            <section data-tone={"dark"} style={{"overflow": "hidden", "background": "#141416", "color": "#F2EFE8", "padding": "90px 0"}}>
              <div aria-hidden={"true"} className={"slide"} data-mx={"300"} style={{"marginLeft": "-30vw", "whiteSpace": "nowrap", "fontSize": "clamp(54px,12vw,170px)", "fontWeight": "900", "textTransform": "uppercase", "lineHeight": "1.2"}}>
                {"Meaning · Craft · Identity · Meaning · Craft"}
              </div>
              <div style={{"maxWidth": "820px", "margin": "0 auto", "padding": "46px 24px"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                  {"Our focus"}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {"Fewer things."}
                  <br />
                  {"More meaning."}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {"We give our attention to one world at a time. One idea, explored completely: its design, its details, its language and the way it reaches you."}
                </p>
              </div>
              <div aria-hidden={"true"} className={"slide"} data-mx={"-300"} style={{"marginLeft": "-60vw", "whiteSpace": "nowrap", "fontSize": "clamp(54px,12vw,170px)", "fontWeight": "200", "textTransform": "uppercase", "lineHeight": "1.2"}}>
                {"Craft · Identity · Meaning · Craft · Identity"}
              </div>
            </section>
            <section data-tone={"light"} style={{"position": "relative", "overflow": "hidden", "background": "#F2EFE8", "padding": "96px 24px"}}>
              <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                  {"How we release"}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {"We create"}
                  <br />
                  {"in drops."}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {"A drop is a limited collection built around a single idea. It has its own beginning, its own visual world and its own reason to exist. We would rather give you a chapter worth waiting for than a catalogue that never ends."}
                </p>
                <div style={{"marginTop": "46px"}}>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "24px 0", "overflow": "hidden"}}>
                    <span className={"drift"} data-par={"26"} style={{"flex": "0 0 70px", "fontSize": "48px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"I"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {"One idea"}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {"Each collection answers to one thought, and nothing is added just to fill a rail."}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "24px 0", "overflow": "hidden"}}>
                    <span className={"drift"} data-par={"26"} style={{"flex": "0 0 70px", "fontSize": "48px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"II"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {"Limited by design"}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {"We keep each collection limited, so it stays focused and distinct."}
                      </span>
                    </span>
                  </div>
                  <div style={{"display": "flex", "gap": "22px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "24px 0", "overflow": "hidden"}}>
                    <span className={"drift"} data-par={"26"} style={{"flex": "0 0 70px", "fontSize": "48px", "fontWeight": "200", "lineHeight": "1"}}>
                      {"III"}
                    </span>
                    <span>
                      <span style={{"display": "block", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                        {"A new chapter"}
                      </span>
                      <span style={{"display": "block", "marginTop": "6px", "fontSize": "15px", "lineHeight": "1.8", "color": "#4A4945"}}>
                        {"What comes next gets its own story. The origin stays the same."}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </section>
            <section data-prog={"1"} data-tone={"light"} className={"hz"} style={{"background": "#E9E7E3"}}>
              <div className={"pin"}>
                <div className={"track"}>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {"The standard"}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {"Quality you can feel."}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {"A name is only as strong as what you hold in your hands. These are the standards we set for our work."}
                    </p>
                  </div>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {"01 · The cloth"}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {"It starts with the material."}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {"We judge cloth by its weight, its touch, the way it falls and how it holds up to wear and washing. It has to earn its place before design begins to matter."}
                    </p>
                  </div>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {"02 · The making"}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {"Detail is not decoration."}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {"Seams, stitching, trims and finish all get the same attention. What you see from across the room should still hold up in your hands."}
                    </p>
                  </div>
                  <div className={"pnl"}>
                    <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                      {"03 · The proof"}
                    </p>
                    <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                      {"Tested before it is trusted."}
                    </h2>
                    <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                      {"We review samples for fit, feel and finish before approving them. What we say about a material should be something we have confirmed."}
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
                {"छवि"}
              </p>
              <div style={{"position": "relative", "maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#B9B6AE"}}>
                  {"Our image"}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {"Quiet confidence,"}
                  <br />
                  {"seen clearly."}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {"How we appear is part of what we make. We want every frame, word and package to feel like it comes from one place."}
                </p>
                <div style={{"marginTop": "40px"}}>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {"Space to breathe"}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {"Open frames, calm layouts and nothing competing for attention."}
                    </p>
                  </div>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {"Real presence"}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {"People with their own character, photographed with confidence rather than performance."}
                    </p>
                  </div>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {"One voice, two languages"}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {"English leads. Hindi answers with feeling, written to be felt and not translated word for word."}
                    </p>
                  </div>
                  <div style={{"borderTop": "1px solid rgba(242,239,232,.2)", "padding": "22px 0"}}>
                    <p style={{"margin": "0", "fontSize": "clamp(21px,3vw,32px)", "fontWeight": "200", "textTransform": "uppercase", "letterSpacing": ".05em"}}>
                      {"The name, kept clean"}
                    </p>
                    <p style={{"margin": "8px 0 0", "fontSize": "15px", "lineHeight": "1.8", "color": "#B9B6AE"}}>
                      {"BRHMA stands as a word. No extra symbol is needed."}
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <section data-tone={"light"} style={{"background": "#F2EFE8", "padding": "100px 24px", "overflow": "hidden"}}>
              <div style={{"maxWidth": "820px", "margin": "0 auto"}}>
                <p style={{"margin": "0", "fontSize": "10px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase", "color": "#4A4945"}}>
                  {"Where we stand"}
                </p>
                <h2 style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(34px,6.4vw,80px)", "lineHeight": "1.18", "letterSpacing": ".04em", "marginTop": "14px"}}>
                  {"Rooted in India."}
                  <br />
                  {"Defined by you."}
                </h2>
                <p style={{"margin": "18px 0 0", "maxWidth": "520px", "fontSize": "clamp(16px,1.9vw,19px)", "lineHeight": "1.85", "color": "inherit"}}>
                  {"We are building a premium Indian name with a luxury mindset: an idea with depth, design with discipline, and a voice that belongs to a new generation."}
                </p>
                <div style={{"marginTop": "44px"}}>
                  <div className={"drift"} data-par={"10"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {"Meaning"}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {"over noise"}
                    </span>
                  </div>
                  <div className={"drift"} data-par={"16"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {"Point of view"}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {"over passing trends"}
                    </span>
                  </div>
                  <div className={"drift"} data-par={"22"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {"Focused drops"}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {"over endless choice"}
                    </span>
                  </div>
                  <div className={"drift"} data-par={"28"} style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "16px", "alignItems": "baseline", "borderTop": "1px solid #CFCBC2", "padding": "20px 0"}}>
                    <span style={{"fontSize": "clamp(18px,3vw,30px)", "fontWeight": "500", "lineHeight": "1.4"}}>
                      {"Self-expression"}
                    </span>
                    <span style={{"fontSize": "clamp(15px,2vw,19px)", "lineHeight": "1.5", "color": "#4A4945"}}>
                      {"over fitting in"}
                    </span>
                  </div>
                </div>
              </div>
            </section>
            <section data-prog={"1"} data-tone={"dark"} className={"lit"} style={{"height": "220dvh", "background": "#141416", "color": "#F2EFE8"}}>
              <div className={"pin"} style={{"display": "flex", "flexDirection": "column", "justifyContent": "center", "alignItems": "center", "textAlign": "center", "padding": "0 20px", "boxSizing": "border-box"}}>
                <p style={{"margin": "0", "fontWeight": "200", "textTransform": "uppercase", "fontSize": "clamp(40px,9vw,128px)", "lineHeight": "1.18", "letterSpacing": ".04em", "transform": "scale(calc(.72 + var(--p,0) * .28))"}}>
                  {"My energy,"}
                  <br />
                  {"my rule."}
                </p>
                <p style={{"margin": "42px 0 0", "fontWeight": "900", "fontSize": "22px", "letterSpacing": ".34em", "paddingLeft": ".34em"}}>
                  {"BRHMA"}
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
              {(v.menuLinks || []).map((ml, i_ml) => (
                <Fragment key={i_ml}>
                  <a href={ml?.href} style={{"display": "flex", "alignItems": "center", "minHeight": "50px", "borderTop": "1px solid #CFCBC2", "fontSize": "12px", "fontWeight": "500", "letterSpacing": ".28em", "textTransform": "uppercase"}}>
                    {ml?.label}
                  </a>
                </Fragment>
              ))}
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
