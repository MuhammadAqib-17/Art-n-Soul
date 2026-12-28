-- 4 of 5: table privileges and Row Level Security. Safe to run more than once.
-- Privileges say which operations a role may attempt; policies say on which rows.
--
--   visitor   published catalogue and marketing content, nothing else
--   customer  also their own profile, addresses, wishlist, orders, requests, notifications
--   staff     also orders, requests, enquiries, customers, artworks and stock
--   admin     also promotions, website content, delivery, settings, users and logs

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ------------------------------------------------------------------ Privileges
grant select on
  public.categories, public.collections, public.artworks, public.artwork_images, public.artwork_collections,
  public.gallery_images, public.website_settings, public.discounts, public.banners, public.homepage_sections,
  public.faqs, public.delivery_zones, public.delivery_rates
to anon, authenticated;

grant select on
  public.profiles, public.user_roles, public.wishlists, public.customer_addresses, public.contact_enquiries, public.customers,
  public.custom_requests, public.custom_request_images, public.custom_request_status_history, public.orders, public.order_items,
  public.order_status_history, public.coupons, public.coupon_usage, public.inventory_movements, public.internal_notes,
  public.message_templates, public.notifications, public.notification_reads, public.notification_preferences,
  public.push_subscriptions, public.notification_delivery_logs, public.email_logs, public.activity_logs
to authenticated;

grant insert, update, delete on
  public.categories, public.collections, public.artwork_images, public.artwork_collections, public.gallery_images,
  public.website_settings, public.discounts, public.coupons, public.banners, public.homepage_sections, public.faqs,
  public.delivery_zones, public.delivery_rates, public.message_templates, public.customer_addresses
to authenticated;

-- reserved_quantity and availability belong to the order functions, so they are left out.
grant insert, delete on public.artworks to authenticated;
grant update (
  slug, sku, title, short_description, description, price, sale_price, kind, stock_quantity, on_hold, category_id, medium, surface,
  width_cm, height_cm, is_framed, frame_details, is_featured, is_new_arrival, seo_title, seo_description, is_published, is_demo
) on public.artworks to authenticated;

-- Column-level: a customer cannot change their id or email here.
grant update (full_name, phone, city) on public.profiles to authenticated;
grant insert, delete on public.wishlists to authenticated;
grant update (status, admin_note), delete on public.contact_enquiries to authenticated;
grant update (full_name, email, city, address) on public.customers to authenticated;
-- Status, prices and stock change only through the functions in migration 3.
grant update (full_name, phone, email, city, address, postal_code, delivery_instructions, delivery_charge, courier_name, tracking_number, tracking_url, delivery_estimate)
  on public.orders to authenticated;
grant update (agreed_price, delivery_charge, estimated_completion) on public.custom_requests to authenticated;
grant insert, delete on public.internal_notes to authenticated;
grant insert, delete on public.notification_reads to authenticated;
grant insert, update on public.notification_preferences to authenticated;
grant update (is_active), delete on public.push_subscriptions to authenticated;

-- ------------------------------------------------------------------ Policies
-- Rebuilt from scratch each time, so a removed rule never lingers.
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Your own rows
create policy "Read own profile or any as staff" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select private.is_staff()));
create policy "Update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Roles: readable by their owner, writable by nobody through the API (see set_user_role).
create policy "Read own role or any as staff" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "Manage own addresses" on public.customer_addresses
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Read own wishlist" on public.wishlists
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Add to own wishlist" on public.wishlists
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.artworks a where a.id = artwork_id));
create policy "Remove from own wishlist" on public.wishlists
  for delete to authenticated using (user_id = (select auth.uid()));

-- Catalogue and marketing: public reads
create policy "Read published categories" on public.categories
  for select to anon, authenticated using (is_published or (select private.is_staff()));
create policy "Read published collections" on public.collections
  for select to anon, authenticated using (is_published or (select private.is_staff()));
create policy "Read published artworks" on public.artworks
  for select to anon, authenticated using (is_published or (select private.is_staff()));
create policy "Read images of visible artworks" on public.artwork_images
  for select to anon, authenticated using (exists (select 1 from public.artworks a where a.id = artwork_id));
