'use client';
import { pixel } from './pixel';
import { useId, useState } from 'react';
import { api } from './client';

const EMPTY = { name: '', email: '', phone: '', orderNumber: '', body: '', website: '' };
export default function ContactForm() {
  const uid = useId(); // the pop-up can open on top of the contact page, so ids must differ
  const [kind, setKind] = useState('contact');
  const [f, setF] = useState(EMPTY);
  const [state, setState] = useState({ busy: false, error: '', reference: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setState({ busy: true, error: '', reference: '' });
    const r = await api('/api/messages', { kind, ...f });
    if (r.ok) { pixel('Contact'); setF(EMPTY); setState({ busy: false, error: '', reference: r.data.reference || 'sent' }); }
    else setState({ busy: false, error: r.data.error, reference: '' });
  };
  const field = (k, label, props = {}) => <div className="s-field"><label htmlFor={uid + k}>{label}</label><input id={uid + k} data-clarity-unmask="True" value={f[k]} onChange={set(k)} {...props} /></div>;
  return (
    <form className="s-form" onSubmit={submit}>
      <div className="s-tabs" role="group" aria-label="Message type">
        <button type="button" aria-pressed={kind === 'contact'} onClick={() => setKind('contact')}>Question</button>
        <button type="button" aria-pressed={kind === 'complaint'} onClick={() => setKind('complaint')}>Complaint</button>
      </div>
      {field('name', 'Name', { required: true, autoComplete: 'name' })}
      {field('email', 'Email', { required: true, type: 'email', autoComplete: 'email' })}
      {field('phone', 'Phone (optional)', { type: 'tel', inputMode: 'numeric' })}
      {field('orderNumber', 'Order number (optional)')}
      <div className="s-field"><label htmlFor={uid + 'body'}>Message</label><textarea id={uid + 'body'} data-clarity-unmask="True" rows={5} required minLength={10} value={f.body} onChange={set('body')} /></div>
      <div className="s-hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label></div>
      <button type="submit" className="s-btn s-full" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send'}</button>
      {state.error && <p className="s-error" role="alert">{state.error}</p>}
      {state.reference && <p className="s-ok" role="status">Message received. Your reference is {state.reference}.</p>}
    </form>
  );
}
