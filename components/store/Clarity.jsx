'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';
import { CLARITY_ID, cleanClarityId, clarityAllowed } from '@/lib/clarity';
import { isStaff, load, save, sessionId, visitorId } from './client';

/**
 * The standard Clarity snippet, split in two: the call queue is defined at once (so identify and tag calls made before the
 * script arrives are kept), and the script itself is added async, after the page is interactive.
 */
function queueClarity() {
  window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
}
function injectClarity(id) {
  if (window.__brhmaClarity === id) return;
  window.__brhmaClarity = id;
  const t = document.createElement('script');
  t.async = true; t.src = 'https://www.clarity.ms/tag/' + id;
  const y = document.getElementsByTagName('script')[0];
  y.parentNode.insertBefore(t, y);
}

/** One gate for everything Clarity does. To add a cookie-consent check later, change clarityAllowed() only. */
export function loadClarity(id, path) {
  if (!CLARITY_ID.test(id)) return false;
  if (!clarityAllowed({ path, webdriver: navigator.webdriver, userAgent: navigator.userAgent, staff: isStaff() })) return false;
  queueClarity();
  const go = () => injectClarity(id);
  if (document.readyState === 'complete') (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(go);
  else window.addEventListener('load', () => (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(go), { once: true });
  return true;
}

/** Ties the recording to our own visitor id. Only that id goes to Clarity: no name, phone, email or address. */
export default function Clarity() {
  const { settings } = useStore();
  const id = cleanClarityId(settings.store.clarity_project_id);
  const path = usePathname();
  useEffect(() => {
    if (!loadClarity(id, path)) return;
    const vid = visitorId();
    // Calls made before the script arrives are queued by the snippet.
    const clarity = (...args) => { try { window.clarity?.(...args); } catch { /* never break the shop */ } };
    clarity('identify', vid, sessionId());
    clarity('set', 'visitor', vid);
    // Clarity's own user and session ids, saved once with a beacon that is sent anyway.
    clarity('metadata', (m) => {
      if (m && m.userId && m.sessionId) { const old = load('brhma_clarity', null); if (!old || old.u !== m.userId || old.s !== m.sessionId) save('brhma_clarity', { u: String(m.userId), s: String(m.sessionId), sent: false }); }
    });
  }, [id, path]);
  return null;
}

/** Tags the recording with the order number on the confirmation page. */
export function ClarityOrder({ orderNumber }) {
  useEffect(() => {
    try { window.clarity?.('set', 'order', String(orderNumber)); window.clarity?.('set', 'last_action', 'purchase'); } catch { /* optional */ }
  }, [orderNumber]);
  return null;
}
