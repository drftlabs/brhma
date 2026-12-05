// Microsoft Clarity helpers. Pure functions, used by the browser, the server and the tests.
// Recordings stay on Microsoft Clarity. Nothing here sends names, phones, emails or addresses to Clarity.

export const CLARITY_ID = /^[a-z0-9]{6,20}$/i;
export const cleanClarityId = (v) => String(v || '').trim();
/** Recordings are kept by Clarity for about 30 days from the time of recording. */
export const RECORDING_DAYS = 30;
export const CLARITY_HOME = 'https://clarity.microsoft.com/';

/** The one place that decides whether Clarity may run. A cookie-consent check can be added here later. */
export function clarityAllowed({ path = '', webdriver = false, userAgent = '', staff = false } = {}) {
  if (staff || webdriver) return false;
  if (path.startsWith('/admin') || path.startsWith('/o/') || path.startsWith('/r/')) return false; // order links hold a private token
  if (/bot|crawl|spider|preview|headless/i.test(userAgent)) return false;
  return true;
}

/** Same words as the existing analytics: home, product, add to bag, checkout. Anything else is "other". */
export function lastActionFor(type, path = '') {
  if (type === 'cart') return { action: 'add_to_cart', detail: null };
  if (type === 'checkout') return { action: 'checkout', detail: null };
  if (type !== 'view') return { action: null, detail: null };
  const p = String(path).split('?')[0];
  if (p === '/' || p === '') return { action: 'view_home', detail: null };
  const m = p.match(/^\/products\/([^/]+)\/?$/);
  if (m) return { action: 'view_product', detail: m[1].slice(0, 80) };
  return { action: 'other', detail: p.slice(0, 80) };
}

export const ACTION_LABELS = { view_home: 'Viewed home', view_product: 'Viewed product', add_to_cart: 'Added to bag', checkout: 'Opened checkout', purchase: 'Placed order', other: 'Other' };
export const ACTION_KEYS = Object.keys(ACTION_LABELS);
export const actionLabel = (action, detail) => (action ? ACTION_LABELS[action] + (action === 'view_product' && detail ? ` (${detail})` : '') : 'Other');

export const visitorLabel = (n) => 'Visitor ' + n;

/** True once the visitor's last activity is more than 30 days old. Clarity deletes recordings after about that long. */
export const recordingExpired = (lastSeen, now = Date.now()) => !lastSeen || now - new Date(lastSeen).getTime() > RECORDING_DAYS * 86400e3;

/**
 * What the admin buttons open. Clarity's documentation does not describe a URL for one recording or a URL that carries a filter,
 * so there is no direct recording link. The best that can be verified is: open the project's Recordings page (the address the
 * founder pasted in Settings, or Clarity's home page) and filter by the visitor id.
 */
export function clarityLinks({ recordingsUrl = '', visitorId = '', clarityUser = '', lastSeen, now = Date.now() }) {
  const expired = recordingExpired(lastSeen, now);
  const url = /^https:\/\/clarity\.microsoft\.com\//.test(recordingsUrl) ? recordingsUrl : CLARITY_HOME;
  return {
    expired,
    url: expired ? '' : url,
    direct: false,
    filterValue: visitorId,
    clarityUser: clarityUser || '',
    help: 'In Clarity open Recordings, choose Filters, then Custom ID (or Custom user ID) and paste the visitor id. ' +
      (clarityUser ? 'You can also filter by Clarity user ID: ' + clarityUser + '.' : ''),
  };
}
