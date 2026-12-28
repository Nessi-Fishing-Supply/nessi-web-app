-- ============================================================
-- Journey-state seed: every order stage, offers and price drops. LOCAL ONLY, APPLIED BY HAND.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/journey-states.sql
--
-- Apply on top of supabase/seed.sql + supabase/seeds/audit-density.sql. Without it, most order
-- screens can only be reached by paying (see NESSI_TEST_PAYMENTS in src/features/checkout/CLAUDE.md)
-- and then waiting days for windows to pass. It adds:
--
--   Orders (buyer → seller), each on its own new sold listing:
--     01 paid, awaiting shipment            Dana  → Priya
--     02 shipped with tracking              Dana  → Ozark Bait & Barrel (Hank's shop)
--     03 delivered, inside its 3-day window Dana  → Tom
--     04 delivered, window expired          Kyle  → Priya   (the release cron would pay it)
--     05 released, no review yet            Dana  → Priya
--     06 released, reviewed (5 stars)       Dana  → Ozark Bait & Barrel
--     07 disputed                           Kyle  → Tom
--     08 refunded                           Kyle  → Ozark Bait & Barrel
--     09 pickup, awaiting pickup            Dana  → Tom
--     10 pickup, picked up (window open)    Kyle  → Priya
--   Offers: Dana's open offer on Priya's TFO rod; Kyle's offer on Tom's Fenwick, countered by Tom.
--   Price drops: five active listings repriced lower, with a price_drop_notifications row each,
--   so Home's "Price drops" row renders.
--
-- TEST DATA MARKERS. Every row this file creates has an id starting `7e570` ("test"); every
-- payment id is `test_pi_seed_…`, and the matching ledger rows in public.test_payments are
-- `test_pi_seed_…` / `test_tr_seed_…` / `test_re_seed_…`, the same prefixes the local test
-- payment provider uses. Price-drop rows are marked processed, so the cron emails nobody.
--
-- Review aggregates (members/shops review_count, average_rating) are kept by the reviews
-- trigger, so they stay consistent with the rows.
--
-- Safe to apply twice: fixed ids with ON CONFLICT DO NOTHING; the repricing runs only when its
-- marker row is missing. Timestamps are relative to now() at first apply. One transaction.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'hank@nessi.test') THEN
    RAISE EXCEPTION 'journey-states.sql is local only: apply supabase/seed.sql and supabase/seeds/audit-density.sql first';
  END IF;
END
$$;

-- People (from the seeds)
--   Dana  11111111-1111-1111-1111-111111111111  buyer
--   Kyle  22222222-2222-2222-2222-222222222222  buyer
--   Priya 55550004-0000-4000-8000-000000000004  member seller
--   Tom   55550003-0000-4000-8000-000000000003  member seller
--   Hank  55550001-0000-4000-8000-000000000001  owns shop Ozark Bait & Barrel 66660001-…

-- ------------------------------------------------------------
-- 1. The listings the orders bought (sold, or reserved stock gone)
-- ------------------------------------------------------------

