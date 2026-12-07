'use client';
// The delivery address part of checkout. Two ways in:
//  "Use current location": the position is read as precisely as the phone can give it, and area, PIN, city and state are filled from it. House and landmark stay empty for the customer.
//  "Add address": house, landmark, area (Google suggestions) and PIN. A Google pick fills area and PIN; city and state come from the PIN and are not shown.
// Area and PIN stay editable in both. The store judges how the address was entered (location, Google pick, typed) when it checks the order.
// Google is only ever asked through our own /api/address/* routes. The key never reaches the browser.
import { useEffect, useRef, useState } from 'react';
import { api } from './client';
import { isPin } from '@/lib/validate';

const newSession = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : 'a' + Math.random().toString(36).slice(2) + Date.now().toString(36) + 'xxxxxxxx');
const MIN_LETTERS = 2;
const PAUSE_MS = 250;
const BEST_M = 40;       // stop waiting for a better fix once the phone says it is within this many metres
const WAIT_MS = 9000;    // longest wait for a precise fix

/** The most precise position the browser can give within a few seconds. Resolves with the best fix seen, or rejects when there is none. */
function preciseFix() {
  return new Promise((resolve, reject) => {
    let best = null; let id = null; let done = false;
    const finish = () => { if (done) return; done = true; if (id != null) navigator.geolocation.clearWatch(id); clearTimeout(t); best ? resolve(best) : reject(new Error('none')); };
    const t = setTimeout(finish, WAIT_MS);
    id = navigator.geolocation.watchPosition((p) => {
      if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
      if (p.coords.accuracy <= BEST_M) finish();
    }, () => finish(), { enableHighAccuracy: true, maximumAge: 0, timeout: WAIT_MS });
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

/**
 * form, patch(obj), errors, clearError(k)  - owned by CheckoutForm
 * google   - true when the server has a Google key (a plain boolean, never the key)
 * geo/setGeo - { lat, lon, source: 'gps' | 'google' | 'typed', googlePin }
 * onPinInfo({serviceable, codOk}) - lets the form hide cash on delivery for PINs on the admin "COD off" list
 */
export default function AddressFields({ form, patch, errors, clearError, google, geo, setGeo, onPinInfo, onGoogleDown }) {
  const [pinNote, setPinNote] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [mode, setMode] = useState(null);      // null: two buttons only, 'gps' or 'manual'
  const [gpsMsg, setGpsMsg] = useState('');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [googleDown, setGoogleDown] = useState(false);
  const down = () => onGoogleDown?.(true);   // tells checkout that Google could not help, so a typed address is not judged
  const session = useRef(newSession());
  const lastPin = useRef('');
  const picked = useRef('');                 // the area text of the last Google pick
  const typedSeq = useRef(0);
  const timer = useRef(null);
  const houseRef = useRef(null);
  const pinRef = useRef(null);
  const blurTimer = useRef(null);

  // PIN to city and state from the list saved in the site. Runs for a typed PIN and for one that was filled by location or Google.
  useEffect(() => {
    const pin = form.pincode;
    if (!isPin(pin)) { if (pin.length < 6) { lastPin.current = ''; setPinNote(''); onPinInfo?.(null); } return; }
    if (pin === lastPin.current) return;
    lastPin.current = pin; setPinNote('Finding your city…');
    api('/api/address/pin?pin=' + pin).then((r) => {
      if (lastPin.current !== pin) return;
      if (r.ok && r.data.ok) {
        patch({ city: r.data.city, state: r.data.state }); clearError('city'); clearError('state');
        setPinNote(r.data.serviceable === false ? 'Sorry, we cannot deliver to this PIN code yet.' : '');
        onPinInfo?.({ serviceable: r.data.serviceable !== false, codOk: r.data.codOk !== false });
      } else {
        onPinInfo?.(null);
        setPinNote(r.data?.unknown ? 'We could not find this PIN code. Check it and try again.' : 'We could not look up this PIN code right now. Please try again.');
      }
    });
  }, [form.pincode]); // eslint-disable-line react-hooks/exhaustive-deps

  const fill = (d, source) => {
    // The server already looked city and state up from the PIN list.
    onGoogleDown?.(false);
    lastPin.current = d.pincode || '';
    patch({ area: d.area || '', pincode: d.pincode || '', city: d.city || '', state: d.state || '' });
    setGeo({ lat: d.lat, lon: d.lon, source, googlePin: d.googlePin || '' });
    picked.current = source === 'google' ? (d.area || '') : '';
    ['area', 'pincode', 'city', 'state'].forEach(clearError);
    if (d.pincode) { setPinNote(d.serviceable === false ? 'Sorry, we cannot deliver to this PIN code yet.' : ''); onPinInfo?.({ serviceable: d.serviceable !== false, codOk: d.codOk !== false }); }
    if (d.needPin || !d.pincode) { setPinNote('Please type your PIN code.'); setTimeout(() => pinRef.current?.focus(), 60); }
    else setTimeout(() => houseRef.current?.focus(), 60);
  };

  // "Use current location". The browser asks only now, never when the page loads. The most precise fix within a few seconds is used.
  const useLocation = async () => {
    if (gpsBusy) return;
    const skip = () => { down(); setGpsBusy(false); setMode('manual'); setGpsMsg('We could not get your location. Please add your address below.'); };
    if (!navigator.geolocation) { skip(); return; }
    setGpsBusy(true); setGpsMsg('');
    let pos;
    try { pos = await preciseFix(); } catch { skip(); return; }
    const r = await api('/api/address/locate', { lat: pos.coords.latitude, lon: pos.coords.longitude });
    setGpsBusy(false);
    if (r.ok && r.data.ok && r.data.pincode) { setMode('gps'); fill(r.data, 'gps'); } else skip();
  };

  // Suggestions: after 2 letters and a short pause, only while typing in this box (not on focus).
  const search = (text) => {
    clearTimeout(timer.current);
    const seq = ++typedSeq.current;
    const q = text.replace(/\s+/g, ' ').trim();
    if (!google || googleDown || q.length < MIN_LETTERS) { setItems([]); setOpen(false); return; }
    timer.current = setTimeout(async () => {
      const r = await api(`/api/address/suggest?q=${encodeURIComponent(q)}&s=${session.current}`);
      if (seq !== typedSeq.current) return;
      if (r.ok && r.data.ok) { setItems(r.data.items || []); setOpen(true); setActive(-1); }
      else { setItems([]); setOpen(false); setGoogleDown(true); down(); }
    }, PAUSE_MS);
  };
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(blurTimer.current); }, []);

  const onArea = (e) => {
    const v = e.target.value.slice(0, 120);
    clearTimeout(blurTimer.current);
    patch({ area: v }); clearError('area');
    // Editing the area of a Google pick means it is now typed. After a location fill the location stays on record.
    if (geo.source === 'google' && v !== picked.current) setGeo({ lat: null, lon: null, source: 'typed', googlePin: '' });
    search(v);
  };

  const pick = async (item) => {
    clearTimeout(timer.current); typedSeq.current++; setOpen(false); setItems([]);
    const s = session.current;
    patch({ area: item.main });
    const r = await api('/api/address/place', { id: item.id, session: s, label: item.main });
    session.current = newSession();            // the address entry is finished: next search starts a new session
    if (r.ok && r.data.ok) fill(r.data, 'google');
    else { down(); houseRef.current?.focus(); }
  };

  const onKey = (e) => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? items.length - 1 : i - 1)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };

  const onPin = (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 6);
    patch({ pincode: v }); clearError('pincode');
  };

  const err = (k) => errors[k];
  const bind = (k) => ({ id: 'co-' + k, name: k, 'data-clarity-unmask': 'True', value: form[k], 'aria-invalid': Boolean(err(k)), 'aria-describedby': err(k) ? `co-${k}-error` : undefined });
  const edit = (k, max) => (e) => { patch({ [k]: e.target.value.slice(0, max) }); clearError(k); };
  const m = mode || (!google || googleDown || form.house || form.area || form.pincode ? 'manual' : null);
  const toManual = () => { setMode('manual'); setGeo({ lat: null, lon: null, source: 'typed', googlePin: '' }); setTimeout(() => houseRef.current?.focus(), 40); };
  const pinErr = err('pincode') || ((err('city') || err('state')) ? 'We could not find a city for this PIN code. Check the PIN code.' : '');

  return (
    <>
      {google && !googleDown && m === null && (
        <div className="s-loc">
          <button type="button" className="s-btn s-gps" onClick={useLocation} disabled={gpsBusy}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="6.500" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" /><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3" /></svg>
            {gpsBusy ? 'Finding your exact location…' : 'Use current location'}
          </button>
          <button type="button" className="s-btn s-ghost s-addaddr" onClick={() => { setMode('manual'); setTimeout(() => houseRef.current?.focus(), 40); }} disabled={gpsBusy}>Or add address</button>
        </div>
      )}
      {gpsMsg && <p className="s-sub" role="status">{gpsMsg}</p>}

      {m !== null && (
        <>
          <Field id="co-house" label="House / flat no." error={err('house')}>
            <input {...bind('house')} ref={houseRef} onChange={edit('house', 60)} autoComplete="address-line1" required />
          </Field>

          <Field id="co-landmark" label="Landmark" error={err('landmark')}>
            <input {...bind('landmark')} onChange={edit('landmark', 120)} placeholder="Near a shop, school or temple" required />
          </Field>

          <Field id="co-area" label="Area" error={err('area')}>
            <div className="s-combo">
              <input {...bind('area')} onChange={onArea} onKeyDown={onKey} onFocus={() => clearTimeout(blurTimer.current)} onBlur={() => { blurTimer.current = setTimeout(() => setOpen(false), 150); }} placeholder="Start typing your area" autoComplete="off" required
                role="combobox" aria-expanded={open && items.length > 0} aria-controls="co-area-list" aria-autocomplete="list" aria-activedescendant={active >= 0 ? 'co-area-opt-' + active : undefined} />
              {open && items.length > 0 && (
                <div className="s-suggest">
                  <ul id="co-area-list" role="listbox">
                    {items.map((it, i) => (
                      <li key={it.id} id={'co-area-opt-' + i} role="option" aria-selected={i === active} className={i === active ? 's-act' : ''} onMouseDown={(e) => { e.preventDefault(); pick(it); }}>
                        <b>{it.main}</b>{it.secondary && <small>{it.secondary}</small>}
                      </li>
                    ))}
                  </ul>
                  <p className="s-google">Powered by Google</p>
                </div>
              )}
            </div>
          </Field>

          <Field id="co-pincode" label="PIN code" error={pinErr}>
            <input {...bind('pincode')} ref={pinRef} onChange={onPin} inputMode="numeric" autoComplete="postal-code" maxLength={6} required />
          </Field>
          {m === 'gps' && <p className="s-sub s-lockednote">Filled from your location. You can change the area or PIN. <button type="button" className="s-link" onClick={toManual}>Add address instead</button></p>}
          {pinNote && <p className="s-sub" role="status">{pinNote}</p>}
        </>
      )}
    </>
  );
}
