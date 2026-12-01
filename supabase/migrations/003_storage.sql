-- Public bucket "media": anyone can view; only active admins (or the server) can write.
insert into storage.buckets (id, name, public) values ('media','media',true) on conflict (id) do update set public = true;
create or replace function is_active_admin() returns boolean language sql security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid() and active and (is_owner or 'media' = any(permissions) or exists (select 1 from admin_roles r where r.id = admins.role_id and 'media' = any(r.permissions)))) $$;
drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'media');
drop policy if exists media_admin_insert on storage.objects;
create policy media_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_active_admin());
drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_active_admin());
drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_active_admin());
