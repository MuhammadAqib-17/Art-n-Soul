-- 2 of 5: helper functions and triggers. Safe to run more than once.

-- Not exposed through the REST API.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- SECURITY DEFINER lets policies ask "is this user an admin?" without the lookup
-- itself being subject to the policies on user_roles, so there is no recursion.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role in ('staff', 'admin')
  );
$$;
revoke all on function private.is_staff() from public;
grant execute on function private.is_staff() to anon, authenticated, service_role;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'categories', 'collections', 'artworks', 'gallery_images', 'contact_enquiries',
    'custom_requests', 'website_settings', 'customers', 'customer_addresses', 'discounts', 'coupons',
    'orders', 'banners', 'homepage_sections', 'faqs', 'message_templates', 'delivery_zones',
    'delivery_rates', 'notification_preferences', 'push_subscriptions', 'email_logs'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t
    );
  end loop;
end $$;

-- Every signup becomes a customer. The role is a constant: nothing the visitor
-- sends (including user metadata) can influence it.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;
revoke all on function private.handle_user_email_change() from public;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- Accounts that existed before this migration.
insert into public.profiles (id, email, full_name)
select id, coalesce(email, ''), left(coalesce(raw_user_meta_data ->> 'full_name', ''), 120) from auth.users
on conflict (id) do nothing;
insert into public.user_roles (user_id, role)
select id, 'customer' from auth.users
on conflict (user_id) do nothing;

-- Shared rate limiter. Returns true while the caller is within the limit.
-- Server only: see the grants below.
create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare current_hits integer;
begin
  delete from public.rate_limits where resets_at < now() - interval '1 day';
  insert into public.rate_limits as r (key, hits, resets_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    hits = case when r.resets_at < now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at < now() then excluded.resets_at else r.resets_at end
  returning hits into current_hits;
  return current_hits <= p_limit;
end;
$$;
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- The only way a role ever changes. Administrators only, and never their own,
-- so there is always at least one administrator left.
create or replace function public.set_user_role(p_user uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'OWN_ROLE'; end if;
  update public.user_roles set role = p_role where user_id = p_user;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.set_user_role(uuid, public.app_role) from public, anon;
grant execute on function public.set_user_role(uuid, public.app_role) to authenticated;

-- Registers this device for background notifications. A device that changes
-- hands moves to the person who is signed in now.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_device text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare saved uuid;
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, device)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth, left(p_device, 120))
  on conflict (endpoint) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device, is_active = true
  returning id into saved;
  return saved;
end;
$$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
