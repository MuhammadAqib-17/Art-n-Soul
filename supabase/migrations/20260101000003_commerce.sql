-- 3 of 5: stock, orders, requests, notifications and reports. Safe to run more than once.
-- Everything that must not half-happen lives here, inside one transaction.

-- Who is acting: the signed-in person, or the one named by the website's server.
create or replace function private.actor()
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.uid(), nullif(current_setting('app.actor', true), '')::uuid);
$$;

-- ORD-260214-7KQ2MX. Easy to read aloud: no 0/O, 1/I/L or U.
create or replace function private.new_reference(p_prefix text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  bytes bytea := extensions.gen_random_bytes(6);
  code text := '';
begin
  for i in 0..5 loop
    code := code || substr(alphabet, get_byte(bytes, i) % length(alphabet) + 1, 1);
  end loop;
  return p_prefix || '-' || to_char(now() at time zone 'Asia/Karachi', 'YYMMDD') || '-' || code;
end;
$$;

create or replace function private.notify(p_user uuid, p_kind text, p_title text, p_body text, p_href text, p_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, href, dedupe_key)
  values (p_user, p_kind, left(p_title, 160), left(p_body, 400), p_href, p_key)
  on conflict (dedupe_key) do nothing;
$$;
revoke all on function private.notify(uuid, text, text, text, text, text) from public;

-- ------------------------------------------------------------------ Stock

create or replace function private.derive_availability()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.availability := case
    when new.stock_quantity = 0 then 'sold'
    when new.on_hold or new.reserved_quantity >= new.stock_quantity then 'reserved'
    else 'available' end::public.artwork_availability;
  return new;
end;
$$;
drop trigger if exists derive_availability on public.artworks;
create trigger derive_availability before insert or update on public.artworks
  for each row execute function private.derive_availability();

create or replace function private.record_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  low integer := coalesce((select (value ->> 'low_stock')::integer from public.website_settings where key = 'delivery'), 0);
  free integer := new.stock_quantity - new.reserved_quantity;
begin
  if tg_op = 'UPDATE' and old.stock_quantity = new.stock_quantity and old.reserved_quantity = new.reserved_quantity then
    return null;
  end if;
  insert into public.inventory_movements (artwork_id, order_id, stock_change, reserved_change, stock_after, reason, created_by)
  values (
    new.id, nullif(current_setting('app.order', true), '')::uuid,
    new.stock_quantity - case when tg_op = 'UPDATE' then old.stock_quantity else 0 end,
    new.reserved_quantity - case when tg_op = 'UPDATE' then old.reserved_quantity else 0 end,
    new.stock_quantity,
    coalesce(nullif(current_setting('app.stock_reason', true), ''), case when tg_op = 'INSERT' then 'Artwork added' else 'Adjusted in the dashboard' end),
    private.actor()
  );
  if tg_op = 'UPDATE' then
    if new.stock_quantity = 0 and old.stock_quantity > 0 then
      perform private.notify(null, 'stock', 'Sold out: ' || new.title, 'There are none left.', '/admin/inventory', 'soldout:' || new.id || ':' || extract(epoch from now()));
    elsif free <= low and old.stock_quantity - old.reserved_quantity > low and new.stock_quantity > 1 then
      perform private.notify(null, 'stock', 'Low stock: ' || new.title, free || ' left to sell.', '/admin/inventory', 'lowstock:' || new.id || ':' || extract(epoch from now()));
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.record_stock() from public;
drop trigger if exists record_stock on public.artworks;
create trigger record_stock after insert or update on public.artworks
  for each row execute function private.record_stock();

-- ------------------------------------------------------------------ Orders

-- Moves an order to a new status and settles its stock. Callers check permission.
create or replace function private.apply_order_status(p_order uuid, p_status public.order_status, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  item record;
  allowed text[];
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  allowed := case o.status
    when 'pending_confirmation' then array['confirmed', 'cancelled']
    when 'confirmed' then array['processing', 'ready_to_dispatch', 'cancelled']
    when 'processing' then array['ready_to_dispatch', 'cancelled']
    when 'ready_to_dispatch' then array['dispatched', 'delivered', 'cancelled']
    when 'dispatched' then array['delivered', 'failed_delivery', 'returned']
    when 'failed_delivery' then array['dispatched', 'returned', 'cancelled']
    when 'delivered' then array['returned']
    else array[]::text[] end;
  if not (p_status::text = any (allowed)) then raise exception 'BAD_TRANSITION'; end if;
  if p_status = 'cancelled' and coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;

  perform set_config('app.order', p_order::text, true);
  perform set_config('app.stock_reason', case p_status when 'delivered' then 'Delivered ' when 'returned' then 'Returned ' when 'cancelled' then 'Released from ' else '' end || o.order_number, true);
  if p_status in ('delivered', 'cancelled', 'returned') then
    -- Locked in a fixed order so two orders can never wait on each other.
    for item in select artwork_id, sum(quantity)::integer as quantity from public.order_items
      where order_id = p_order and artwork_id is not null group by artwork_id order by artwork_id loop
      if p_status = 'delivered' then
        update public.artworks set stock_quantity = stock_quantity - item.quantity, reserved_quantity = reserved_quantity - item.quantity where id = item.artwork_id;
      elsif o.status = 'delivered' then
        update public.artworks set stock_quantity = stock_quantity + item.quantity where id = item.artwork_id;
      else
        update public.artworks set reserved_quantity = reserved_quantity - item.quantity where id = item.artwork_id;
      end if;
    end loop;
  end if;
  perform set_config('app.order', '', true);
  perform set_config('app.stock_reason', '', true);

  -- A cancelled order gives its coupon back.
  if p_status = 'cancelled' then delete from public.coupon_usage where order_id = p_order; end if;
  if p_status = 'delivered' and o.custom_request_id is not null then
    update public.custom_requests set status = 'completed' where id = o.custom_request_id and status <> 'completed';
  end if;

  perform set_config('app.reason', coalesce(trim(p_reason), ''), true);
  update public.orders set
    status = p_status,
    cancel_reason = case when p_status = 'cancelled' then left(trim(p_reason), 400) else cancel_reason end,
    delivered_at = case when p_status = 'delivered' then now() else delivered_at end,
    reserved_until = null
  where id = p_order;
  perform set_config('app.reason', '', true);
end;
$$;
revoke all on function private.apply_order_status(uuid, public.order_status, text) from public;

create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  perform private.apply_order_status(p_order, p_status, p_reason);
end;
$$;
revoke all on function public.set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, text) to authenticated;

create or replace function public.set_payment_status(p_order uuid, p_status public.payment_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare o public.orders;
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- Cash is collected at the door, and only collected cash can be refunded.
  if (p_status = 'collected' and not (o.payment_status = 'unpaid' and o.status in ('dispatched', 'delivered')))
    or (p_status = 'refunded' and o.payment_status <> 'collected')
    or (p_status = 'unpaid' and o.payment_status <> 'collected') then
    raise exception 'BAD_TRANSITION';
  end if;
  update public.orders set payment_status = p_status,
    collected_at = case p_status when 'collected' then now() when 'unpaid' then null else collected_at end
  where id = p_order;
end;
$$;
revoke all on function public.set_payment_status(uuid, public.payment_status) from public, anon;
grant execute on function public.set_payment_status(uuid, public.payment_status) to authenticated;

create or replace function private.expire_reservations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare stale uuid; total integer := 0;
begin
  for stale in select id from public.orders where status = 'pending_confirmation' and reserved_until < now() order by id for update skip locked loop
    perform private.apply_order_status(stale, 'cancelled', 'Not confirmed in time, so the reservation expired');
    total := total + 1;
  end loop;
  return total;
end;
$$;
revoke all on function private.expire_reservations() from public;

-- Finds or creates the customer with this phone number.
create or replace function private.upsert_customer(p_user uuid, p_name text, p_phone text, p_email text, p_city text, p_address text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare found_id uuid; owner uuid := p_user;
begin
  -- An account links to one customer record, and never takes over somebody else's.
  if owner is not null and exists (select 1 from public.customers where user_id = owner) then owner := null; end if;
  insert into public.customers as c (user_id, full_name, phone, email, city, address)
  values (owner, p_name, p_phone, nullif(p_email, ''), coalesce(p_city, ''), coalesce(p_address, ''))
  on conflict (phone) do update set
    full_name = excluded.full_name,
    email = coalesce(excluded.email, c.email),
    city = coalesce(nullif(excluded.city, ''), c.city),
    address = coalesce(nullif(excluded.address, ''), c.address),
    user_id = coalesce(c.user_id, excluded.user_id)
  returning id into found_id;
  return found_id;
end;
$$;
revoke all on function private.upsert_customer(uuid, text, text, text, text, text) from public;

-- Saves an order in one step: checks stock and prices against the locked rows,
-- uses up the coupon, reserves the pieces. Called only by the website's server,
-- which has already worked out the prices (services/pricing.ts).
create or replace function public.create_order(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.orders;
  saved public.orders;
  art public.artworks;
  cp public.coupons;
  item jsonb;
  hours integer := coalesce((select (value ->> 'reservation_hours')::integer from public.website_settings where key = 'delivery'), 48);
  key uuid := (p ->> 'idempotency_key')::uuid;
  wanted integer;
begin
  -- The same form sent twice waits here, then gets the first order back.
  perform pg_advisory_xact_lock(hashtextextended(key::text, 0));
  select * into existing from public.orders where idempotency_key = key;
  if found then
    return jsonb_build_object('id', existing.id, 'order_number', existing.order_number, 'tracking_token', existing.tracking_token, 'existing', true);
  end if;
  -- Before the actor is named, so this buyer is not recorded as having cancelled other people's orders.
  perform private.expire_reservations();
  perform set_config('app.actor', coalesce(p ->> 'actor_id', ''), true);

  if jsonb_array_length(p -> 'items') = 0 then raise exception 'NO_ITEMS'; end if;
  for item in select value from jsonb_array_elements(p -> 'items') order by value ->> 'artwork_id' loop
    if (item ->> 'quantity')::integer < 1 then raise exception 'NO_ITEMS'; end if;
    select * into art from public.artworks where id = (item ->> 'artwork_id')::uuid for update;
    if not found or not (art.is_published or p ->> 'source' = 'manual') then raise exception 'UNAVAILABLE'; end if;
    if art.price <> (item ->> 'list_price')::integer then raise exception 'PRICE_CHANGED'; end if;
    -- All lines for this piece together, so splitting an order cannot oversell.
    select sum((v ->> 'quantity')::integer) into wanted from jsonb_array_elements(p -> 'items') v where v ->> 'artwork_id' = item ->> 'artwork_id';
    if art.stock_quantity - art.reserved_quantity < wanted or (art.on_hold and p ->> 'source' <> 'manual') then raise exception 'OUT_OF_STOCK'; end if;
  end loop;

  if p ->> 'coupon_id' is not null then
    select * into cp from public.coupons where id = (p ->> 'coupon_id')::uuid for update;
    if not found or not cp.is_active or cp.starts_at > now() or cp.ends_at <= now() then raise exception 'COUPON_INVALID'; end if;
    if cp.usage_limit is not null and (select count(*) from public.coupon_usage where coupon_id = cp.id) >= cp.usage_limit then raise exception 'COUPON_USED_UP'; end if;
    if cp.per_customer_limit is not null and (select count(*) from public.coupon_usage where coupon_id = cp.id and phone = p ->> 'phone') >= cp.per_customer_limit then raise exception 'COUPON_USED_UP'; end if;
  end if;

  insert into public.orders (
    order_number, user_id, customer_id, source, idempotency_key, full_name, phone, email, city, address, postal_code,
    delivery_instructions, customer_note, self_pickup, subtotal, discount_total, coupon_id, coupon_code, coupon_discount,
    delivery_charge, delivery_estimate, reserved_until
  ) values (
    private.new_reference('ORD'), (p ->> 'user_id')::uuid,
    private.upsert_customer((p ->> 'user_id')::uuid, p ->> 'full_name', p ->> 'phone', p ->> 'email', p ->> 'city', p ->> 'address'),
    p ->> 'source', key, p ->> 'full_name', p ->> 'phone', nullif(p ->> 'email', ''), p ->> 'city', p ->> 'address', coalesce(p ->> 'postal_code', ''),
    coalesce(p ->> 'delivery_instructions', ''), coalesce(p ->> 'customer_note', ''), coalesce((p ->> 'self_pickup')::boolean, false),
    (p ->> 'subtotal')::integer, (p ->> 'discount_total')::integer, cp.id, cp.code, (p ->> 'coupon_discount')::integer,
    (p ->> 'delivery_charge')::integer, coalesce(p ->> 'delivery_estimate', ''), now() + make_interval(hours => greatest(hours, 1))
  ) returning * into saved;

  perform set_config('app.order', saved.id::text, true);
  perform set_config('app.stock_reason', 'Reserved for ' || saved.order_number, true);
  for item in select value from jsonb_array_elements(p -> 'items') order by value ->> 'artwork_id' loop
    select * into art from public.artworks where id = (item ->> 'artwork_id')::uuid;
    insert into public.order_items (order_id, artwork_id, title, sku, image_path, details, quantity, list_price, unit_price)
    values (
      saved.id, art.id, art.title, coalesce(art.sku, ''),
      (select storage_path from public.artwork_images where artwork_id = art.id order by position limit 1),
      coalesce(item ->> 'details', ''), (item ->> 'quantity')::integer, (item ->> 'list_price')::integer, (item ->> 'unit_price')::integer
    );
    update public.artworks set reserved_quantity = reserved_quantity + (item ->> 'quantity')::integer where id = art.id;
  end loop;
  perform set_config('app.order', '', true);
  perform set_config('app.stock_reason', '', true);
  if (select sum(list_price * quantity) from public.order_items where order_id = saved.id) <> saved.subtotal
    or (select sum((list_price - unit_price) * quantity) from public.order_items where order_id = saved.id) <> saved.discount_total then
    raise exception 'PRICE_CHANGED';
  end if;
  if cp.id is not null then insert into public.coupon_usage (coupon_id, order_id, phone) values (cp.id, saved.id, saved.phone); end if;

  return jsonb_build_object('id', saved.id, 'order_number', saved.order_number, 'tracking_token', saved.tracking_token, 'existing', false);
end;
$$;
revoke all on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

-- ------------------------------------------------------------------ Custom requests

create or replace function public.create_custom_request(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.custom_requests;
  key uuid := (p ->> 'idempotency_key')::uuid;
  source_id uuid; source_title text;
begin
  perform pg_advisory_xact_lock(hashtextextended(key::text, 0));
  select * into saved from public.custom_requests where idempotency_key = key;
  if found then return jsonb_build_object('id', saved.id, 'reference', saved.reference, 'existing', true); end if;
  select id, title into source_id, source_title from public.artworks where id = (p ->> 'artwork_id')::uuid and is_published;

  insert into public.custom_requests (
    id, reference, user_id, customer_id, artwork_id, artwork_title, full_name, phone, email, artwork_type, description, dimensions, medium, budget, needed_by, idempotency_key
  ) values (
    (p ->> 'id')::uuid, private.new_reference('REQ'), (p ->> 'user_id')::uuid,
    private.upsert_customer((p ->> 'user_id')::uuid, p ->> 'full_name', p ->> 'phone', p ->> 'email', '', ''),
    source_id, coalesce(source_title, ''), p ->> 'full_name', p ->> 'phone', nullif(p ->> 'email', ''), p ->> 'artwork_type', p ->> 'description',
    coalesce(p ->> 'dimensions', ''), coalesce(p ->> 'medium', ''), coalesce(p ->> 'budget', ''), (nullif(p ->> 'needed_by', ''))::date, key
  ) returning * into saved;
  insert into public.custom_request_images (request_id, storage_path, position)
  select saved.id, value, ordinality - 1 from jsonb_array_elements_text(p -> 'images') with ordinality;
  return jsonb_build_object('id', saved.id, 'reference', saved.reference, 'existing', false);
end;
$$;
revoke all on function public.create_custom_request(jsonb) from public, anon, authenticated;
grant execute on function public.create_custom_request(jsonb) to service_role;

create or replace function public.set_request_status(p_request uuid, p_status public.request_status, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare r public.custom_requests;
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into r from public.custom_requests where id = p_request for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status = p_status or r.status in ('completed', 'cancelled') or p_status = 'new' then raise exception 'BAD_TRANSITION'; end if;
  if p_status = 'cancelled' then
    if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
    if exists (select 1 from public.orders where custom_request_id = p_request and status <> 'cancelled') then raise exception 'HAS_ORDER'; end if;
  end if;
  if p_status in ('confirmed', 'in_progress', 'artwork_ready', 'completed') and r.agreed_price is null then raise exception 'PRICE_REQUIRED'; end if;
  perform set_config('app.reason', coalesce(trim(p_reason), ''), true);
  update public.custom_requests set status = p_status, cancel_reason = case when p_status = 'cancelled' then left(trim(p_reason), 400) else cancel_reason end where id = p_request;
  perform set_config('app.reason', '', true);
end;
$$;
revoke all on function public.set_request_status(uuid, public.request_status, text) from public, anon;
grant execute on function public.set_request_status(uuid, public.request_status, text) to authenticated;

-- Turns an agreed request into a confirmed cash-on-delivery order, once.
create or replace function public.convert_custom_request(p_request uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare r public.custom_requests; saved public.orders;
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into r from public.custom_requests where id = p_request for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status not in ('confirmed', 'in_progress', 'artwork_ready') then raise exception 'BAD_TRANSITION'; end if;
  if r.agreed_price is null then raise exception 'PRICE_REQUIRED'; end if;
  if exists (select 1 from public.orders where custom_request_id = r.id and status <> 'cancelled') then raise exception 'ALREADY_CONVERTED'; end if;

  insert into public.orders (
    order_number, user_id, customer_id, custom_request_id, source, idempotency_key, full_name, phone, email, city, address, postal_code,
    delivery_instructions, subtotal, delivery_charge, delivery_estimate, status
  ) values (
    private.new_reference('ORD'), r.user_id,
    private.upsert_customer(r.user_id, p ->> 'full_name', p ->> 'phone', p ->> 'email', p ->> 'city', p ->> 'address'),
    r.id, 'custom_request', gen_random_uuid(), p ->> 'full_name', p ->> 'phone', nullif(p ->> 'email', ''), p ->> 'city', p ->> 'address', coalesce(p ->> 'postal_code', ''),
    coalesce(p ->> 'delivery_instructions', ''), r.agreed_price, (p ->> 'delivery_charge')::integer,
    coalesce('Ready around ' || to_char(r.estimated_completion, 'FMDD Mon YYYY'), ''), 'confirmed'
  ) returning * into saved;
  insert into public.order_items (order_id, title, details, quantity, list_price, unit_price)
  values (saved.id, 'Custom artwork: ' || r.artwork_type, concat_ws(', ', r.reference, nullif(r.medium, ''), nullif(r.dimensions, '')), 1, r.agreed_price, r.agreed_price);
  return jsonb_build_object('id', saved.id, 'order_number', saved.order_number);
end;
$$;
revoke all on function public.convert_custom_request(uuid, jsonb) from public, anon;
grant execute on function public.convert_custom_request(uuid, jsonb) to authenticated;

-- ------------------------------------------------------------------ History and notifications

create or replace function private.order_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare label text := replace(new.status::text, '_', ' ');
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    insert into public.order_status_history (order_id, status, note, changed_by)
    values (new.id, new.status, coalesce(current_setting('app.reason', true), ''), private.actor());
    if tg_op = 'INSERT' and new.source = 'website' then
      perform private.notify(null, 'order', 'New order ' || new.order_number, 'Waiting for you to confirm it.', '/admin/orders/' || new.id, 'order:' || new.id);
    elsif tg_op = 'UPDATE' and new.status = 'cancelled' then
      perform private.notify(null, 'cancellation', 'Order cancelled: ' || new.order_number, new.cancel_reason, '/admin/orders/' || new.id, 'order-cancelled:' || new.id);
    end if;
    if new.user_id is not null then
      perform private.notify(new.user_id, 'order', case when tg_op = 'INSERT' then 'Order received: ' else 'Order ' || label || ': ' end || new.order_number, '', '/order/' || new.tracking_token, 'customer-order:' || new.id || ':' || new.status || ':' || extract(epoch from now()));
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.order_events() from public;
drop trigger if exists order_events on public.orders;
create trigger order_events after insert or update on public.orders for each row execute function private.order_events();

create or replace function private.request_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    insert into public.custom_request_status_history (request_id, status, note, changed_by)
    values (new.id, new.status, coalesce(current_setting('app.reason', true), ''), private.actor());
    if tg_op = 'INSERT' then
      perform private.notify(null, 'request', 'New custom request ' || new.reference, new.artwork_type, '/admin/requests/' || new.id, 'request:' || new.id);
    end if;
    if new.user_id is not null then
      perform private.notify(new.user_id, 'request', case when tg_op = 'INSERT' then 'Request received: ' else 'Custom request ' || replace(new.status::text, '_', ' ') || ': ' end || new.reference, '', '/account/requests', 'customer-request:' || new.id || ':' || new.status || ':' || extract(epoch from now()));
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.request_events() from public;
drop trigger if exists request_events on public.custom_requests;
create trigger request_events after insert or update on public.custom_requests for each row execute function private.request_events();

create or replace function private.other_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'contact_enquiries' then
    perform private.notify(null, 'enquiry', 'New message from the contact form', left(new.subject, 120), '/admin/enquiries', 'enquiry:' || new.id);
  elsif tg_table_name = 'profiles' then
    perform private.notify(null, 'customer', 'New customer account', '', '/admin/customers', 'account:' || new.id);
  elsif tg_table_name = 'email_logs' then
    if new.status = 'failed' and old.status is distinct from new.status then
      perform private.notify(null, 'email', 'An email could not be sent', new.subject, '/admin/logs', 'email:' || new.id || ':' || new.attempts);
    end if;
  elsif tg_table_name = 'user_roles' then
    if old.role is distinct from new.role then
      perform private.notify(null, 'system', 'Dashboard access changed', 'Someone is now: ' || new.role, '/admin/users', 'role:' || new.user_id || ':' || extract(epoch from now()));
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.other_events() from public;
drop trigger if exists enquiry_events on public.contact_enquiries;
create trigger enquiry_events after insert on public.contact_enquiries for each row execute function private.other_events();
drop trigger if exists profile_events on public.profiles;
create trigger profile_events after insert on public.profiles for each row execute function private.other_events();
drop trigger if exists email_events on public.email_logs;
create trigger email_events after update on public.email_logs for each row execute function private.other_events();
drop trigger if exists role_events on public.user_roles;
create trigger role_events after update on public.user_roles for each row execute function private.other_events();

-- Housekeeping: lets go of unconfirmed orders and raises reminders. The website
-- runs it as staff use the dashboard; SUPABASE_SETUP.md shows how to schedule it too.
create or replace function private.run_maintenance()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.expire_reservations();
  perform private.notify(null, 'attention', 'Custom request waiting: ' || reference, 'Nobody has replied for a day.', '/admin/requests/' || id, 'request-waiting:' || id)
    from public.custom_requests where status = 'new' and created_at < now() - interval '1 day';
  perform private.notify(null, 'promotion', 'Offer ended: ' || name, '', '/admin/discounts', 'discount-ended:' || id || ':' || extract(epoch from ends_at))
    from public.discounts where is_active and ends_at <= now() and ends_at > now() - interval '7 days';
  perform private.notify(null, 'promotion', 'Coupon ended: ' || code, '', '/admin/coupons', 'coupon-ended:' || id || ':' || extract(epoch from ends_at))
    from public.coupons where is_active and ends_at <= now() and ends_at > now() - interval '7 days';
  delete from public.notifications where created_at < now() - interval '180 days';
end;
$$;
revoke all on function private.run_maintenance() from public;
create or replace function public.run_maintenance()
returns void
language sql
security definer
set search_path = ''
as $$ select private.run_maintenance(); $$;
revoke all on function public.run_maintenance() from public, anon, authenticated;
grant execute on function public.run_maintenance() to service_role;

-- ------------------------------------------------------------------ Activity log

-- Records what staff change. Written by the database, so it cannot be skipped or edited.
create or replace function private.audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid := private.actor();
  doc jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  if who is null or not exists (select 1 from public.user_roles where user_id = who and role in ('staff', 'admin')) then return null; end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' = to_jsonb(old) - 'updated_at' then return null; end if;
  insert into public.activity_logs (actor_id, actor_email, action, entity, entity_id, summary)
  values (
    who, coalesce((select email from public.profiles where id = who), ''),
    case tg_op when 'INSERT' then 'added' when 'UPDATE' then 'changed' else 'deleted' end,
    tg_table_name, coalesce(doc ->> 'id', doc ->> 'key', doc ->> 'user_id', ''),
    left(concat_ws(', ', coalesce(doc ->> 'title', doc ->> 'name', doc ->> 'order_number', doc ->> 'reference', doc ->> 'code', doc ->> 'heading', doc ->> 'question', doc ->> 'city', doc ->> 'caption', doc ->> 'key', doc ->> 'role'),
      case when tg_op = 'UPDATE' and to_jsonb(new) ->> 'status' is distinct from to_jsonb(old) ->> 'status' then replace(doc ->> 'status', '_', ' ') end), 200)
  );
  return null;
end;
$$;
revoke all on function private.audit() from public;
do $$
declare t text;
begin
  foreach t in array array[
    'artworks', 'categories', 'collections', 'gallery_images', 'website_settings', 'orders', 'custom_requests', 'contact_enquiries',
    'customers', 'discounts', 'coupons', 'banners', 'homepage_sections', 'faqs', 'message_templates', 'delivery_zones', 'delivery_rates', 'user_roles'
  ] loop
    execute format('drop trigger if exists audit on public.%I', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', t);
  end loop;
end $$;

-- ------------------------------------------------------------------ Reports

create or replace function public.dashboard_stats(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Karachi')::date;
  days integer := least(greatest(p_days, 1), 366);
  since timestamptz := ((today - days + 1)::timestamp at time zone 'Asia/Karachi');
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'orders', (select jsonb_build_object(
      'total', count(*),
      'pending', count(*) filter (where status = 'pending_confirmation'),
      'confirmed', count(*) filter (where status in ('confirmed', 'processing', 'ready_to_dispatch', 'dispatched')),
      'delivered', count(*) filter (where status = 'delivered'),
      'cancelled', count(*) filter (where status in ('cancelled', 'returned', 'failed_delivery')),
      'delivered_revenue', coalesce(sum(total) filter (where status = 'delivered'), 0),
      'open_value', coalesce(sum(total) filter (where status in ('pending_confirmation', 'confirmed', 'processing', 'ready_to_dispatch', 'dispatched')), 0),
      'cod_due', coalesce(sum(total) filter (where status in ('dispatched', 'delivered') and payment_status = 'unpaid'), 0)
    ) from public.orders),
    'artworks', (select jsonb_build_object('total', count(*), 'available', count(*) filter (where is_published and availability = 'available'),
      'sold_out', count(*) filter (where availability = 'sold'), 'drafts', count(*) filter (where not is_published), 'demo', count(*) filter (where is_demo and is_published)) from public.artworks),
    'requests', (select jsonb_build_object('total', count(*), 'new', count(*) filter (where status = 'new'), 'open', count(*) filter (where status not in ('completed', 'cancelled'))) from public.custom_requests),
    'enquiries_new', (select count(*) from public.contact_enquiries where status = 'new'),
    'new_customers', (select count(*) from public.customers where created_at >= since),
    'by_day', (select jsonb_agg(jsonb_build_object('day', d::date, 'orders', coalesce(o.n, 0), 'value', coalesce(o.v, 0), 'delivered', coalesce(x.v, 0)) order by d)
      from generate_series(today - days + 1, today, interval '1 day') d
      left join (select (created_at at time zone 'Asia/Karachi')::date as day, count(*) n, sum(total) v from public.orders where status not in ('cancelled', 'returned') and created_at >= since group by 1) o on o.day = d::date
      left join (select (delivered_at at time zone 'Asia/Karachi')::date as day, sum(total) v from public.orders where status = 'delivered' and delivered_at >= since group by 1) x on x.day = d::date),
    'by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.orders where created_at >= since group by status) s),
    'popular', (select coalesce(jsonb_agg(t), '[]') from (
      select a.id, a.title, a.slug, coalesce(s.n, 0) as ordered, coalesce(w.n, 0) as saved
      from public.artworks a
      left join (select artwork_id, sum(quantity)::integer n from public.order_items i join public.orders o on o.id = i.order_id where o.status not in ('cancelled', 'returned') group by artwork_id) s on s.artwork_id = a.id
      left join (select artwork_id, count(*)::integer n from public.wishlists group by artwork_id) w on w.artwork_id = a.id
      where coalesce(s.n, 0) + coalesce(w.n, 0) > 0 order by coalesce(s.n, 0) desc, coalesce(w.n, 0) desc, a.title limit 8) t)
  );
end;
$$;
revoke all on function public.dashboard_stats(integer) from public, anon;
grant execute on function public.dashboard_stats(integer) to authenticated;
