'use client';
import { rupees } from '@/lib/format';
import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from './Modal';
import { api } from './client';

const WhatsAppIcon = () => (
  <svg viewBox="0 0 32 32" width="56" height="56" aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#25D366" />
    <path fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" d="M16 6.500a9.500 9.500 0 0 0-8.100 14.500L6.600 25.400l4.600-1.200A9.500 9.500 0 1 0 16 6.500z" />
    <path fill="#fff" d="M12.700 11.300c.3 0 .6 0 .8.600l1 2.300c.1.200.1.4-.1.700l-.7.9c.9 1.700 2.200 2.900 4 3.700l.8-1c.2-.3.4-.3.700-.2l2.200 1.100c.3.200.4.3.3.700-.2 1.300-1.500 2.100-2.600 2.100-2.900 0-8-3.700-8.300-8 0-1.600 1-2.900 1.900-2.900z" />
  </svg>
);

/** Verifies on the fourth digit. There is deliberately no submit button. */
export default function OtpModal({ phone, amount, onVerified, onEdit }) {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [message, setMessage] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [testCode, setTestCode] = useState('');
  const boxes = useRef([]);
  const sent = useRef(false);
  const checking = useRef(false);

  const send = useCallback(async () => {
    setMessage(''); setWait(30);
    const r = await api('/api/otp/send', { phone });
    if (r.ok) { setTestCode(r.data.testCode || ''); return; }
    setMessage(r.data.error);
    setWait(r.data.wait || 0);
  }, [phone]);
  useEffect(() => { if (!sent.current) { sent.current = true; send(); } boxes.current[0]?.focus(); }, [send]);
  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const reset = () => { setDigits(['', '', '', '']); setTimeout(() => boxes.current[0]?.focus(), 30); };
  const verify = async (code) => {
    if (checking.current) return;
    checking.current = true; setBusy(true); setMessage('');
    const r = await api('/api/otp/verify', { phone, code });
    if (r.ok) { await onVerified(r.data.token); return; }
    checking.current = false; setBusy(false);
    setMessage(r.data.error); setShake(true); setTimeout(() => setShake(false), 450); reset();
  };
  /** Writes one or many digits starting at a box. Covers typing, paste and autofill. */
  const fill = (from, text) => {
    const clean = text.replace(/\D/g, '');
    if (!clean) return;
    const start = clean.length >= 4 ? 0 : from;
    const next = [...digits];
    clean.slice(0, 4 - start).split('').forEach((d, i) => { next[start + i] = d; });
    setDigits(next); setMessage('');
    const empty = next.findIndex((d) => !d);
    if (empty === -1) verify(next.join('')); else boxes.current[empty]?.focus();
  };
  const change = (i, value) => {
    if (!value) { const next = [...digits]; next[i] = ''; setDigits(next); return; }
    const added = value.length > 1 && digits[i] ? value.replace(digits[i], '') : value;
    fill(i, added || value);
  };
  const key = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) { e.preventDefault(); const next = [...digits]; next[i - 1] = ''; setDigits(next); boxes.current[i - 1]?.focus(); }
    if (e.key === 'ArrowLeft') boxes.current[i - 1]?.focus();
    if (e.key === 'ArrowRight') boxes.current[i + 1]?.focus();
  };
  const paste = async () => {
    try { const text = await navigator.clipboard.readText(); const code = text.match(/\b\d{4}\b/)?.[0]; if (code) fill(0, code); else setMessage('No 4-digit code found to paste.'); }
    catch { setMessage('Press and hold a box, then choose Paste.'); boxes.current[0]?.focus(); }
  };

  return (
    <Modal label="WhatsApp confirmation" className="s-otp" onClose={onEdit}>
      <WhatsAppIcon />
      <h2>WhatsApp confirmation</h2>
      <p>Enter the 4-digit WhatsApp code for confirmation.</p>
      {amount > 0 && <p className="s-otp-amount">Total payable on delivery (COD): <b>{rupees(amount)}</b></p>}
      <p className="s-sub">+91 ••••••{phone.slice(-4)}<br />Wrong number? <button type="button" className="s-link" onClick={onEdit}>Edit it.</button></p>
      <div className={'s-boxes' + (shake ? ' s-shake' : '')} data-clarity-mask="True" aria-busy={busy}>
        {digits.map((d, i) => (
          <input key={i} data-clarity-mask="True" ref={(n) => { boxes.current[i] = n; }} aria-label={`Digit ${i + 1}`} inputMode="numeric" pattern="[0-9]*" autoComplete={i === 0 ? 'one-time-code' : 'off'}
            value={d} readOnly={busy} onFocus={(e) => e.target.select()} onChange={(e) => change(i, e.target.value)} onKeyDown={(e) => key(i, e)}
            onPaste={(e) => { e.preventDefault(); fill(i, e.clipboardData.getData('text')); }} />
        ))}
      </div>
      <p className="s-error" role="alert">{message}</p>
      <div className="s-otp-actions">
        <button type="button" className="s-link" onClick={paste} disabled={busy}>Paste code</button>
        <button type="button" className="s-link" onClick={() => { reset(); send(); }} disabled={wait > 0 || busy}>Resend code{wait > 0 ? ` (${wait}s)` : ''}</button>
      </div>
      {testCode && <p className="s-test">Test mode code: {testCode}</p>}
    </Modal>
  );
}
