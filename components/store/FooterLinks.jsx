'use client';
import { useStore } from './StoreProvider';
import ContactForm from './ContactForm';
import ContactDetails from './ContactDetails';

const modified = (e) => e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0;

export function PolicyLink({ slug, children, className }) {
  const { openPolicy } = useStore();
  return <a className={className} href={'/policies/' + slug} onClick={(e) => { if (!modified(e)) { e.preventDefault(); openPolicy(slug); } }}>{children}</a>;
}
export function TrackLink({ children = 'Track order', className, style }) {
  const { actions } = useStore();
  return <a className={className} style={style} href="/track" onClick={(e) => { if (!modified(e)) { e.preventDefault(); actions.openTrack(); } }}>{children}</a>;
}

export function ContactLink({ children = 'Contact us' }) {
  const { actions } = useStore();
  return <a href="/contact" onClick={(e) => { if (!modified(e)) { e.preventDefault(); actions.openContact(); } }}>{children}</a>;
}

/** The one footer used on every page. The policy links open as pop-ups. */
export function SiteFooter({ bar = false }) {
  const { menu, settings } = useStore();
  const s = settings.store;
  return (
    <footer data-tone="dark" className={'s-site' + (bar ? ' s-site-bar' : '')}>
      <div className="s-sitecols">
        <nav aria-label="Brand">
          <a href="/">Home</a>
          <a href="/about">Our story</a>
          {[['hoodie', 'Hoodies'], ['tee', 'T-shirts'], ['jogger', 'Cargos']].map(([kind, label]) => (
            <details key={kind}>
              <summary>{label}</summary>
              {menu.filter((p) => p.kind === kind).map((p) => <a key={p.slug} href={'/products/' + p.slug}>{p.short || p.name}{p.element ? ` · ${p.element}` : ''}</a>)}
            </details>
          ))}
        </nav>
        <nav aria-label="Policies and contact">
          <PolicyLink slug="privacy">Privacy Policy</PolicyLink>
          <PolicyLink slug="terms">Terms &amp; Conditions</PolicyLink>
          <PolicyLink slug="refund">Refund Policy</PolicyLink>
          <ContactLink />
        </nav>
      </div>
      <div className="s-sitebrand">
        <p className="s-sitelogo">BRHMA</p>
        <p>One origin. Infinite energy.</p>
        <small>{s.business_name} is a brand of {s.legal_name}</small>
      </div>
    </footer>
  );
}

/** Body of the "Contact us" pop-up. */
export function ContactCard() {
  const { settings } = useStore();
  return (
    <div className="s-policy">
      <ContactForm />
      <ContactDetails store={settings.store} />
      <p className="s-contactlinks"><TrackLink /><PolicyLink slug="shipping">Shipping</PolicyLink><PolicyLink slug="exchange">Replacement &amp; exchange</PolicyLink><PolicyLink slug="returns">Returns</PolicyLink><PolicyLink slug="grievance">Grievance redressal</PolicyLink></p>
    </div>
  );
}

export const replacementLabel = (days) => `${/^\d+$/.test(String(days)) ? days : 7}-day replacement`;
export function ReplacementPill() {
  const { settings, openPolicy } = useStore();
  return (
    <button type="button" className="s-replace" aria-haspopup="dialog" onClick={() => openPolicy('exchange')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.500-4.600M4 13a8 8 0 0 0 14.500 4.600M5.500 2.500v4h4M18.500 21.500v-4h-4" /></svg>
      {replacementLabel(settings.store.exchange_days)}
    </button>
  );
}
/** Extra links at the foot of the slide-out menu. */
export function MenuExtras() {
  return <><TrackLink className="s-menulink" /><a className="s-menulink" href="/account">My account</a><a className="s-menulink" href="/contact">Contact</a></>;
}
export function DeliveryNote() {
  const { settings } = useStore();
  const d = String(settings.store.dispatch_days || ''); const v = String(settings.store.delivery_days || '');
  return (
    <>
      {!d.startsWith('[') && !v.startsWith('[') && <p style={{ margin: '0 0 7px' }}>Usually dispatched in {d} business days, then delivered in {v} business days.</p>}
      <p style={{ margin: 0 }}>Read our <PolicyLink slug="shipping" className="s-under">Shipping</PolicyLink>, <PolicyLink slug="exchange" className="s-under">Replacement</PolicyLink>, <PolicyLink slug="returns" className="s-under">Returns</PolicyLink> and <PolicyLink slug="refund" className="s-under">Refund</PolicyLink> policies.</p>
    </>
  );
}
