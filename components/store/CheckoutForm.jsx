'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './StoreProvider';
import OtpModal from './OtpModal';
import AddressFields from './AddressFields';
import { api, load, navigate, save, sessionId, visitorId, toCartPayload, track } from './client';
import { pixel } from './pixel';
import { lineData } from '@/lib/meta-pixel';
import { rupees } from '@/lib/format';
import { isEmail, isPhone, isPin, normalisePhone, validateCustomer } from '@/lib/validate';

const EMPTY = { name: '', email: '', phone: '', pincode: '', house: '', area: '', landmark: '', city: '', state: '' };
const NO_GEO = { lat: null, lon: null, source: 'typed', googlePin: '' };

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => { s.remove(); resolve(false); };
    document.body.appendChild(s);
  });
}

function Field({ id, label, error, children }) {
  return (
    <div className={'s-field' + (error ? ' s-bad' : '')}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <p className="s-error" id={id + '-error'}>{error}</p>}
    </div>
  );
}

export default function CheckoutForm() {
  const { cart, ready, settings, clear, actions, googleOn, remove, lineKey } = useStore();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [method, setMethod] = useState('online');
  const [codeInput, setCodeInput] = useState('');
  const [code, setCode] = useState('');
  const [codeMessage, setCodeMessage] = useState('');
  // Order updates and the one reminder if checkout is left unfinished always come on WhatsApp, so there is no checkbox.
  const waOptin = true;
  // The WhatsApp cart reminder opens checkout with its discount code ready.
  useEffect(() => { const c = new URLSearchParams(location.search).get('code'); if (c) setCode(c.trim().toUpperCase().slice(0, 40)); }, []);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState(false);
  const [geo, setGeo] = useState(NO_GEO);
  const [gDown, setGDown] = useState(false);   // Google address search or the location lookup failed in this browser
  const [pinInfo, setPinInfo] = useState(null);
  const [reload, setReload] = useState(0);
  // The advance for cash on delivery. The server decides it; this only shows it. Never any words about why.
  const [advance, setAdvance] = useState(0);
  const [riskCod, setRiskCod] = useState(null);
  const [riskTick, setRiskTick] = useState(0);
  const [codOffText, setCodOffText] = useState('');
  const openedSent = useRef(false);
  const formRef = useRef(null);

  useEffect(() => { const saved = load('brhma_customer', null); if (saved) { const { address: _old, lat: _a, lon: _b, ...rest } = saved; setForm({ ...EMPTY, ...rest }); } track('checkout'); }, []);

  // Once per time the checkout is opened, when the bag has loaded.
  const startedPixel = useRef(false);
  useEffect(() => {
    if (!ready || !cart.length || startedPixel.current) return;
    startedPixel.current = true;
    pixel('InitiateCheckout', lineData(cart.map((l) => ({ id: l.slug, price: l.price, qty: l.qty }))));
  }, [ready, cart]);

  // Server prices the bag whenever it or the code changes.
  const bagKey = JSON.stringify(toCartPayload(cart));
  useEffect(() => {
    if (!ready || !cart.length) return undefined;
    let live = true;
    const opened = !openedSent.current; openedSent.current = true;
    api('/api/checkout/quote', { cart: JSON.parse(bagKey), discountCode: code, method, opened, sessionId: sessionId(), visitorId: visitorId() }).then((r) => {
      if (!live) return;
      if (!r.ok) { setQuote(null); setQuoteError(r.data.error); return; }
      setQuoteError(''); setQuote(r.data);
      if (r.data.discountError) { setCodeMessage(r.data.discountError); setCode(''); }
      if (method === 'cod' && !r.data.cod) setMethod('online');
    });
    return () => { live = false; };
  }, [bagKey, code, ready, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => {
    let v = e.target.value;
    if (k === 'phone') { const d = v.replace(/\D/g, ''); v = d.length > 10 ? normalisePhone(d).slice(0, 10) : d; }
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  useEffect(() => { track('checkout'); }, []);
  const patch = useCallback((o) => setForm((f) => ({ ...f, ...o })), []);
  const clearError = useCallback((k) => setErrors((x) => (x[k] ? { ...x, [k]: undefined } : x)), []);
  const withGeo = (d) => ({ ...d, lat: geo.lat, lon: geo.lon, addressSource: geo.source, googlePin: geo.googlePin, googleDown: gDown });
  const codBlocked = pinInfo?.codOk === false || Boolean(codOffText);
  // Asks the server whether cash on delivery needs an advance, once phone, email and address are filled in, and again when they change.
  const riskKey = JSON.stringify([form.name, form.email, form.phone, form.house, form.area, form.landmark, form.pincode, form.city, form.state, geo.lat, geo.lon, geo.source, geo.googlePin, gDown, bagKey, code, method, riskTick]);
  useEffect(() => {
    if (!ready || !cart.length) return undefined;
    const v = validateCustomer(form);
    if (!v.ok) { setAdvance(0); setRiskCod(null); return undefined; }
    let live = true;
    const t = setTimeout(() => {
      api('/api/checkout/risk-quote', { cart: JSON.parse(bagKey), customer: withGeo(v.data), discountCode: code, method, sessionId: sessionId(), visitorId: visitorId() }).then((r) => {
        if (!live || !r.ok) return;
        setAdvance(r.data.advance || 0); setRiskCod(r.data.cod || null); setCodOffText(r.data.codOff ? r.data.codOffMessage || '' : '');
      });
    }, 500);
    return () => { live = false; clearTimeout(t); };
  }, [riskKey, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (codBlocked && method === 'cod') setMethod('online'); }, [codBlocked, method]);

  // Saved quietly so the shop can send one reminder if checkout is left unfinished.
  useEffect(() => {
    if (!cart.length || (!isEmail(form.email) && !isPhone(form.phone))) return undefined;
    const t = setTimeout(() => api('/api/checkout/abandoned', { sessionId: sessionId(), name: form.name, email: form.email, phone: form.phone, cart: toCartPayload(cart), whatsappOptin: waOptin }), 2000);
    return () => clearTimeout(t);
  }, [form.name, form.email, form.phone, bagKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const codQuote = advance > 0 && riskCod ? riskCod : quote?.cod;
  const totals = quote ? (method === 'cod' && codQuote ? codQuote : quote.online) : null;

  const applyCode = async () => {
    const wanted = codeInput.trim().toUpperCase();
    if (!wanted) return;
    setCodeMessage('Checking…');
    const r = await api('/api/checkout/discount', { cart: toCartPayload(cart), code: wanted, method });
    if (!r.ok) { setCodeMessage(r.data.error); return; }
    setCode(r.data.code); setCodeInput(''); setCodeMessage('');
  };

  const finish = (url) => { clear(); navigate(url); };

  const create = useCallback(async (data, otpToken) => {
    setBusy(true); setNotice('');
    const m = method; const tot = m === 'cod' && codQuote ? codQuote : quote?.online;
    const r = await api('/api/checkout/create', { cart: toCartPayload(cart), customer: withGeo(data), method: m, discountCode: code, otpToken, expectedTotal: tot?.total, expectedDue: m === 'cod' ? tot?.due_now : undefined, sessionId: sessionId() });
    setOtp(false);
    if (!r.ok) {
      setBusy(false);
      if (r.data.needOtp) { setOtp(true); return; }
      if (r.data.fields) setErrors(r.data.fields);
      if (r.status === 409) { setReload((n) => n + 1); setRiskTick((n) => n + 1); if (r.data.totals && r.data.advance > 0) { setAdvance(r.data.advance); setRiskCod(r.data.totals); } }
      setNotice(r.data.error);
      return;
    }
    pixel('AddPaymentInfo', lineData(cart.map((l) => ({ id: l.slug, price: l.price, qty: l.qty }))));
    if (r.data.done) { finish(r.data.redirect); return; }
    if (!(await loadRazorpay())) { setBusy(false); setNotice('The payment window could not load. Check your connection and try again.'); return; }
    const pay = new window.Razorpay({
      key: r.data.key, amount: r.data.amount, currency: 'INR', order_id: r.data.razorpayOrderId,
      name: settings.store.business_name, description: 'Order ' + r.data.orderNumber,
      prefill: { name: data.name, email: data.email, contact: '+91' + data.phone },
      notes: { order_number: r.data.orderNumber }, theme: { color: '#141416' },
      handler: async (res) => {
        const v = await api('/api/checkout/verify', res);
        if (v.ok) { finish(v.data.redirect); return; }
        setBusy(false); setNotice(v.data.error);
      },
      modal: { ondismiss: () => { setBusy(false); setNotice('Payment was not completed. Your bag is saved.'); } },
    });
    pay.on('payment.failed', (e) => setNotice(e?.error?.description || 'The payment failed. Try again or choose another way to pay.'));
    pay.open();
  }, [cart, method, code, quote, codQuote, settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e) => {
    e.preventDefault();
    const m = method; const tot = m === 'cod' && codQuote ? codQuote : quote?.online;
    if (busy || !tot) return;
    const check = validateCustomer(form);
    if (!check.ok) {
      setErrors(check.errors);
      const first = ['name', 'email', 'phone', 'house', 'landmark', 'area', 'pincode', 'city', 'state'].find((k) => check.errors[k]);
      formRef.current?.querySelector('#co-' + first)?.focus();
      return;
    }
    setErrors({}); setForm(check.data); save('brhma_customer', check.data);
    if (m === 'cod' && tot.due_now === 0 && settings.commerce.cod_otp_required) { setNotice(''); setOtp(true); return; }
    create(check.data);
  };

  if (!ready) return <p>Loading…</p>;
  if (!cart.length) return <div className="s-empty"><p>Your bag is empty.</p><a className="s-btn" href="/">Back to the shop</a></div>;

  const input = (k, label, props = {}) => (
    <Field id={'co-' + k} label={label} error={errors[k]}>
      <input id={'co-' + k} name={k} data-clarity-unmask="True" value={form[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `co-${k}-error` : undefined} required {...props} />
    </Field>
  );
  const cmt = settings.commerce || {};
  const on = quote?.online; const cd = codQuote;
  const advanceOn = advance > 0 && cd?.token_required;
  const payLabel = method === 'online'
    ? { small: !on ? '' : on.prepaid_discount > 0 ? `You save ${rupees(on.prepaid_discount)}` : 'UPI, cards, net banking', big: on ? `Pay ${rupees(on.total)}` : 'Please wait…' }
    : advanceOn ? { small: `Then ${rupees(cd.due_on_delivery)} on delivery`, big: `Pay ${rupees(cd.due_now)} now` }
      : cd?.due_now > 0 ? { small: `${rupees(cd.due_on_delivery)} on delivery`, big: `Pay ${rupees(cd.due_now)} now` }
        : { small: cd ? `Pay ${rupees(cd.total)} on delivery` : '', big: 'Place order' };

  return (
    <form ref={formRef} className="s-form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>Delivery details</legend>
        {input('name', 'Full name', { autoComplete: 'name' })}
        {input('email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'email' })}
        <Field id="co-phone" label="Phone number" error={errors.phone}>
          <div className="s-prefix"><span>+91</span><input id="co-phone" name="phone" data-clarity-unmask="True" type="tel" inputMode="numeric" autoComplete="tel-national" value={form.phone} onChange={set('phone')} aria-invalid={Boolean(errors.phone)} required /></div>
        </Field>
        <AddressFields form={form} patch={patch} errors={errors} clearError={clearError} google={Boolean(googleOn)} geo={geo} setGeo={setGeo} onPinInfo={setPinInfo} onGoogleDown={setGDown} />
      </fieldset>

      <fieldset>
        <legend>Discount code</legend>
        <div className="s-inline">
          <input aria-label="Discount code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} autoCapitalize="characters" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } }} />
          <button type="button" className="s-btn s-ghost" onClick={applyCode}>Apply</button>
        </div>
        {code && <p className="s-sub">{code} applied. <button type="button" className="s-link" onClick={() => setCode('')}>Remove</button></p>}
        {codeMessage && <p className="s-error" role="status">{codeMessage}</p>}
      </fieldset>

      <fieldset>
        <legend>Order summary</legend>
        <ul className="s-mini" data-clarity-unmask="True">
          {(quote?.lines || cart).map((l) => {
            const mine = cart.find((c) => c.productId === l.productId && c.size === l.size && (c.bundle || '') === (l.bundle || ''));
            return <li key={l.productId + l.size + (l.bundle || '')}><img src={l.image} alt="" /><span>{l.name}<small>Size {l.size} × {l.qty}{l.bundle ? ' · element combo' : ''}</small></span><b>{rupees(l.price * l.qty)}</b>
              {mine && <button type="button" className="s-rm" aria-label={(l.bundle ? 'Remove the element combo, ' : 'Remove ') + l.name} title={l.bundle ? 'Removes both pieces of the combo' : 'Remove'} onClick={() => remove(lineKey(mine))}>−</button>}</li>;
          })}
        </ul>
        {totals && (
          <div data-clarity-unmask="True">
            <p className="s-row"><span>Subtotal</span><span>{rupees(totals.subtotal)}</span></p>
            {totals.bundle_discount > 0 && <p className="s-row"><span>Element combo (20% off)</span><span>−{rupees(totals.bundle_discount)}</span></p>}
            {totals.discount_amount > 0 && <p className="s-row"><span>Discount</span><span>−{rupees(totals.discount_amount)}</span></p>}
            {totals.prepaid_discount > 0 && <p className="s-row"><span>Prepaid discount</span><span>−{rupees(totals.prepaid_discount)}</span></p>}
            <p className="s-row"><span>Shipping</span><span>{totals.shipping ? rupees(totals.shipping) : 'Free'}</span></p>
            {totals.cod_fee > 0 && <p className="s-row"><span>COD charges</span><span>{rupees(totals.cod_fee)}</span></p>}
            <p className="s-row s-big"><span>Total</span><span>{rupees(totals.total)}</span></p>
            {method === 'cod' && totals.due_now > 0 && <p className="s-row"><span>Due on delivery</span><span>{rupees(totals.due_on_delivery)}</span></p>}
            {method !== 'cod' && advanceOn && <p className="s-row" aria-hidden="true" style={{ visibility: 'hidden' }}><span>Due on delivery</span><span>{rupees(cd.due_on_delivery)}</span></p>}
          </div>
        )}
        {quoteError && <p className="s-error" role="alert">{quoteError} <button type="button" className="s-link" onClick={actions.openBag}>Open bag</button></p>}
      </fieldset>

      <p className="s-sub">By ordering you accept our <a href="/policies/terms" target="_blank" rel="noopener">Terms</a> and <a href="/policies/privacy" target="_blank" rel="noopener">Privacy Policy</a>, including order messages by email, phone and WhatsApp.</p>
      <div className="s-sticky s-payrow">
        {notice && <p className="s-error" role="alert">{notice}</p>}
        <fieldset className="s-paycards" aria-label="Choose how to pay">
          <legend className="s-paytitle">Choose how to pay</legend>
          <label className={'s-paycard' + (method === 'online' ? ' s-on' : '')} data-pay="online">
            <input type="radio" name="pay" value="online" checked={method === 'online'} onChange={() => setMethod('online')} disabled={busy} />
            <span className="s-paycard-main"><b>Pay online</b><small>UPI, card, netbanking</small>
              {on?.prepaid_discount > 0 && <em className="s-save">You save {rupees(on.prepaid_discount)}</em>}</span>
            <span className="s-paycard-amt">{on ? rupees(on.total) : ''}<small>total to pay</small></span>
          </label>
          {quote?.cod && codBlocked && (
            <label className="s-paycard s-off" data-pay="cod" aria-disabled="true">
              <input type="radio" name="pay" value="cod" checked={false} disabled readOnly />
              <span className="s-paycard-main"><b>Cash on delivery</b>
                <small data-cod-off>{codOffText || `Cash on delivery isn't available for this PIN.${on?.prepaid_discount > 0 ? ` Pay online and save ${rupees(on.prepaid_discount)}.` : ' Pay online instead.'}`}</small></span>
            </label>
          )}
          {quote?.cod && !codBlocked && (
            <label className={'s-paycard' + (method === 'cod' ? ' s-on' : '') + (advance > 0 ? ' s-tall' : '')} data-pay="cod">
              <input type="radio" name="pay" value="cod" checked={method === 'cod'} onChange={() => setMethod('cod')} disabled={busy} />
              <span className="s-paycard-main"><b>Cash on delivery</b>
                <small>{quote.cod.cod_fee > 0 ? `${rupees(quote.cod.cod_fee)} COD charge` : 'No COD charge'}</small></span>
              <span className="s-paycard-amt">{rupees((advance > 0 && riskCod ? riskCod : quote.cod).total)}<small>{advance > 0 ? 'total, advance included' : 'payable on delivery'}</small></span>
              {advance > 0 && <em className="s-advance" style={{ visibility: method === 'cod' ? 'visible' : 'hidden' }} data-advance>
                An advance of {rupees(advance)} is needed for cash on delivery on this order. It is adjusted in your total. Pay {rupees(advance)} now{cd ? ` and ${rupees(cd.due_on_delivery)} on delivery` : ''}.</em>}
            </label>
          )}
        </fieldset>
        <button type="submit" className={'s-paybtn ' + (method === 'online' ? 's-paybtn-online' : 's-paybtn-cod')} disabled={busy || !totals} data-pay-submit={method}>
          <small>{busy ? 'Please wait…' : payLabel.small}</small>
          <strong>{busy ? 'Please wait…' : payLabel.big}</strong>
        </button>
      </div>
      {otp && <OtpModal phone={normalisePhone(form.phone)} amount={cd?.due_on_delivery ?? cd?.total} onEdit={() => { setOtp(false); setTimeout(() => formRef.current?.querySelector('#co-phone')?.focus(), 60); }} onVerified={(token) => create(validateCustomer(form).data, token)} />}
    </form>
  );
}
