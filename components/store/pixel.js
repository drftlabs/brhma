// Sends events to the Meta Pixel when one is set in Admin > Settings. Does nothing otherwise, and never breaks the shop.
export function pixel(event, data, eventId) {
  try {
    if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
    if (eventId) window.fbq('track', event, data || {}, { eventID: eventId }); else window.fbq('track', event, data || {});
  } catch { /* tracking must never break the shop */ }
}
export function pixelCustom(event, data) {
  try { if (typeof window !== 'undefined' && typeof window.fbq === 'function') window.fbq('trackCustom', event, data || {}); } catch { /* ignore */ }
}
