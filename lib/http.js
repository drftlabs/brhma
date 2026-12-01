import { NextResponse } from 'next/server';
import { CheckoutError } from './pricing';
import { db } from './supabase-admin';

export const json = (body, status = 200) => NextResponse.json(body, { status });
export async function readJson(req, maxBytes = 60000) {
  const text = await req.text();
  if (text.length > maxBytes) throw new CheckoutError('Request is too large.', 413);
  try { return JSON.parse(text || '{}'); } catch { throw new CheckoutError('Invalid request.'); }
}
/** Wraps a route so known errors reach the user and unknown ones stay in the logs. */
export const route = (fn) => async (req, ctx) => {
  try { return await fn(req, ctx); } catch (e) {
    if (e instanceof CheckoutError) return json({ error: e.message, ...e.extra }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
};
// On Vercel these headers are set by the platform.
export const clientIp = (req) => req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
export async function allow(key, max, seconds) {
  const { data, error } = await db().rpc('hit_rate_limit', { p_key: key, p_max: max, p_seconds: seconds });
  if (error) throw new Error(error.message);
  return data === true;
}
export async function limit(key, max, seconds, message = 'Too many attempts. Please wait a little and try again.') {
  if (!(await allow(key, max, seconds))) throw new CheckoutError(message, 429);
}
