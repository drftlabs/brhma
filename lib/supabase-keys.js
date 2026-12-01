// Accepts both sets of names: the ones the Supabase integration for Vercel creates, and the ones typed in by hand.
// Keep each process.env name written out in full: Next.js only passes NEXT_PUBLIC_ values to the browser that way.
export const publicKey = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** Server only. */
export const secretKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
