-- 1. Supabase > Authentication > Users > Add user (your email + a strong password, "Auto confirm" on).
-- 2. Put that email below and run this once.
insert into admins (user_id, username, display_name, is_owner)
select id, email, 'Owner', true from auth.users where email = 'YOU@yourdomain.com'
on conflict (user_id) do update set is_owner = true, active = true;
