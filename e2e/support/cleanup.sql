begin;

create temp table e2e_members on commit drop as
  select id from auth.users where email like 'e2e-%@nessi.test';

create temp table e2e_shops on commit drop as
  select id from public.shops
  where owner_id in (select id from e2e_members) or shop_name like 'E2E Tackle %';

create temp table e2e_listings on commit drop as
  select id from public.listings
  where seller_id in (select id from e2e_members)
     or member_id in (select id from e2e_members)
     or shop_id in (select id from e2e_shops)
     or title ~ ' e2e[0-9a-z]+$';

create temp table e2e_orders on commit drop as
  select id, checkout_id, stripe_payment_intent_id from public.orders
  where listing_id in (select id from e2e_listings)
     or buyer_id in (select id from e2e_members)
     or seller_id in (select id from e2e_members);

create temp table e2e_checkouts on commit drop as
  select id, payment_intent_id from public.checkouts
  where buyer_id in (select id from e2e_members)
     or id in (select checkout_id from e2e_orders);

delete from public.test_payments
  where payment_intent_id in (select payment_intent_id from e2e_checkouts)
     or id in (select payment_intent_id from e2e_checkouts)
     or payment_intent_id in (select stripe_payment_intent_id from e2e_orders)
     or id in (select stripe_payment_intent_id from e2e_orders);
-- Notifications sent to seeded members (the seller of a journey's order) outlive the order: the
-- hub's activity feed filled with "Journey test" rows. Before the orders and listings go.
delete from public.notifications
  where data->>'order_id' in (select id::text from e2e_orders)
     or data->>'listing_id' in (select id::text from e2e_listings)
     or user_id in (select id from e2e_members);
delete from public.orders where id in (select id from e2e_orders);      -- reviews, disputes cascade
delete from public.checkouts where id in (select id from e2e_checkouts);
delete from public.message_threads
  where listing_id in (select id from e2e_listings)
     or created_by in (select id from e2e_members);                       -- messages, offers cascade
delete from public.listings where id in (select id from e2e_listings); -- photos, carts, holds cascade
delete from public.slugs
  where entity_id in (select id from e2e_members) or entity_id in (select id from e2e_shops);
delete from public.shops where id in (select id from e2e_shops);        -- members, invites, roles cascade
delete from auth.users where id in (select id from e2e_members);        -- members and the rest cascade

-- Photos and avatars, keyed by the member or shop id. Local storage refuses direct deletes
-- unless this transaction allows them.
set local storage.allow_delete_query = 'true';
delete from storage.objects
  where (bucket_id = 'listing-images' and split_part(name, '/', 1)::text in (select id::text from e2e_members))
     or (bucket_id = 'profile-assets' and split_part(name, '/', 2) in (
          select id::text from e2e_members union all select id::text from e2e_shops));

commit;
