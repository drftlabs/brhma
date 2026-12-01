-- Table permissions for Supabase's API. New Supabase projects no longer grant these automatically,
-- and without them the shop and admin fail with "permission denied for table" (error 42501).
-- Run after 001 to 004. Safe to run again. Run it again if you add tables later.
grant usage on schema public to anon, authenticated, service_role;

-- The server (secret key) does all reading and writing.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Browser keys: start from nothing, then allow reading the public catalogue only.
-- Row Level Security (002) still limits which rows can be read.
revoke all on all tables in schema public from anon, authenticated;
grant select on products, collections, tags, colors, slides, blocks, pages, site_settings to anon, authenticated;

-- Used by the image upload rules in 003.
grant execute on function public.is_active_admin() to authenticated, service_role;
