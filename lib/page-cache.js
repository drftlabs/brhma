// Public data is shared by every visitor, so it is read at most once a minute instead of on every page view.
// Only for pages. Checkout, payment and admin code must keep reading the database directly.
export const CACHE_SECONDS = 60;
export const cacheFor = (tag) => ({ revalidate: CACHE_SECONDS, tags: [tag] });
