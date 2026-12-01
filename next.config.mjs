// Routes that must never be stored by the CDN or a shared cache.
const PRIVATE = ['/admin', '/admin/:path*', '/api/:path*', '/auth/:path*', '/account', '/checkout', '/checkout/:path*'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // With revalidate = 60 this makes public pages send: s-maxage=60, stale-while-revalidate=120.
  expireTime: 180,
  // The store uses plain <img> tags, so the image optimizer (the subject of several Next.js advisories) stays off.
  images: { unoptimized: true },
  async headers() {
    return [{ source: '/(.*)', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    ] }, ...PRIVATE.map((source) => ({ source, headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0' }] }))];
  },
};
export default nextConfig;
