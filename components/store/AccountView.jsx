'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from './client';
import OrderView from './OrderView';
import { browserClient } from '@/lib/supabase-browser';
import { rupees, when } from '@/lib/format';

export default function AccountView() {
  const [data, setData] = useState(null);
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState('');
  const refresh = useCallback(async () => { const r = await api('/api/account'); setData(r.ok ? r.data : { user: null }); }, []);
  useEffect(() => { refresh(); if (new URLSearchParams(location.search).get('error')) setMessage('That sign-in link did not work. Ask for a new one.'); }, [refresh]);

  const submit = async (e) => {
    e.preventDefault();
    const sb = browserClient();
    if (!sb) { setMessage('Accounts work after Supabase is connected.'); return; }
    setMessage('Please wait…');
    const emailRedirectTo = location.origin + '/auth/callback';
    let r;
    if (mode === 'magic') r = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo } });
    else if (mode === 'signup') r = await sb.auth.signUp({ email, password, options: { emailRedirectTo } });
    else r = await sb.auth.signInWithPassword({ email, password });
    if (r.error) { setMessage(r.error.message); return; }
    if (r.data?.session) { setMessage(''); refresh(); }
    else setMessage('Check your email for the link to continue.');
  };
  const signOut = async () => { await browserClient()?.auth.signOut(); setData({ user: null }); };

  if (!data) return <p>Loading…</p>;
  if (!data.user) {
    return (
      <form className="s-form" onSubmit={submit}>
        <div className="s-tabs" role="group" aria-label="Sign-in method">
          {[['signin', 'Sign in'], ['signup', 'Create account'], ['magic', 'Email me a link']].map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => { setMode(k); setMessage(''); }}>{l}</button>)}
        </div>
        <div className="s-field"><label htmlFor="ac-email">Email</label><input id="ac-email" data-clarity-unmask="True" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {mode !== 'magic' && <div className="s-field"><label htmlFor="ac-pass">Password</label><input id="ac-pass" data-clarity-mask="True" type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
        <button type="submit" className="s-btn s-full">{mode === 'magic' ? 'Send link' : mode === 'signup' ? 'Create account' : 'Sign in'}</button>
        <p className="s-sub" role="status">{message}</p>
      </form>
    );
  }
  return (
    <>
      <p>{data.user.email} · <button type="button" className="s-link" onClick={signOut}>Sign out</button></p>
      <h2>Orders</h2>
      {!data.orders.length && <p className="s-sub">No orders yet.</p>}
      {data.orders.map((o) => (
        <div className="s-card" key={o.orderNumber}>
          <p className="s-row"><b>{o.orderNumber}</b><span>{rupees(o.total)}</span></p>
          <p className="s-sub">{when(o.createdAt)} · {o.payment}</p>
          <button type="button" className="s-link" aria-expanded={open === o.orderNumber} onClick={() => setOpen(open === o.orderNumber ? '' : o.orderNumber)}>{open === o.orderNumber ? 'Hide details' : 'View and track'}</button>
          {open === o.orderNumber && <OrderView order={o} />}
        </div>
      ))}
      <h2>Wishlist</h2>
      {!data.wishlist.length && <p className="s-sub">Tap the heart on a product to save it.</p>}
      <ul className="s-mini">{data.wishlist.map((p) => <li key={p.id}><img src={p.images?.[0]} alt="" /><span><a href={'/products/' + p.slug}>{p.name}</a></span><b>{rupees(p.price)}</b></li>)}</ul>
    </>
  );
}
