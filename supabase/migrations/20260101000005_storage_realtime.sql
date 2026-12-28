-- 5 of 5: storage buckets, their policies, and Realtime. Safe to run more than once.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('artwork-images', 'artwork-images', true, 8388608, array['image/webp', 'image/jpeg', 'image/png']),
  -- Banners, studio photographs and everything else in the media library.
  ('website-media', 'website-media', true, 8388608, array['image/webp', 'image/jpeg', 'image/png']),
  ('commission-references', 'commission-references', false, 8388608, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- The public buckets serve image URLs without a policy. Listing and changing
-- what is in them is for staff (artwork) and administrators (website media).
drop policy if exists "Staff read public files" on storage.objects;
create policy "Staff read public files" on storage.objects
  for select to authenticated using (bucket_id in ('artwork-images', 'website-media') and (select private.is_staff()));
drop policy if exists "Staff upload files" on storage.objects;
create policy "Staff upload files" on storage.objects
  for insert to authenticated
  with check ((bucket_id = 'artwork-images' and (select private.is_staff())) or (bucket_id = 'website-media' and (select private.is_admin())));
drop policy if exists "Staff replace files" on storage.objects;
create policy "Staff replace files" on storage.objects
  for update to authenticated
  using ((bucket_id = 'artwork-images' and (select private.is_staff())) or (bucket_id = 'website-media' and (select private.is_admin())))
  with check ((bucket_id = 'artwork-images' and (select private.is_staff())) or (bucket_id = 'website-media' and (select private.is_admin())));
drop policy if exists "Staff delete files" on storage.objects;
create policy "Staff delete files" on storage.objects
  for delete to authenticated
  using ((bucket_id = 'artwork-images' and (select private.is_staff())) or (bucket_id = 'website-media' and (select private.is_admin())));

-- commission-references is private. Files are stored as <request id>/<file>.
-- Reading one (including creating a signed URL) takes staff access, or being the
-- signed-in customer who made that request. Uploads happen on the server only.
drop policy if exists "Read own reference files or any as staff" on storage.objects;
create policy "Read own reference files or any as staff" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'commission-references'
    and (
      (select private.is_staff())
      or exists (
        select 1 from public.custom_requests r
        where r.id::text = (storage.foldername(name))[1] and r.user_id = (select auth.uid())
      )
    )
  );

-- Live dashboard updates. Realtime applies the policies above to every listener.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['notifications', 'orders', 'custom_requests', 'contact_enquiries'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
