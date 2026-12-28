-- ============================================================
-- Removes what supabase/dev-seeds/owner-dashboard.sql added. LOCAL ONLY, APPLIED BY HAND.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -q -v ON_ERROR_STOP=1 \
--     < supabase/dev-seeds/owner-dashboard.cleanup.sql
--
-- It deletes the rows whose ids start `a1e8` (and the `test_…_owner_…` ledger rows), plus what
-- cannot outlive them: anything made in the app afterward that hangs off a seeded row (an order
-- placed on a seeded listing, a conversation about one, a message in a seeded conversation, a
-- notification that links to one) and everything belonging to the four members the seed added
-- (nora, ben, walt and rex @nessi.test). Nothing else is touched: the owner's account, their own
-- listing, cart lines, addresses and history from before the seed stay as they were.
--
-- Counters go back the way they went up: follower, saved and review numbers through the same
-- triggers, and each sale the seed counted is taken off its seller or shop here.
--
-- Safe to run twice, and safe to run when the seed was never applied. One transaction.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test') THEN
    RAISE EXCEPTION 'owner-dashboard.cleanup.sql is local only: this database has no seeded members';
  END IF;
END
$$;

-- The orders to remove: the seeded ones, and any placed later on a seeded listing.
CREATE TEMP TABLE _gone_orders ON COMMIT DROP AS
SELECT o.id, o.seller_id, o.shop_id, o.sale_counted_at, o.stripe_payment_intent_id
FROM public.orders o
WHERE o.id::text LIKE 'a1e8%' OR o.listing_id::text LIKE 'a1e8%';

-- Take each counted sale off its seller or shop (count_released_sale added one per released
-- order). The members and shops triggers only let this column change with the flag on.
DO $$
BEGIN
  PERFORM set_config('nessi.sales_count', 'on', true);

  UPDATE public.shops s
  SET total_transactions = GREATEST(s.total_transactions - c.n, 0)
  FROM (SELECT shop_id, count(*) AS n FROM _gone_orders
        WHERE sale_counted_at IS NOT NULL AND shop_id IS NOT NULL GROUP BY shop_id) c
  WHERE s.id = c.shop_id;

  UPDATE public.members m
  SET total_transactions = GREATEST(m.total_transactions - c.n, 0)
  FROM (SELECT seller_id, count(*) AS n FROM _gone_orders
        WHERE sale_counted_at IS NOT NULL AND shop_id IS NULL AND seller_id IS NOT NULL GROUP BY seller_id) c
  WHERE m.id = c.seller_id;

  PERFORM set_config('nessi.sales_count', 'off', true);
END
$$;

-- Notifications: the seeded ones, and any that point at a seeded row.
DELETE FROM public.notifications n
WHERE n.id::text LIKE 'a1e8%'
   OR n.data->>'order_id' LIKE 'a1e8%'
   OR n.data->>'listing_id' LIKE 'a1e8%'
   OR n.data->>'thread_id' LIKE 'a1e8%'
   OR n.data->>'offer_id' LIKE 'a1e8%'
   OR n.data->>'order_id' IN (SELECT id::text FROM _gone_orders);

-- Reviews (the trigger refreshes each seller's count and average), reports, then the orders.
DELETE FROM public.reviews r
WHERE r.id::text LIKE 'a1e8%' OR r.order_id IN (SELECT id FROM _gone_orders);

DELETE FROM public.order_disputes d
WHERE d.id::text LIKE 'a1e8%' OR d.order_id IN (SELECT id FROM _gone_orders);

-- Conversations: participants, messages and offers go with their thread.
DELETE FROM public.message_threads t
WHERE t.id::text LIKE 'a1e8%' OR t.listing_id::text LIKE 'a1e8%';

DELETE FROM public.test_payments p
WHERE p.id LIKE 'test\_%\_owner\_%'
   OR p.payment_intent_id LIKE 'test\_pi\_owner\_%';

DELETE FROM public.orders o WHERE o.id IN (SELECT id FROM _gone_orders);

-- Saves and follows (their triggers put the counts back), and the rest of the owner's rows.
DELETE FROM public.watchers WHERE id::text LIKE 'a1e8%';
DELETE FROM public.follows WHERE id::text LIKE 'a1e8%';
DELETE FROM public.addresses WHERE id::text LIKE 'a1e8%';
DELETE FROM public.cart_items WHERE id::text LIKE 'a1e8%';
DELETE FROM public.recently_viewed WHERE id::text LIKE 'a1e8%';
DELETE FROM public.member_blocks WHERE id::text LIKE 'a1e8%';
DELETE FROM public.flags WHERE id::text LIKE 'a1e8%';
DELETE FROM public.reservations WHERE id::text LIKE 'a1e8%';
DELETE FROM public.shop_invites WHERE id::text LIKE 'a1e8%';
DELETE FROM public.price_drop_notifications WHERE id::text LIKE 'a1e8%';

-- Listings: photos, saves, cart lines, views, offers, holds and price drops go with each one.
DELETE FROM public.listing_photos WHERE listing_id::text LIKE 'a1e8%';
DELETE FROM public.listings WHERE id::text LIKE 'a1e8%';

-- The four added members. Deleting the auth user removes the member row, their slug and
-- everything of theirs that is left.
DELETE FROM auth.users WHERE id::text LIKE 'a1e80020-%';

DO $$
DECLARE
  left_over text;
BEGIN
  SELECT string_agg(t || ' ' || n, ', ') INTO left_over
  FROM (
    SELECT 'listings' AS t, count(*) AS n FROM public.listings WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'listing_photos', count(*) FROM public.listing_photos WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'orders', count(*) FROM public.orders WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'reviews', count(*) FROM public.reviews WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'order_disputes', count(*) FROM public.order_disputes WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'message_threads', count(*) FROM public.message_threads WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'message_thread_participants', count(*) FROM public.message_thread_participants WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'messages', count(*) FROM public.messages WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'offers', count(*) FROM public.offers WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'notifications', count(*) FROM public.notifications WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'watchers', count(*) FROM public.watchers WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'follows', count(*) FROM public.follows WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'members', count(*) FROM public.members WHERE id::text LIKE 'a1e8%'
    UNION ALL SELECT 'slugs', count(*) FROM public.slugs WHERE entity_id::text LIKE 'a1e8%'
    UNION ALL SELECT 'test_payments', count(*) FROM public.test_payments WHERE id LIKE 'test\_%\_owner\_%'
  ) x
  WHERE n > 0;
  IF left_over IS NOT NULL THEN
    RAISE EXCEPTION 'owner-dashboard.cleanup.sql: rows are left behind: %', left_over;
  END IF;
END
$$;

COMMIT;
