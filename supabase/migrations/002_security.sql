-- Row Level Security on every table. The server uses the service role key, which bypasses RLS.
do $$ declare t text; begin
  foreach t in array array['site_settings','collections','tags','colors','products','slides','blocks','pages','discounts','orders','customers','wishlist','messages','checkouts','site_events','otp_codes','whatsapp_events','rate_limits','admin_roles','admins'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

drop policy if exists public_read on products;      create policy public_read on products      for select to anon, authenticated using (active);
drop policy if exists public_read on collections;   create policy public_read on collections   for select to anon, authenticated using (active);
drop policy if exists public_read on slides;        create policy public_read on slides        for select to anon, authenticated using (active);
drop policy if exists public_read on tags;          create policy public_read on tags          for select to anon, authenticated using (true);
drop policy if exists public_read on colors;        create policy public_read on colors        for select to anon, authenticated using (true);
drop policy if exists public_read on blocks;        create policy public_read on blocks        for select to anon, authenticated using (true);
drop policy if exists public_read on site_settings; create policy public_read on site_settings for select to anon, authenticated using (true); -- never store secrets here
drop policy if exists public_read on pages;         create policy public_read on pages         for select to anon, authenticated using (true);
-- No policies on orders, customers, messages, checkouts, discounts, wishlist, otp_codes, whatsapp_events, site_events, rate_limits, admins, admin_roles:
-- the browser cannot read or write them at all.

-- The first admin ever added becomes the owner.
create or replace function first_admin_is_owner() returns trigger language plpgsql as $$
begin if not exists (select 1 from admins where is_owner) then new.is_owner := true; end if; return new; end $$;
drop trigger if exists admins_first_owner on admins;
create trigger admins_first_owner before insert on admins for each row execute function first_admin_is_owner();
