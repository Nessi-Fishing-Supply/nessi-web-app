-- ============================================================
-- Notification backfill for UI/UX audits. LOCAL ONLY, APPLIED BY HAND, after audit-density.sql
-- (and journey-states.sql, if used).
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/audit-notifications.sql
--
-- The seeded orders were inserted directly, so none of the notifications the app writes as an
-- order moves (item_sold, order_shipped, order_delivered, order_released) exist for them, and the
-- account hub's Activity reads "No activity" for every seeded seller. This writes, for each order
-- of the last 60 days, the rows the app would have written, dated when the step happened, with
-- the same titles and links (`notificationLinks.sellerOrder` / `buyerOrder`). Rows older than a
-- week are marked read.
--
-- Safe to apply twice: a row is skipped when that member already has that type for that order.
-- One transaction. Refuses to run on a database without the local seed.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test') THEN
    RAISE EXCEPTION 'audit-notifications.sql is local only: supabase/seed.sql has not been applied';
  END IF;
END
$$;

WITH recent AS (
  SELECT o.*, l.title AS listing_title
  FROM public.orders o
  JOIN public.listings l ON l.id = o.listing_id
  WHERE o.created_at > now() - interval '60 days'
),
events AS (
  -- The seller: it sold.
  SELECT seller_id AS user_id, 'item_sold' AS type, 'You Made a Sale' AS title,
         listing_title || ' sold. Ship it or arrange the pickup.' AS body,
         id AS order_id, '/dashboard/sales?orderId=' || id AS link, created_at AS at
  FROM recent WHERE seller_id IS NOT NULL
  UNION ALL
  -- The buyer: it shipped.
  SELECT buyer_id, 'order_shipped', 'Your Order Shipped',
         listing_title || ' is on its way' || COALESCE(' (' || carrier || ')', '') || '.',
         id, '/dashboard/orders?orderId=' || id, shipped_at
  FROM recent WHERE buyer_id IS NOT NULL AND shipped_at IS NOT NULL
  UNION ALL
  -- The seller: the buyer has it.
  SELECT seller_id, 'order_delivered', 'The Buyer Confirmed It Arrived',
         listing_title || ': payment releases when they accept, or after the 3-day check.',
         id, '/dashboard/sales?orderId=' || id, delivered_at
  FROM recent WHERE seller_id IS NOT NULL AND delivered_at IS NOT NULL
  UNION ALL
  -- Both: released.
  SELECT seller_id, 'order_released', 'Payment Released',
         listing_title || ': released from the hold. Sales shows when it’s paid out.',
         id, '/dashboard/sales?orderId=' || id, released_at
  FROM recent WHERE seller_id IS NOT NULL AND released_at IS NOT NULL
  UNION ALL
  SELECT buyer_id, 'order_released', 'Order Complete',
         listing_title || ': the seller has been paid. You can leave a review.',
         id, '/dashboard/orders?orderId=' || id, released_at
  FROM recent WHERE buyer_id IS NOT NULL AND released_at IS NOT NULL
)
INSERT INTO public.notifications (user_id, type, title, body, data, link, is_read, created_at)
SELECT e.user_id, e.type, e.title, e.body, jsonb_build_object('order_id', e.order_id), e.link,
       e.at < now() - interval '7 days', e.at
FROM events e
WHERE e.at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.notifications n
    WHERE n.user_id = e.user_id AND n.type = e.type AND n.data->>'order_id' = e.order_id::text
  );

COMMIT;