INSERT INTO public.listings (
  id, title, description, member_id, shop_id, seller_id, category, condition, price_cents,
  status, cover_photo_url, brand, quantity, shipping_paid_by, shipping_price_cents,
  location_city, location_state, local_pickup, is_visible, published_at, sold_at, created_at
)
VALUES
  ('7e570001-0000-4000-8000-000000000001', 'Shimano Curado DC 150 (test order)', 'Journey seed.',
   '55550004-0000-4000-8000-000000000004', NULL, '55550004-0000-4000-8000-000000000004',
   'reels', 'like_new', 21000, 'sold',
   'https://images.unsplash.com/photo-1583249598754-b7a2f59651fb?w=1200&q=75&fm=jpg&fit=crop',
   'Shimano', 1, 'buyer', 1200, 'Lyons', 'CO', false, true,
   now() - interval '9 days', now() - interval '1 day', now() - interval '9 days'),
  ('7e570001-0000-4000-8000-000000000002', 'Plano 3700 tackle box set (test order)', 'Journey seed.',
   NULL, '66660001-0000-4000-8000-000000000001', '55550001-0000-4000-8000-000000000001',
   'tackle', 'good', 6500, 'sold',
   'https://images.unsplash.com/photo-1783464553837-c6829805772d?w=1200&q=75&fm=jpg&fit=crop',
   'Plano', 1, 'buyer', 900, 'Branson', 'MO', false, true,
   now() - interval '12 days', now() - interval '4 days', now() - interval '12 days'),
  ('7e570001-0000-4000-8000-000000000003', 'Penn Battle III 4000 (test order)', 'Journey seed.',
   '55550003-0000-4000-8000-000000000003', NULL, '55550003-0000-4000-8000-000000000003',
   'reels', 'good', 9000, 'sold',
   'https://images.unsplash.com/photo-1650081484358-b338642813c0?w=1200&q=75&fm=jpg&fit=crop',
   'Penn', 1, 'seller', 0, 'Duluth', 'MN', false, true,
   now() - interval '14 days', now() - interval '7 days', now() - interval '14 days'),
  ('7e570001-0000-4000-8000-000000000004', 'Redington Path 9ft 8wt (test order)', 'Journey seed.',
   '55550004-0000-4000-8000-000000000004', NULL, '55550004-0000-4000-8000-000000000004',
   'rods', 'like_new', 12500, 'sold',
   'https://images.unsplash.com/photo-1636404052981-a107622e09e0?w=1200&q=75&fm=jpg&fit=crop',
   'Redington', 1, 'buyer', 1500, 'Lyons', 'CO', false, true,
   now() - interval '20 days', now() - interval '12 days', now() - interval '20 days'),
  ('7e570001-0000-4000-8000-000000000005', 'Simms Freestone waders, M (test order)', 'Journey seed.',
   '55550004-0000-4000-8000-000000000004', NULL, '55550004-0000-4000-8000-000000000004',
   'apparel', 'good', 11000, 'sold',
   'https://images.unsplash.com/photo-1527906006592-285d9a58ef10?w=1200&q=75&fm=jpg&fit=crop',
   'Simms', 1, 'buyer', 1100, 'Lyons', 'CO', false, true,
   now() - interval '30 days', now() - interval '20 days', now() - interval '30 days'),
  ('7e570001-0000-4000-8000-000000000006', 'Strike King crankbait lot, 24 pcs (test order)', 'Journey seed.',
   NULL, '66660001-0000-4000-8000-000000000001', '55550001-0000-4000-8000-000000000001',
   'lures', 'good', 4800, 'sold',
   'https://images.unsplash.com/photo-1695189545827-43ca5dc1629f?w=1200&q=75&fm=jpg&fit=crop',
   'Strike King', 1, 'buyer', 600, 'Branson', 'MO', false, true,
   now() - interval '34 days', now() - interval '25 days', now() - interval '34 days'),
  ('7e570001-0000-4000-8000-000000000007', 'Garmin Striker 4 (test order)', 'Journey seed.',
   '55550003-0000-4000-8000-000000000003', NULL, '55550003-0000-4000-8000-000000000003',
   'electronics', 'fair', 8000, 'sold',
   'https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&q=75&fm=jpg&fit=crop',
   'Garmin', 1, 'buyer', 1000, 'Duluth', 'MN', false, true,
   now() - interval '24 days', now() - interval '16 days', now() - interval '24 days'),
  ('7e570001-0000-4000-8000-000000000008', 'Berkley PowerBait assortment (test order)', 'Journey seed.',
   NULL, '66660001-0000-4000-8000-000000000001', '55550001-0000-4000-8000-000000000001',
   'tackle', 'new_without_tags', 3200, 'sold',
   'https://images.unsplash.com/photo-1586920917141-71ffe0798441?w=1200&q=75&fm=jpg&fit=crop',
   'Berkley', 1, 'buyer', 500, 'Branson', 'MO', false, true,
   now() - interval '18 days', now() - interval '13 days', now() - interval '18 days'),
  ('7e570001-0000-4000-8000-000000000009', 'Old Town Sportsman 106 kayak (test order)', 'Journey seed.',
   '55550003-0000-4000-8000-000000000003', NULL, '55550003-0000-4000-8000-000000000003',
   'watercraft', 'good', 89000, 'sold',
   'https://images.unsplash.com/photo-1606370889351-6ee4e339312d?w=1200&q=75&fm=jpg&fit=crop',
   'Old Town', 1, NULL, NULL, 'Duluth', 'MN', true, true,
   now() - interval '6 days', now() - interval '2 days', now() - interval '6 days'),
  ('7e570001-0000-4000-8000-000000000010', 'Minn Kota Endura C2 trolling motor (test order)', 'Journey seed.',
   '55550004-0000-4000-8000-000000000004', NULL, '55550004-0000-4000-8000-000000000004',
   'electronics', 'good', 15500, 'sold',
   'https://images.unsplash.com/photo-1689709112699-779cbf0eb1f5?w=1200&q=75&fm=jpg&fit=crop',
   'Minn Kota', 1, NULL, NULL, 'Lyons', 'CO', true, true,
   now() - interval '8 days', now() - interval '3 days', now() - interval '8 days')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 2. Orders, one per lifecycle stage
