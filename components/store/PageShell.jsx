'use client';
import { useStore } from './StoreProvider';
import { BagIcon } from './CartDrawer';
import { SiteFooter } from './FooterLinks';
import { NavButtons } from './NavMenu';

/** Frame for the plain pages (checkout, tracking, account, contact, policies). */
export default function PageShell({ title, children, wide = false, className = '', nav = false }) {
  const { count, actions } = useStore();
  return (
    <div className="s-page">
      <header className={"s-top" + (nav ? " s-topnav" : "")}>
        {nav && <NavButtons />}
        <a className="s-logo" href="/" aria-label="BRHMA home">BRHMA</a>
        <button type="button" className="s-x" aria-label={`Open bag, ${count} items`} onClick={actions.openBag}><span className="s-bagicon"><BagIcon />{count > 0 && <b>{count}</b>}</span></button>
      </header>
      <main className={'s-main ' + (wide ? 's-widemain ' : '') + className}>
        {title && <h1>{title}</h1>}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
