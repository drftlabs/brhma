'use client';
// Back button and menu button (with the slide-out menu) for pages that use PageShell, such as the collection pages.
import { useState } from 'react';
import { useStore } from './StoreProvider';
import { MenuExtras } from './FooterLinks';
import MenuShop from '@/components/pages/MenuShop';

const row = { display: 'flex', alignItems: 'center', minHeight: '50px', borderTop: '1px solid #CFCBC2', fontSize: '12px', fontWeight: 500, letterSpacing: '.28em', textTransform: 'uppercase' };

export function NavButtons() {
  const [open, setOpen] = useState(false);
  const { menu } = useStore();
  const D = (menu || []).map((m) => ({ k: m.slug, kind: m.kind, short: m.short, el: m.element }));
  const back = () => { if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) history.back(); else location.href = '/'; };
  return (
    <>
      <div className="s-navbtns">
        <button type="button" className="s-x" aria-label="Back" onClick={back}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5.5 4.5 12 11 18.5" /></svg></button>
        <button type="button" className="s-x" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
      </div>
      {open && (
        <div className="s-menushade" onClick={() => setOpen(false)}>
          <nav className="s-menudrawer" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="s-menuhead">
              <span className="s-logo" style={{ padding: 0 }}>BRHMA</span>
              <button type="button" className="s-x" aria-label="Close menu" onClick={() => setOpen(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </div>
            <a href="/" style={row}>Home</a>
            <MenuShop D={D} current={null} />
            <a href="/about" style={row}>Our story</a>
            <MenuExtras />
          </nav>
        </div>
      )}
    </>
  );
}