--    amount_cents = price + shipping; nessi_fee_cents = 6% of the price ($0.99 floor < $15)
-- ------------------------------------------------------------

INSERT INTO public.orders (
  id, listing_id, buyer_id, buyer_email, seller_id, stripe_payment_intent_id,
  amount_cents, nessi_fee_cents, shipping_cost_cents, status, escrow_status, shipping_address,
  fulfillment_method, carrier, tracking_number, shipped_at, delivered_at, verification_deadline,
  buyer_accepted_at, released_at, created_at
)
VALUES
  -- 01 paid, awaiting shipment
  ('7e570002-0000-4000-8000-000000000001', '7e570001-0000-4000-8000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'dana@nessi.test', '55550004-0000-4000-8000-000000000004',
   'test_pi_seed_01', 22200, 1260, 1200, 'paid', 'held',
   '{"name":"Dana Whitfield","line1":"14 Lakeview Dr","line2":null,"city":"Duluth","state":"MN","zip":"55802","country":"US"}',
   'shipping', NULL, NULL, NULL, NULL, NULL, NULL, NULL, now() - interval '1 day'),
  -- 02 shipped with tracking
  ('7e570002-0000-4000-8000-000000000002', '7e570001-0000-4000-8000-000000000002',
   '11111111-1111-1111-1111-111111111111', 'dana@nessi.test', '55550001-0000-4000-8000-000000000001',
   'test_pi_seed_02', 7400, 390, 900, 'shipped', 'held',
   '{"name":"Dana Whitfield","line1":"14 Lakeview Dr","line2":null,"city":"Duluth","state":"MN","zip":"55802","country":"US"}',
   'shipping', 'USPS', '9400111899223344556677', now() - interval '2 days', NULL, NULL, NULL, NULL,
   now() - interval '4 days'),
  -- 03 delivered, inside its 3-day window
  ('7e570002-0000-4000-8000-000000000003', '7e570001-0000-4000-8000-000000000003',
   '11111111-1111-1111-1111-111111111111', 'dana@nessi.test', '55550003-0000-4000-8000-000000000003',
   'test_pi_seed_03', 9000, 540, 0, 'delivered', 'held',
   '{"name":"Dana Whitfield","line1":"14 Lakeview Dr","line2":null,"city":"Duluth","state":"MN","zip":"55802","country":"US"}',
   'shipping', 'UPS', '1Z999AA10123456784', now() - interval '5 days', now() - interval '1 day',
   now() + interval '2 days', NULL, NULL, now() - interval '7 days'),
  -- 04 delivered, window expired (the auto-release cron would release it)
  ('7e570002-0000-4000-8000-000000000004', '7e570001-0000-4000-8000-000000000004',
   '22222222-2222-2222-2222-222222222222', 'kyle@nessi.test', '55550004-0000-4000-8000-000000000004',
   'test_pi_seed_04', 14000, 750, 1500, 'delivered', 'held',
   '{"name":"Kyle Brandt","line1":"402 River Rd","line2":"Apt 3","city":"Missoula","state":"MT","zip":"59801","country":"US"}',
   'shipping', 'FedEx', '771234567890', now() - interval '9 days', now() - interval '4 days',
   now() - interval '1 day', NULL, NULL, now() - interval '12 days'),
  -- 05 released, no review yet
  ('7e570002-0000-4000-8000-000000000005', '7e570001-0000-4000-8000-000000000005',
   '11111111-1111-1111-1111-111111111111', 'dana@nessi.test', '55550004-0000-4000-8000-000000000004',
   'test_pi_seed_05', 12100, 660, 1100, 'released', 'released',
   '{"name":"Dana Whitfield","line1":"14 Lakeview Dr","line2":null,"city":"Duluth","state":"MN","zip":"55802","country":"US"}',
   'shipping', 'USPS', '9400111899220000000005', now() - interval '17 days', now() - interval '12 days',
   now() - interval '9 days', now() - interval '11 days', now() - interval '11 days',
   now() - interval '20 days'),
  -- 06 released, reviewed
  ('7e570002-0000-4000-8000-000000000006', '7e570001-0000-4000-8000-000000000006',
   '11111111-1111-1111-1111-111111111111', 'dana@nessi.test', '55550001-0000-4000-8000-000000000001',
   'test_pi_seed_06', 5400, 288, 600, 'released', 'released',
   '{"name":"Dana Whitfield","line1":"14 Lakeview Dr","line2":null,"city":"Duluth","state":"MN","zip":"55802","country":"US"}',
   'shipping', 'USPS', '9400111899220000000006', now() - interval '22 days', now() - interval '18 days',
   now() - interval '15 days', now() - interval '17 days', now() - interval '17 days',
   now() - interval '25 days'),
  -- 07 disputed
  ('7e570002-0000-4000-8000-000000000007', '7e570001-0000-4000-8000-000000000007',
   '22222222-2222-2222-2222-222222222222', 'kyle@nessi.test', '55550003-0000-4000-8000-000000000003',
   'test_pi_seed_07', 9000, 480, 1000, 'disputed', 'disputed',
   '{"name":"Kyle Brandt","line1":"402 River Rd","line2":"Apt 3","city":"Missoula","state":"MT","zip":"59801","country":"US"}',
   'shipping', 'UPS', '1Z999AA10000000007', now() - interval '13 days', now() - interval '8 days',
   now() - interval '5 days', NULL, NULL, now() - interval '16 days'),
  -- 08 refunded
  ('7e570002-0000-4000-8000-000000000008', '7e570001-0000-4000-8000-000000000008',
   '22222222-2222-2222-2222-222222222222', 'kyle@nessi.test', '55550001-0000-4000-8000-000000000001',
   'test_pi_seed_08', 3700, 192, 500, 'refunded', 'refunded',
   '{"name":"Kyle Brandt","line1":"402 River Rd","line2":"Apt 3","city":"Missoula","state":"MT","zip":"59801","country":"US"}',
   'shipping', NULL, NULL, NULL, NULL, NULL, NULL, NULL, now() - interval '13 days'),
  -- 09 pickup, awaiting pickup
  ('7e570002-0000-4000-8000-000000000009', '7e570001-0000-4000-8000-000000000009',
   '11111111-1111-1111-1111-111111111111', 'dana@nessi.test', '55550003-0000-4000-8000-000000000003',
   'test_pi_seed_09', 89000, 5340, 0, 'paid', 'held', NULL,
   'pickup', NULL, NULL, NULL, NULL, NULL, NULL, NULL, now() - interval '2 days'),
  -- 10 pickup, picked up (buyer's window open)
  ('7e570002-0000-4000-8000-000000000010', '7e570001-0000-4000-8000-000000000010',
   '22222222-2222-2222-2222-222222222222', 'kyle@nessi.test', '55550004-0000-4000-8000-000000000004',
   'test_pi_seed_10', 15500, 930, 0, 'delivered', 'held', NULL,
   'pickup', NULL, NULL, NULL, now() - interval '1 day', now() + interval '2 days', NULL, NULL,
   now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;

-- The ledger rows a test payment would have left: one PaymentIntent per order, the transfers that
-- released 05 and 06 (keyed like real releases, so a retry finds them), and 08's refund.
INSERT INTO public.test_payments (id, kind, status, amount_cents, idempotency_key, payment_intent_id, metadata, created_at)
SELECT 'test_pi_seed_' || lpad(n::text, 2, '0'), 'payment_intent', 'succeeded', o.amount_cents,
       'seed:payment-intent:' || n, NULL, jsonb_build_object('seed', 'journey-states'), o.created_at
  FROM generate_series(1, 10) AS n
  JOIN public.orders o ON o.id = ('7e570002-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.test_payments (id, kind, status, amount_cents, idempotency_key, payment_intent_id, metadata, created_at)
VALUES
  ('test_tr_seed_05', 'transfer', 'paid', 12100 - 660, 'order-release:7e570002-0000-4000-8000-000000000005',
   'test_pi_seed_05', '{"order_id":"7e570002-0000-4000-8000-000000000005","destination":"test_acct_not_connected"}',
   now() - interval '11 days'),
  ('test_tr_seed_06', 'transfer', 'paid', 5400 - 288, 'order-release:7e570002-0000-4000-8000-000000000006',
   'test_pi_seed_06', '{"order_id":"7e570002-0000-4000-8000-000000000006","destination":"test_acct_not_connected"}',
   now() - interval '17 days'),
  ('test_re_seed_08', 'refund', 'succeeded', 3700, 'refund:test_pi_seed_08:full',
   'test_pi_seed_08', '{"reason":"seller_canceled"}', now() - interval '12 days')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 3. The review on order 06 (subject and title are filled by the reviews trigger; the
--    after-change trigger refreshes the shop's review_count and average_rating)
-- ------------------------------------------------------------

INSERT INTO public.reviews (id, order_id, reviewer_id, rating, body, subject_type, subject_id, listing_title, created_at)
VALUES
  ('7e570003-0000-4000-8000-000000000001', '7e570002-0000-4000-8000-000000000006',
   '11111111-1111-1111-1111-111111111111', 5,
   'Every crankbait was as pictured, hooks sharp, packed in a divided box. Fast shipping.',
   'shop', '66660001-0000-4000-8000-000000000001', '', now() - interval '16 days')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 4. Offers: one open, one countered
-- ------------------------------------------------------------

INSERT INTO public.message_threads (id, type, status, listing_id, created_by, created_at, updated_at)
VALUES
  ('7e570004-0000-4000-8000-000000000001', 'offer', 'active', 'b0000006-0000-4000-8000-000000000006',
   '11111111-1111-1111-1111-111111111111', now() - interval '3 hours', now() - interval '3 hours'),
  ('7e570004-0000-4000-8000-000000000002', 'offer', 'active', 'b0000004-0000-4000-8000-000000000004',
   '22222222-2222-2222-2222-222222222222', now() - interval '6 hours', now() - interval '6 hours')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.message_thread_participants (id, thread_id, member_id, role, context_type, context_id, joined_at)
VALUES
  ('7e570005-0000-4000-8000-000000000001', '7e570004-0000-4000-8000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'buyer', 'member', '11111111-1111-1111-1111-111111111111', now() - interval '3 hours'),
  ('7e570005-0000-4000-8000-000000000002', '7e570004-0000-4000-8000-000000000001',
   '55550004-0000-4000-8000-000000000004', 'seller', 'member', '55550004-0000-4000-8000-000000000004', now() - interval '3 hours'),
  ('7e570005-0000-4000-8000-000000000003', '7e570004-0000-4000-8000-000000000002',
   '22222222-2222-2222-2222-222222222222', 'buyer', 'member', '22222222-2222-2222-2222-222222222222', now() - interval '6 hours'),
  ('7e570005-0000-4000-8000-000000000004', '7e570004-0000-4000-8000-000000000002',
   '55550003-0000-4000-8000-000000000003', 'seller', 'member', '55550003-0000-4000-8000-000000000003', now() - interval '6 hours')
ON CONFLICT (id) DO NOTHING;

-- buyer_id / seller_id are always the listing's buyer and seller; offered_by says who made each
-- offer (migration 20261203000200). Tom's counter is addressed to Kyle.
INSERT INTO public.offers (id, thread_id, listing_id, buyer_id, seller_id, offered_by, amount_cents, status, expires_at, parent_offer_id, created_at)
VALUES
  ('7e570006-0000-4000-8000-000000000001', '7e570004-0000-4000-8000-000000000001',
   'b0000006-0000-4000-8000-000000000006', '11111111-1111-1111-1111-111111111111',
   '55550004-0000-4000-8000-000000000004', '11111111-1111-1111-1111-111111111111', 12500, 'pending',
   now() + interval '21 hours', NULL, now() - interval '3 hours'),
  ('7e570006-0000-4000-8000-000000000002', '7e570004-0000-4000-8000-000000000002',
   'b0000004-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222',
   '55550003-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', 3000, 'countered',
   now() + interval '18 hours', NULL, now() - interval '6 hours'),
  ('7e570006-0000-4000-8000-000000000003', '7e570004-0000-4000-8000-000000000002',
   'b0000004-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222',
   '55550003-0000-4000-8000-000000000003', '55550003-0000-4000-8000-000000000003', 3500, 'pending',
   now() + interval '22 hours', '7e570006-0000-4000-8000-000000000002', now() - interval '2 hours')
ON CONFLICT (id) DO NOTHING;

-- Messages last: their insert triggers set the thread preview and unread counts.
INSERT INTO public.messages (id, thread_id, sender_id, content, type, metadata, created_at)
VALUES
  ('7e570007-0000-4000-8000-000000000001', '7e570004-0000-4000-8000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'Offer: $125.00', 'offer_node',
   jsonb_build_object('offer_id', '7e570006-0000-4000-8000-000000000001', 'amount_cents', 12500,
     'original_price_cents', 15000, 'status', 'pending', 'expires_at', now() + interval '21 hours'),
   now() - interval '3 hours'),
  ('7e570007-0000-4000-8000-000000000002', '7e570004-0000-4000-8000-000000000002',
   '22222222-2222-2222-2222-222222222222', 'Offer: $30.00', 'offer_node',
   jsonb_build_object('offer_id', '7e570006-0000-4000-8000-000000000002', 'amount_cents', 3000,
     'original_price_cents', 4000, 'status', 'countered', 'expires_at', now() + interval '18 hours'),
   now() - interval '6 hours'),
  ('7e570007-0000-4000-8000-000000000003', '7e570004-0000-4000-8000-000000000002',
   '55550003-0000-4000-8000-000000000003', 'Offer: $35.00', 'offer_node',
   jsonb_build_object('offer_id', '7e570006-0000-4000-8000-000000000003', 'amount_cents', 3500,
     'original_price_cents', 4000, 'status', 'pending', 'expires_at', now() + interval '22 hours'),
   now() - interval '2 hours')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 5. Price drops: reprice five active listings, once
--    The listings trigger writes its own price_drop_notifications row; that row is swapped for
--    a marked one (fixed id, processed, dated a few days back) so it reads as test data and the
--    cron sends no email.
-- ------------------------------------------------------------

DO $$
DECLARE
  drop_row record;
  old_price integer;
BEGIN
  FOR drop_row IN
    SELECT * FROM (VALUES
      ('7e570008-0000-4000-8000-000000000001'::uuid, 'b0000001-0000-4000-8000-000000000001'::uuid, 22500, 2),
      ('7e570008-0000-4000-8000-000000000002'::uuid, 'b0000003-0000-4000-8000-000000000003'::uuid, 36000, 3),
      ('7e570008-0000-4000-8000-000000000003'::uuid, 'b0000005-0000-4000-8000-000000000005'::uuid, 26500, 4),
      ('7e570008-0000-4000-8000-000000000004'::uuid, 'b0000009-0000-4000-8000-000000000009'::uuid, 9900, 5),
      ('7e570008-0000-4000-8000-000000000005'::uuid, 'b0000011-0000-4000-8000-000000000011'::uuid, 13900, 6)
    ) AS t(drop_id, listing_id, new_price, days_ago)
  LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.price_drop_notifications WHERE id = drop_row.drop_id);

    SELECT price_cents INTO old_price FROM public.listings
     WHERE id = drop_row.listing_id AND status = 'active' AND deleted_at IS NULL;
    CONTINUE WHEN old_price IS NULL OR old_price <= drop_row.new_price;

    UPDATE public.listings SET price_cents = drop_row.new_price WHERE id = drop_row.listing_id;
    DELETE FROM public.price_drop_notifications
     WHERE listing_id = drop_row.listing_id AND created_at = now();

    INSERT INTO public.price_drop_notifications (id, listing_id, old_price_cents, new_price_cents, processed, created_at)
    VALUES (drop_row.drop_id, drop_row.listing_id, old_price, drop_row.new_price, true,
            now() - make_interval(days => drop_row.days_ago));
  END LOOP;
END
$$;

COMMIT;
