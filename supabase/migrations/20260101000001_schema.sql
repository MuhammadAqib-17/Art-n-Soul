-- 1 of 5: types, tables, constraints and indexes. Safe to run more than once.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

do $$ begin
  create type public.app_role as enum ('customer', 'staff', 'admin');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.artwork_availability as enum ('available', 'reserved', 'sold');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.enquiry_status as enum ('new', 'in_progress', 'closed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.gallery_section as enum ('artist', 'studio', 'process', 'commission');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.artwork_kind as enum ('original', 'reproduction');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.order_status as enum (
    'pending_confirmation', 'confirmed', 'processing', 'ready_to_dispatch', 'dispatched',
    'delivered', 'cancelled', 'returned', 'failed_delivery');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.payment_status as enum ('unpaid', 'collected', 'refunded');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.request_status as enum (
    'new', 'contacted', 'confirmed', 'in_progress', 'artwork_ready', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.offer_kind as enum ('percentage', 'amount', 'free_delivery');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.offer_scope as enum ('store', 'category', 'collection', 'artwork');
exception when duplicate_object then null; end $$;

-- International format, for example +923001234567.
do $$ begin
  create domain public.phone_number as text check (value ~ '^\+[1-9][0-9]{7,14}$');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone public.phone_number,
  city text check (char_length(city) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Roles live in their own table so that a customer who can edit their profile
-- still has no path to editing their role.
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  image_path text,
  position integer not null default 0,
  is_published boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  subtitle text not null default '',
  description text not null default '',
  image_path text,
  position integer not null default 0,
  is_featured boolean not null default false,
  is_published boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sku text unique check (char_length(sku) between 1 and 40),
  title text not null check (char_length(title) between 1 and 140),
  short_description text not null default '' check (char_length(short_description) <= 200),
  description text not null default '',
  price integer not null check (price >= 0),
  sale_price integer check (sale_price >= 0),
  kind public.artwork_kind not null default 'original',
  -- Pieces in the studio, and how many of those are promised to open orders.
  stock_quantity integer not null default 1 check (stock_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  on_hold boolean not null default false,
  -- Always worked out from the three columns above by a trigger.
  availability public.artwork_availability not null default 'available',
  category_id uuid not null references public.categories (id) on delete restrict,
  medium text not null default '',
  surface text not null default '',
  width_cm numeric(6, 1) not null check (width_cm > 0),
  height_cm numeric(6, 1) not null check (height_cm > 0),
  is_framed boolean not null default false,
  frame_details text not null default '' check (char_length(frame_details) <= 160),
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  seo_title text not null default '' check (char_length(seo_title) <= 70),
  seo_description text not null default '' check (char_length(seo_description) <= 200),
  is_published boolean not null default false,
  is_demo boolean not null default false,
  search_text text generated always as (
    lower(title || ' ' || coalesce(sku, '') || ' ' || medium || ' ' || surface || ' ' || short_description || ' ' || description)
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint artworks_sale_below_price check (sale_price < price),
  constraint artworks_reserved_within_stock check (reserved_quantity <= stock_quantity)
);

create table if not exists public.artwork_images (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  position integer not null default 0,
  credit text,
  source_url text,
  created_at timestamptz not null default now(),
  unique (artwork_id, storage_path)
);

create table if not exists public.artwork_collections (
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  primary key (artwork_id, collection_id)
);

create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  section public.gallery_section not null default 'studio',
  storage_path text not null unique,
  alt text not null default '',
  caption text not null default '',
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  position integer not null default 0,
  credit text,
  source_url text,
  is_published boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wishlists (
  user_id uuid not null references auth.users (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

create table if not exists public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid references public.artworks (id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone public.phone_number not null,
  email text check (char_length(email) between 3 and 254),
  subject text not null default '' check (char_length(subject) <= 160),
  message text not null check (char_length(message) between 10 and 4000),
  status public.enquiry_status not null default 'new',
  admin_note text not null default '' check (char_length(admin_note) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per phone number, for guests and registered customers alike. Never
-- readable by customers: access to orders always goes through orders.user_id.
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone public.phone_number not null unique,
  email text check (char_length(email) <= 254),
  city text not null default '',
  address text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null default 'Home' check (char_length(label) between 1 and 40),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone public.phone_number not null,
  city text not null check (char_length(city) between 2 and 80),
  address text not null check (char_length(address) between 8 and 400),
  postal_code text not null default '' check (char_length(postal_code) <= 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.custom_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  -- The piece that inspired the request, with its title kept in case it is deleted.
  artwork_id uuid references public.artworks (id) on delete set null,
  artwork_title text not null default '',
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone public.phone_number not null,
  email text check (char_length(email) between 3 and 254),
  artwork_type text not null check (char_length(artwork_type) between 1 and 80),
  description text not null check (char_length(description) between 10 and 4000),
  dimensions text not null default '' check (char_length(dimensions) <= 120),
  medium text not null default '' check (char_length(medium) <= 80),
  budget text not null default '' check (char_length(budget) <= 80),
  needed_by date,
  status public.request_status not null default 'new',
  agreed_price integer check (agreed_price > 0),
  delivery_charge integer check (delivery_charge >= 0),
  estimated_completion date,
  cancel_reason text not null default '' check (char_length(cancel_reason) <= 400),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.custom_request_images (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.custom_requests (id) on delete cascade,
  storage_path text not null unique,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.custom_request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.custom_requests (id) on delete cascade,
  status public.request_status not null,
  note text not null default '',
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.discounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  badge text not null default '' check (char_length(badge) <= 24),
  kind public.offer_kind not null,
  value integer not null default 0 check (value >= 0),
  scope public.offer_scope not null default 'store',
  category_id uuid references public.categories (id) on delete cascade,
  collection_id uuid references public.collections (id) on delete cascade,
  artwork_id uuid references public.artworks (id) on delete cascade,
  min_order integer not null default 0 check (min_order >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint discounts_percentage check (kind <> 'percentage' or value between 1 and 90),
  constraint discounts_dates check (ends_at > starts_at),
  constraint discounts_target check (
    (scope = 'store') or (scope = 'category' and category_id is not null)
    or (scope = 'collection' and collection_id is not null) or (scope = 'artwork' and artwork_id is not null))
);
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{3,24}$'),
  description text not null default '' check (char_length(description) <= 160),
  kind public.offer_kind not null,
  value integer not null default 0 check (value >= 0),
  min_order integer not null default 0 check (min_order >= 0),
  max_discount integer check (max_discount > 0),
  usage_limit integer check (usage_limit > 0),
  per_customer_limit integer check (per_customer_limit > 0),
  -- False: refused when a piece in the order is already on offer.
  combines boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_percentage check (kind <> 'percentage' or value between 1 and 90),
  constraint coupons_dates check (ends_at > starts_at)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  -- Unguessable. Knowing it is what lets a guest see their order.
  tracking_token uuid not null unique default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  custom_request_id uuid references public.custom_requests (id) on delete set null,
  source text not null default 'website' check (source in ('website', 'manual', 'custom_request')),
  idempotency_key uuid not null unique,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone public.phone_number not null,
  email text check (char_length(email) between 3 and 254),
  city text not null check (char_length(city) between 2 and 80),
  address text not null check (char_length(address) between 2 and 400),
  postal_code text not null default '' check (char_length(postal_code) <= 12),
  delivery_instructions text not null default '' check (char_length(delivery_instructions) <= 500),
  customer_note text not null default '' check (char_length(customer_note) <= 1000),
  self_pickup boolean not null default false,
  subtotal integer not null check (subtotal >= 0),
  discount_total integer not null default 0 check (discount_total >= 0),
  coupon_id uuid references public.coupons (id) on delete set null,
  coupon_code text,
  coupon_discount integer not null default 0 check (coupon_discount >= 0),
  delivery_charge integer not null default 0 check (delivery_charge >= 0),
  total integer generated always as (subtotal - discount_total - coupon_discount + delivery_charge) stored,
  status public.order_status not null default 'pending_confirmation',
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  payment_status public.payment_status not null default 'unpaid',
  collected_at timestamptz,
  courier_name text not null default '' check (char_length(courier_name) <= 80),
  tracking_number text not null default '' check (char_length(tracking_number) <= 80),
  tracking_url text not null default '' check (tracking_url = '' or tracking_url ~ '^https://'),
  delivery_estimate text not null default '' check (char_length(delivery_estimate) <= 120),
  cancel_reason text not null default '' check (char_length(cancel_reason) <= 400),
  reserved_until timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_discounts_within_subtotal check (discount_total + coupon_discount <= subtotal)
);
-- A request can only ever have one live order.
create unique index if not exists orders_one_per_request on public.orders (custom_request_id)
  where custom_request_id is not null and status <> 'cancelled';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  artwork_id uuid references public.artworks (id) on delete set null,
  title text not null,
  sku text not null default '',
  image_path text,
  details text not null default '',
  quantity integer not null check (quantity between 1 and 100),
  list_price integer not null check (list_price >= 0),
  unit_price integer not null check (unit_price >= 0),
  line_total integer generated always as (unit_price * quantity) stored
);
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text not null default '',
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.coupon_usage (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  phone public.phone_number not null,
  created_at timestamptz not null default now()
);
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  stock_change integer not null default 0,
  reserved_change integer not null default 0,
  stock_after integer not null,
  reason text not null default 'Adjusted in the dashboard',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Private notes sit in their own table because customers may read their own
-- order and request rows.
create table if not exists public.internal_notes (
  id uuid primary key default gen_random_uuid(),
  entity text not null check (entity in ('order', 'request', 'customer')),
  entity_id uuid not null,
  body text not null check (char_length(body) between 1 and 4000),
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null default 'promo' check (placement in ('hero', 'promo', 'offers')),
  heading text not null check (char_length(heading) between 1 and 80),
  body text not null default '' check (char_length(body) <= 240),
  cta_label text not null default '' check (char_length(cta_label) <= 40),
  cta_href text not null default '' check (cta_href = '' or cta_href ~ '^(/([^/\\]|$)|https://)'),
  image_path text,
  mobile_image_path text,
  alt text not null default '' check (char_length(alt) <= 300),
  position integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint banners_dates check (ends_at > starts_at)
);
create table if not exists public.homepage_sections (
  key text primary key check (key ~ '^[a-z_]+$'),
  heading text not null default '' check (char_length(heading) <= 100),
  body text not null default '' check (char_length(body) <= 400),
  position integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (char_length(topic) between 1 and 60),
  question text not null check (char_length(question) between 3 and 200),
  answer text not null check (char_length(answer) between 3 and 2000),
  position integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.message_templates (
  key text primary key check (key ~ '^[a-z_]+$'),
  label text not null,
  used_for text not null check (used_for in ('order', 'request', 'customer')),
  body text not null check (char_length(body) between 1 and 1500),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  charge integer not null check (charge >= 0),
  estimate text not null default '' check (char_length(estimate) <= 120),
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- A city belongs to a zone and may have its own charge.
create table if not exists public.delivery_rates (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.delivery_zones (id) on delete cascade,
  city text not null check (char_length(city) between 2 and 80),
  charge integer check (charge >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists delivery_rates_city on public.delivery_rates (lower(city));

-- user_id null means "for everyone who works in the dashboard".
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  kind text not null check (kind in ('order', 'request', 'enquiry', 'cancellation', 'customer', 'stock', 'attention', 'promotion', 'email', 'system')),
  title text not null check (char_length(title) <= 160),
  body text not null default '' check (char_length(body) <= 400),
  href text not null default '',
  -- The same event can never be announced twice.
  dedupe_key text not null unique,
  -- Set by the server when it takes charge of sending background pushes.
  pushed_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  push_kinds text[] not null default array['order', 'request', 'enquiry', 'cancellation', 'stock', 'attention', 'system'],
  sound boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https?://' and char_length(endpoint) <= 1000),
  p256dh text not null,
  auth text not null,
  device text not null default '' check (char_length(device) <= 120),
  is_active boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications (id) on delete cascade,
  subscription_id uuid references public.push_subscriptions (id) on delete set null,
  device text not null default '',
  status text not null check (status in ('sent', 'expired', 'failed')),
  error text not null default '',
  created_at timestamptz not null default now(),
  unique (notification_id, subscription_id)
);
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  template text not null,
  entity_id uuid,
  recipient text not null,
  subject text not null default '',
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  provider_id text,
  error text not null default '',
  attempts integer not null default 0,
  -- Prevents the same email being sent twice.
  dedupe_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text not null default '',
  action text not null,
  entity text not null,
  entity_id text not null default '',
  summary text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.website_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rate_limits (
  key text primary key,
  hits integer not null default 0,
  resets_at timestamptz not null
);

create index if not exists artworks_category_idx on public.artworks (category_id);
create index if not exists artworks_newest_idx on public.artworks (created_at desc) where is_published;
create index if not exists artworks_price_idx on public.artworks (price) where is_published;
create index if not exists artworks_featured_idx on public.artworks (is_featured) where is_published;
create index if not exists artworks_search_idx on public.artworks using gin (search_text extensions.gin_trgm_ops);
create index if not exists artwork_images_artwork_idx on public.artwork_images (artwork_id, position);
create index if not exists artwork_collections_collection_idx on public.artwork_collections (collection_id);
create index if not exists gallery_images_section_idx on public.gallery_images (section, position);
create index if not exists wishlists_artwork_idx on public.wishlists (artwork_id);
create index if not exists contact_enquiries_status_idx on public.contact_enquiries (status, created_at desc);
create index if not exists contact_enquiries_artwork_idx on public.contact_enquiries (artwork_id);
create index if not exists custom_requests_status_idx on public.custom_requests (status, created_at desc);
create index if not exists custom_requests_user_idx on public.custom_requests (user_id);
create index if not exists custom_requests_customer_idx on public.custom_requests (customer_id);
create index if not exists custom_requests_artwork_idx on public.custom_requests (artwork_id);
create index if not exists custom_request_images_request_idx on public.custom_request_images (request_id, position);
create index if not exists custom_request_history_idx on public.custom_request_status_history (request_id, created_at);
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_user_idx on public.orders (user_id);
create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists orders_reservation_idx on public.orders (reserved_until) where status = 'pending_confirmation';
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_artwork_idx on public.order_items (artwork_id);
create index if not exists order_history_idx on public.order_status_history (order_id, created_at);
create index if not exists coupon_usage_coupon_idx on public.coupon_usage (coupon_id, phone);
create index if not exists inventory_movements_idx on public.inventory_movements (artwork_id, created_at desc);
create index if not exists customer_addresses_user_idx on public.customer_addresses (user_id);
create index if not exists internal_notes_idx on public.internal_notes (entity, entity_id, created_at desc);
create index if not exists discounts_category_idx on public.discounts (category_id);
create index if not exists discounts_collection_idx on public.discounts (collection_id);
create index if not exists discounts_artwork_idx on public.discounts (artwork_id);
create index if not exists delivery_rates_zone_idx on public.delivery_rates (zone_id);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unpushed_idx on public.notifications (created_at) where pushed_at is null;
create index if not exists notification_reads_user_idx on public.notification_reads (user_id);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id) where is_active;
create index if not exists email_logs_created_idx on public.email_logs (created_at desc);
create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc);
