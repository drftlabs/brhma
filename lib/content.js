// Reads the saved page changes. Cached like the rest of the public pages; saving in admin clears the cache.
import { unstable_cache } from 'next/cache';
import { db, hasSupabase } from './supabase-admin';
import { cacheFor } from './page-cache';
import { pageContent } from './page-content';

const read = async (page) => {
  if (!hasSupabase()) return {};
  const { data, error } = await db().from('site_settings').select('value').eq('key', 'page_' + page).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.value || {};
};
const cached = unstable_cache(read, ['page-content'], cacheFor('content'));
export async function getPageContent(page) {
  // If the saved changes cannot be read, the page still shows with its original words and photos.
  try { return pageContent(page, await cached(page)); } catch (e) { console.error('page content', e.message); return pageContent(page, {}); }
}