create policy "Read links of visible artworks" on public.artwork_collections
  for select to anon, authenticated
  using (
    exists (select 1 from public.artworks a where a.id = artwork_id)
    and exists (select 1 from public.collections c where c.id = collection_id)
  );
create policy "Read published gallery images" on public.gallery_images
  for select to anon, authenticated using (is_published or (select private.is_staff()));
create policy "Read website settings" on public.website_settings
  for select to anon, authenticated using (true);
create policy "Read homepage sections" on public.homepage_sections
  for select to anon, authenticated using (true);
create policy "Read published answers" on public.faqs
  for select to anon, authenticated using (is_published or (select private.is_staff()));
create policy "Read running discounts" on public.discounts
  for select to anon, authenticated
  using ((is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or (select private.is_staff()));
create policy "Read running banners" on public.banners
  for select to anon, authenticated
  using ((is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or (select private.is_staff()));
create policy "Read delivery zones" on public.delivery_zones
  for select to anon, authenticated using (is_active or (select private.is_staff()));
create policy "Read delivery rates" on public.delivery_rates
  for select to anon, authenticated using (true);
-- Coupon codes are secret until somebody types one: only staff can list them.
create policy "Staff read coupons" on public.coupons
  for select to authenticated using ((select private.is_staff()));

-- Orders and requests: your own, or all of them for staff. There is deliberately
-- no insert policy: they are created by functions that check everything.
create policy "Read own orders or any as staff" on public.orders
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "Staff update delivery details" on public.orders
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "Read items of visible orders" on public.order_items
  for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy "Read history of visible orders" on public.order_status_history
  for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy "Read own requests or any as staff" on public.custom_requests
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "Staff update agreed details" on public.custom_requests
  for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "Read images of visible requests" on public.custom_request_images
  for select to authenticated using (exists (select 1 from public.custom_requests r where r.id = request_id));
create policy "Read history of visible requests" on public.custom_request_status_history
  for select to authenticated using (exists (select 1 from public.custom_requests r where r.id = request_id));

-- Notifications: your own, plus the shared ones if you are staff
create policy "Read own or shared notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()) or (user_id is null and (select private.is_staff())));
create policy "Read own read marks" on public.notification_reads
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Mark visible notifications read" on public.notification_reads
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.notifications n where n.id = notification_id));
create policy "Mark unread" on public.notification_reads
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "Manage own preferences" on public.notification_preferences
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Read own devices" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Pause own devices" on public.push_subscriptions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Remove own devices" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Staff
do $$
declare t text;
begin
  foreach t in array array['contact_enquiries', 'customers', 'coupon_usage', 'inventory_movements', 'internal_notes', 'message_templates'] loop
    execute format('create policy "Staff read" on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;
  foreach t in array array['contact_enquiries', 'customers'] loop
    execute format('create policy "Staff update" on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;
  foreach t in array array['artworks', 'artwork_images', 'artwork_collections'] loop
    execute format('create policy "Staff insert" on public.%I for insert to authenticated with check ((select private.is_staff()))', t);
    execute format('create policy "Staff update" on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
    execute format('create policy "Staff delete" on public.%I for delete to authenticated using ((select private.is_staff()))', t);
  end loop;
end $$;
create policy "Staff add notes as themselves" on public.internal_notes
  for insert to authenticated with check ((select private.is_staff()) and author_id = (select auth.uid()));
create policy "Staff delete own notes" on public.internal_notes
  for delete to authenticated using (author_id = (select auth.uid()) and (select private.is_staff()));

-- Administrators
do $$
declare t text;
begin
  foreach t in array array[
    'categories', 'collections', 'gallery_images', 'website_settings', 'discounts', 'coupons', 'banners',
    'homepage_sections', 'faqs', 'message_templates', 'delivery_zones', 'delivery_rates'
  ] loop
    execute format('create policy "Admins insert" on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy "Admins update" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy "Admins delete" on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['notification_delivery_logs', 'email_logs', 'activity_logs'] loop
    execute format('create policy "Admins read" on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;
create policy "Admins delete enquiries" on public.contact_enquiries
  for delete to authenticated using ((select private.is_admin()));
-- No policies on rate_limits: only the server reaches it.
