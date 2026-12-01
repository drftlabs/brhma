import { db } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';

export const dynamic = 'force-dynamic';
const MAX = 4 * 1024 * 1024; // Vercel limits request bodies to about 4.5 MB

/** The file type is read from the file's first bytes, not from its name. */
function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ['png', 'image/png'];
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return ['webp', 'image/webp'];
  if (b.subarray(4, 12).toString() === 'ftypavif') return ['avif', 'image/avif'];
  return null;
}
export const GET = route(async (req) => {
  await requireAdmin(req, 'media', 'products', 'content', 'collections');
  const bucket = db().storage.from('media');
  const { data, error } = await bucket.list('', { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) throw new Error(error.message);
  return json({ files: data.filter((f) => f.id).map((f) => ({ name: f.name, size: f.metadata?.size, url: bucket.getPublicUrl(f.name).data.publicUrl })) });
});
export const POST = route(async (req) => {
  await requireAdmin(req, 'media', 'content');
  if (Number(req.headers.get('content-length')) > MAX + 10000) throw new CheckoutError('Images must be 4 MB or smaller.', 413);
  const file = (await req.formData()).get('file');
  if (!file || typeof file === 'string') throw new CheckoutError('Choose an image.');
  if (file.size > MAX) throw new CheckoutError('Images must be 4 MB or smaller.', 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) throw new CheckoutError('Use a JPG, PNG, WebP or AVIF image.');
  const base = String(file.name || 'image').replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50) || 'image';
  const name = `${Date.now()}-${base}.${kind[0]}`;
  const bucket = db().storage.from('media');
  const { error } = await bucket.upload(name, bytes, { contentType: kind[1], cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return json({ name, url: bucket.getPublicUrl(name).data.publicUrl });
});
export const DELETE = route(async (req) => {
  await requireAdmin(req, 'media');
  const name = String(new URL(req.url).searchParams.get('name') || '');
  if (!/^[\w.-]+$/.test(name)) throw new CheckoutError('Unknown file.');
  const { error } = await db().storage.from('media').remove([name]);
  if (error) throw new Error(error.message);
  return json({ ok: true });
});
