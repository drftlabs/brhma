import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { cacheFor } from './page-cache';
import { db, hasSupabase, must } from './supabase-admin';
import { getSettings } from './settings';
import { DEFAULT_POLICIES, fillPolicy } from './policies';

/** All policies with admin overrides applied and settings filled in. */
const readPolicies = async () => {
  const { store } = await getSettings();
  const rows = hasSupabase() ? must(await db().from('pages').select('slug,title,body')) : [];
  return DEFAULT_POLICIES.map((p) => {
    const o = rows.find((r) => r.slug === p.slug);
    return { slug: p.slug, title: o?.title || p.title, body: fillPolicy(o?.body?.trim() ? o.body : p.body, store) };
  });
};
export const getPolicies = cache(unstable_cache(readPolicies, ['policies'], cacheFor('content')));
