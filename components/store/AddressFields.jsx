'use client';
// The delivery address part of checkout: location button, house, area (with Google suggestions), PIN, city, state, landmark.
// Google is only ever asked through our own /api/address/* routes. The key never reaches the browser.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './client';
import { isPin } from '@/lib/validate';

const newSession = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : 'a' + Math.random().toString(36).slice(2) + Date.now().toString(36) + 'xxxxxxxx');
const MIN_LETTERS = 3;
const PAUSE_MS = 300;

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
 * geo/setGeo - { lat, lon, source, googlePin }
 * onPinInfo({serviceable, codOk}) - lets the form hide cash on delivery for PINs on the admin "COD off" list
 */
export default function AddressFields({ form, patch, errors, clearError, google, geo, setGeo, onPinInfo }) {
  const [areas, setAreas] = useState([]);
  const [pinNote, setPinNote] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [checkNote, setCheckNote] = useState(false);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [googleDown, setGoogleDown] = useState(false);
  const session = useRef(newSession());
  const lastPin = useRef('');
  const typedSeq = useRef(0);
  const timer = useRef(null);
  const houseRef = useRef(null);
  const pinRef = useRef(null);
  const wrapRef = useRef(null);
  const blurTimer = useRef(null);

  // PIN to city, state and areas from the list saved in the site. Runs for a typed PIN and for one that was filled by GPS or Google.
  useEffect(() => {
    const pin = form.pincode;
    if (!isPin(pin)) { if (pin.length < 6) { lastPin.current = ''; setAreas([]); setPinNote(''); onPinInfo?.(null); } return; }
    if (pin === lastPin.current) return;
    lastPin.current = pin; setPinNote('Finding your city…');
    api('/api/address/pin?pin=' + pin).then((r) => {
      if (lastPin.current !== pin) return;
      if (r.ok && r.data.ok) {
        patch({ city: r.data.city, state: r.data.state }); clearError('city'); clearError('state');
        setAreas(r.data.areas || []); setPinNote(r.data.serviceable === false ? 'Sorry, we cannot deliver to this PIN code yet.' : '');
        onPinInfo?.({ serviceable: r.data.serviceable !== false, codOk: r.data.codOk !== false });
      } else {
        setAreas([]); onPinInfo?.(null);
        setPinNote(r.data?.unknown ? 'We could not find this PIN code. Check it and try again.' : 'Type your city and state below.');
      }
    });
  }, [form.pincode]); // eslint-disable-line react-hooks/exhaustive-deps

  const fill = (d, source) => {
    // The server already looked city and state up from the PIN list.
    lastPin.current = d.pincode || '';
    patch({ area: d.area || '', pincode: d.pincode || '', city: d.city || '', state: d.state || '' });
    setAreas(d.areas || []);
    setGeo({ lat: d.lat, lon: d.lon, source, googlePin: d.googlePin || '' });
    ['area', 'pincode', 'city', 'state'].forEach(clearError);
    if (d.pincode) { setPinNote(d.serviceable === false ? 'Sorry, we cannot deliver to this PIN code yet.' : ''); onPinInfo?.({ serviceable: d.serviceable !== false, codOk: d.codOk !== false }); }
    if (d.needPin || !d.pincode) { setPinNote('Please type your PIN code.'); setTimeout(() => pinRef.current?.focus(), 60); }
    else setTimeout(() => houseRef.current?.focus(), 60);
  };

  // "Use current location". The browser asks only now, never when the page loads.
  const useLocation = () => {
    if (gpsBusy) return;
    const skip = () => { setGpsBusy(false); houseRef.current?.focus(); };   // no message: the customer just types
    if (!navigator.geolocation) { skip(); return; }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const r = await api('/api/address/locate', { lat: pos.coords.latitude, lon: pos.coords.longitude });
      setGpsBusy(false);
      if (r.ok && r.data.ok) { fill(r.data, 'gps'); setCheckNote(true); } else skip();
    }, skip, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  };

  // Suggestions: after 3 letters and a short pause, only while typing in this box (not on focus).
  const search = (text) => {
    clearTimeout(timer.current);
    const seq = ++typedSeq.current;
    const q = text.replace(/\s+/g, ' ').trim();
    if (!google || googleDown || q.length < MIN_LETTERS) { setItems([]); setOpen(false); return; }
    timer.current = setTimeout(async () => {
      const r = await api(`/api/address/suggest?q=${encodeURIComponent(q)}&s=${session.current}`);
      if (seq !== typedSeq.current) return;
      if (r.ok && r.data.ok) { setItems(r.data.items || []); setOpen(true); setActive(-1); }
      else { setItems([]); setOpen(false); if (r.status === 503 || r.data?.off) setGoogleDown(true); }
    }, PAUSE_MS);
  };
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(blurTimer.current); }, []);

  const onArea = (e) => {
    const v = e.target.value.slice(0, 120);
    clearTimeout(blurTimer.current);
    patch({ area: v }); clearError('area'); setCheckNote(false);
    search(v);
  };

  const pick = async (item) => {
    clearTimeout(timer.current); typedSeq.current++; setOpen(false); setItems([]);
    const s = session.current;
    patch({ area: item.main });
    const r = await api('/api/address/place', { id: item.id, session: s, label: item.main });
    session.current = newSession();            // the address entry is finished: next search starts a new session
    if (r.ok && r.data.ok) fill(r.data, 'google');
    else houseRef.current?.focus();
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
  const areaOptions = areas.length > 1;

  return (
    <>
      {google && !googleDown && (
        <div className="s-loc">
          <button type="button" className="s-btn s-ghost" onClick={useLocation} disabled={gpsBusy}>{gpsBusy ? 'Finding your location…' : 'Use current location'}</button>
          <p className="s-sub">Your location is used only to fill and check your delivery address, and only when you tap this button.</p>
        </div>
      )}

      <Field id="co-house" label="House / flat no." error={err('house')}>
        <input {...bind('house')} ref={houseRef} onChange={edit('house', 60)} autoComplete="address-line1" required />
      </Field>

      <Field id="co-area" label="Area" error={err('area')}>
        <div className="s-combo" ref={wrapRef}>
          <input {...bind('area')} onChange={onArea} onKeyDown={onKey} onFocus={() => clearTimeout(blurTimer.current)} onBlur={() => { blurTimer.current = setTimeout(() => setOpen(false), 150); }} placeholder="Area" autoComplete="off" required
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
      {checkNote && <p className="s-sub s-check" role="status">Check this is your area. You can change it.</p>}
      {areaOptions && (
        <Field id="co-area-pick" label="Areas in this PIN code">
          <select id="co-area-pick" value="" onChange={(e) => { if (e.target.value) { patch({ area: e.target.value }); clearError('area'); setCheckNote(false); } }}>
            <option value="">Choose your area</option>
            {areas.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </Field>
      )}

      <Field id="co-pincode" label="PIN code" error={err('pincode')}>
        <input {...bind('pincode')} ref={pinRef} onChange={onPin} inputMode="numeric" autoComplete="postal-code" maxLength={6} required />
      </Field>
      {pinNote && <p className="s-sub" role="status">{pinNote}</p>}
      <div className="s-two">
        <Field id="co-city" label="City" error={err('city')}><input {...bind('city')} onChange={edit('city', 60)} autoComplete="address-level2" required /></Field>
        <Field id="co-state" label="State" error={err('state')}><input {...bind('state')} onChange={edit('state', 60)} autoComplete="address-level1" required /></Field>
      </div>

      <Field id="co-landmark" label="Landmark" error={err('landmark')}>
        <input {...bind('landmark')} onChange={edit('landmark', 120)} placeholder="Near a shop, school or temple" required />
      </Field>
    </>
  );
}
