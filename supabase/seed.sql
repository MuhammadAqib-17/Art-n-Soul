-- Starting values for the dashboard. Anything that already exists is left alone.
-- Demonstration artworks, offers and images are added by `npm run supabase:seed`,
-- because image files cannot be uploaded from SQL.
insert into public.website_settings (key, value) values
  ('announcement', '{"enabled": true, "text": "Original paintings, made by hand. Cash on delivery across Pakistan.", "href": "/custom-art"}'),
  ('contact', '{"whatsapp": "", "email": "", "instagram": "", "tiktok": "", "facebook": "", "location": ""}'),
  ('content', '{"hero_heading": "", "hero_text": "", "about_text": "", "commissions_open": true}'),
  ('custom_cta', '{"heading": "", "text": "", "button": ""}'),
  ('delivery', '{"default_charge": 350, "free_from": null, "estimate": "4 to 7 working days", "pickup_enabled": false, "pickup_address": "", "reservation_hours": 48, "low_stock": 1, "couriers": ["TCS", "Leopards Courier", "M&P"]}'),
  ('policies', '{"shipping": "", "returns": ""}'),
  ('seo', '{"title": "", "description": ""}'),
  ('email', '{"admin": true, "customer": true}')
on conflict (key) do nothing;

insert into public.homepage_sections (key, position) values
  ('new_arrivals', 1), ('categories', 2), ('collections', 3), ('promo', 4), ('featured', 5), ('offers', 6), ('custom', 7),
  ('artist', 8), ('gallery', 9), ('services', 10), ('closeup', 11), ('social', 12), ('contact', 13)
on conflict (key) do nothing;

insert into public.message_templates (key, label, used_for, position, body) values
  ('order_confirm', 'Confirm the order', 'order', 1, E'Assalam o Alaikum {customer_name}, this is {brand}. Thank you for order {order_number}: {artwork_name}, {price} cash on delivery. Can you please confirm it, and that this address is right?\n{address}'),
  ('order_delivery', 'Check delivery details', 'order', 2, E'Hello {customer_name}, we are getting order {order_number} ready. Is someone at this address to receive it and pay {price} in cash?\n{address}'),
  ('order_tracking', 'Share tracking', 'order', 3, E'Hello {customer_name}, order {order_number} is on its way with {courier}. Tracking number: {tracking_number}. Please keep {price} ready in cash.\n{tracking_link}'),
  ('request_hello', 'First reply', 'request', 1, 'Assalam o Alaikum {customer_name}, this is {brand}. Thank you for your custom artwork request {request_number}. May I ask you a few questions about it?'),
  ('request_price', 'Share the agreed price', 'request', 2, 'Hello {customer_name}, for your custom artwork {request_number}: the price is {price}, plus {delivery_charge} for delivery, and it should be ready around {ready_date}. Shall I begin?'),
  ('request_ready', 'Artwork is ready', 'request', 3, 'Hello {customer_name}, your artwork {request_number} is finished! May I have your full address, so I can arrange delivery? You pay {price} in cash when it arrives.'),
  ('customer_hello', 'Say hello', 'customer', 1, 'Assalam o Alaikum {customer_name}, this is {brand}.')
on conflict (key) do nothing;

do $$
declare zone uuid;
begin
  if not exists (select 1 from public.delivery_zones) then
    insert into public.delivery_zones (name, charge, estimate, position) values ('Major cities', 300, '3 to 5 working days', 1) returning id into zone;
    insert into public.delivery_rates (zone_id, city)
    select zone, c from unnest(array['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Hyderabad']) c
    on conflict do nothing;
  end if;
end $$;
