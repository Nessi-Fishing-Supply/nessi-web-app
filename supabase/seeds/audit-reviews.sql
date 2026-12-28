-- ============================================================
-- Reviews seed for UI/UX audits. LOCAL ONLY, APPLIED BY HAND, after audit-density.sql.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/audit-reviews.sql
--
-- Before reviews existed, seed.sql and audit-density.sql wrote `review_count` / `average_rating`
-- straight onto the shop rows ("132 reviews", 4.9) with nothing behind them. Migration
-- 20261201000100_reviews.sql reset every counter to the empty table; this file gives the seeded
-- sellers real review rows, so the counters the trigger computes describe something.
--
-- A review needs a released order, and an order needs a listing. So this builds, per review:
--   * a listing: one of the 12 sold listings already in the density seed, or an older sale that
--     the seller has since archived (c0000000-…-00NN, status 'archived', so it shows up on no
--     browse surface and leaves the active / sold counts the audit captures rely on unchanged);
--   * a released order on it (d0000000-…-00NN), buyer accepted, funds moved;
--   * the buyer's review, a day after release.
--
-- 39 reviews across 4 shops and 7 members. Ratings are mostly 4s and 5s with a 3 and a 2 among
-- them, which is what an honest marketplace looks like. Sam Whitehorse sells and has no review
-- (the empty state), and so does every shop owner's personal profile.
--
-- Two released orders are left UNREVIEWED so the "Leave a review" flow can be exercised:
--   dana@nessi.test  bought "Redington Behemoth 5/6" from Osprey Tackle   (order d…01)
--   dev@nessi.test   bought "Korkers wading boots" from Sam Whitehorse    (order d…08)
-- Both sign in with password123.
--
-- Safe to apply twice: fixed ids with ON CONFLICT DO NOTHING throughout. The whole file is one
-- transaction and ends by checking that every member and shop counter matches its rows.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test')
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'hank@nessi.test') THEN
    RAISE EXCEPTION 'audit-reviews.sql is local only: apply supabase/seed.sql and supabase/seeds/audit-density.sql first';
  END IF;
  IF to_regclass('public.reviews') IS NULL THEN
    RAISE EXCEPTION 'audit-reviews.sql needs migration 20261201000100_reviews.sql';
  END IF;
END
$$;

-- 1. The data table. `existing_listing` is set for the density seed's sold listings; otherwise the
--    row describes an archived listing this file creates.
CREATE TEMP TABLE _seed_reviews (
  n                INT PRIMARY KEY,
  existing_listing UUID,
  title            TEXT,
  category         listing_category,
  condition        listing_condition,
  price_cents      INT,
  seller_id        UUID,
  shop_id          UUID,
  city             TEXT,
  state            TEXT,
  buyer_id         UUID NOT NULL,
  days_ago         INT NOT NULL,
  rating           SMALLINT,
  body             TEXT
) ON COMMIT DROP;

INSERT INTO _seed_reviews VALUES
  -- Sold listings already in audit-density.sql
  (1,  'a0000008-0000-4000-8000-000000000008', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '11111111-1111-1111-1111-111111111111', 20, NULL, NULL),
  (2,  'a0000009-0000-4000-8000-000000000009', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '22222222-2222-2222-2222-222222222222', 80, 5,
       'Rod showed up exactly as described. Dana double-boxed it in a PVC tube and the tip was perfect. Already caught smallies on it.'),
  (3,  'b0000069-0000-4000-8000-000000000069', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550003-0000-4000-8000-000000000003', 25, 5,
       'Line was barely used, like she said. Spooled it on my 4wt the day it came.'),
  (4,  'b0000061-0000-4000-8000-000000000061', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550004-0000-4000-8000-000000000004', 3, 5,
       'Stradic runs smooth as new. Hank threw in a spare spool I did not ask for.'),
  (5,  'b0000062-0000-4000-8000-000000000062', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550005-0000-4000-8000-000000000005', 4, 4,
       'Rod is great. Took a week longer to ship than I had hoped, but Priya kept me posted the whole way.'),
  (6,  'b0000063-0000-4000-8000-000000000063', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550008-0000-4000-8000-000000000008', 7, 5,
       'Twenty jigheads, sharp hooks, paint mostly intact. Fair price for a lot.'),
  (7,  'b0000064-0000-4000-8000-000000000064', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550002-0000-4000-8000-000000000002', 9, 5,
       'These are tied tight, not bargain-bin nymphs. Fished three of them on the Madison already.'),
  (8,  'b0000065-0000-4000-8000-000000000065', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550007-0000-4000-8000-000000000007', 12, NULL, NULL),
  (9,  'b0000066-0000-4000-8000-000000000066', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550006-0000-4000-8000-000000000006', 14, 4,
       'Unit works and the transducer was included. Faint scratch on the screen that was not in the photos, nothing that affects use.'),
  (10, 'b0000067-0000-4000-8000-000000000067', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550001-0000-4000-8000-000000000001', 17, 5,
       'Backpack as pictured, all four trays. Shipped the next morning.'),
  (11, 'b0000068-0000-4000-8000-000000000068', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '55550003-0000-4000-8000-000000000003', 21, 4,
       'Boat is solid, no leaks. Pickup took some back and forth but Earl was easy to deal with.'),
  (12, 'b0000070-0000-4000-8000-000000000070', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
       '11111111-1111-1111-1111-111111111111', 30, 5,
       'Old Ambassadeur that clicks like it should. Tom cleaned and greased it before sending.'),

  -- Osprey Tackle (Mara Vance), Livingston MT
  (13, NULL, 'Simms G3 Guide wading jacket, M', 'apparel', 'good', 21000,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '22222222-2222-2222-2222-222222222222', 45, 5,
       'Jacket is dry and clean, zippers smooth. Mara answered every question about fit within the hour.'),
  (14, NULL, 'Tacky fly box, loaded with 60 dries', 'flies', 'like_new', 6500,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550004-0000-4000-8000-000000000004', 60, 5,
       'Every fly matched to a Montana hatch. Better box than I would have built myself.'),
  (15, NULL, 'Orvis Clearwater 9ft 5wt', 'rods', 'good', 13000,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550008-0000-4000-8000-000000000008', 95, 5,
       'Honest wear, exactly what the listing said. Packed like it was going to war.'),
  (16, NULL, 'Ross Animas 4/5 reel', 'reels', 'like_new', 17500,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550007-0000-4000-8000-000000000007', 130, 4,
       'Reel is perfect. Shipping took a while over the holiday, which she warned me about up front.'),
  (17, NULL, 'Montana nymph assortment (36)', 'flies', 'new_without_tags', 4500,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550005-0000-4000-8000-000000000005', 170, 5, NULL),
  (18, NULL, 'Fishpond sling pack', 'tackle', 'good', 8000,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550003-0000-4000-8000-000000000003', 210, 5,
       'Fast ship, good communication.'),
  (19, NULL, 'Euro nymphing leader kit', 'line', 'new_with_tags', 2500,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550006-0000-4000-8000-000000000006', 260, 3,
       'Leaders are fine. The kit was missing the tippet rings the listing mentioned; Mara refunded the difference without any fuss.'),
  (20, NULL, 'Sage ESN 10ft 3wt', 'rods', 'like_new', 52000,
       '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'Livingston', 'MT',
       '55550001-0000-4000-8000-000000000001', 320, 5,
       'Fair price for a rod I had wanted for years. Came with the original tube and sock.'),

  -- Ozark Bait & Barrel (Hank Brewer), Eureka Springs AR
  (21, NULL, 'Zoom Trick Worm bulk bag (100)', 'lures', 'new_with_tags', 2200,
       '55550001-0000-4000-8000-000000000001', '66660001-0000-4000-8000-000000000001', 'Eureka Springs', 'AR',
       '22222222-2222-2222-2222-222222222222', 40, 5,
       'Fresh worms, not melted together in the bag. Hank runs a bait shop and it shows.'),
  (22, NULL, 'Lew''s Speed Spool baitcaster', 'reels', 'good', 6500,
       '55550001-0000-4000-8000-000000000001', '66660001-0000-4000-8000-000000000001', 'Eureka Springs', 'AR',
       '11111111-1111-1111-1111-111111111111', 70, 4,
       'Reel works fine. The brake needed adjusting out of the box, which Hank had mentioned.'),
  (23, NULL, 'Ugly Stik GX2 combo, 6ft6', 'rods', 'good', 4000,
       '55550001-0000-4000-8000-000000000001', '66660001-0000-4000-8000-000000000001', 'Eureka Springs', 'AR',
       '55550005-0000-4000-8000-000000000005', 110, 5,
       'Bought it for my grandson. Arrived in two days.'),
  (24, NULL, 'Plano 3700 tackle trays (4)', 'tackle', 'like_new', 2800,
       '55550001-0000-4000-8000-000000000001', '66660001-0000-4000-8000-000000000001', 'Eureka Springs', 'AR',
       '55550008-0000-4000-8000-000000000008', 150, 4, NULL),
  (25, NULL, 'Rapala Shad Rap assortment (8)', 'lures', 'good', 5600,
       '55550001-0000-4000-8000-000000000001', '66660001-0000-4000-8000-000000000001', 'Eureka Springs', 'AR',
       '55550002-0000-4000-8000-000000000002', 190, 5,
       'All eight crankbaits as pictured, trebles still sharp.'),

  -- Gulfside Salt Co. (Lucia Ortega), Cedar Key FL
  (26, NULL, 'Penn Battle III 4000', 'reels', 'good', 7500,
       '55550002-0000-4000-8000-000000000002', '66660002-0000-4000-8000-000000000002', 'Cedar Key', 'FL',
       '55550001-0000-4000-8000-000000000001', 35, 5,
       'A saltwater reel that was clearly rinsed after every trip. Smooth drag.'),
  (27, NULL, 'Popping cork rig assortment (12)', 'tackle', 'new_without_tags', 3000,
       '55550002-0000-4000-8000-000000000002', '66660002-0000-4000-8000-000000000002', 'Cedar Key', 'FL',
       '55550003-0000-4000-8000-000000000003', 75, 5,
       'Rigged and ready, exactly what you want for specks.'),
  (28, NULL, 'Costa Fantail sunglasses, 580G', 'apparel', 'good', 9500,
       '55550002-0000-4000-8000-000000000002', '66660002-0000-4000-8000-000000000002', 'Cedar Key', 'FL',
       '55550004-0000-4000-8000-000000000004', 115, 4,
       'Lenses are clean. One small scuff on the frame, which she pointed out in the photos.'),
  (29, NULL, 'Star Stellar Lite inshore rod, 7ft', 'rods', 'like_new', 11000,
       '55550002-0000-4000-8000-000000000002', '66660002-0000-4000-8000-000000000002', 'Cedar Key', 'FL',
       '55550007-0000-4000-8000-000000000007', 160, 5, NULL),
  (30, NULL, 'Berkley Gulp shrimp, lot of 10', 'lures', 'new_with_tags', 4000,
       '55550002-0000-4000-8000-000000000002', '66660002-0000-4000-8000-000000000002', 'Cedar Key', 'FL',
       '11111111-1111-1111-1111-111111111111', 230, 2,
       'Two of the ten packs had dried out. Lucia offered a partial refund, which I appreciated, but I would ask how soft plastics were stored next time.'),

  -- North Shore Rod Works (Maggie Thibodeaux), Marquette MI
  (31, NULL, 'Custom 7ft walleye jigging rod', 'rods', 'new_without_tags', 18500,
       '55550006-0000-4000-8000-000000000006', '66660003-0000-4000-8000-000000000003', 'Marquette', 'MI',
       '55550003-0000-4000-8000-000000000003', 50, 5,
       'Maggie built this rod and it shows. The wraps are flawless and it weighs nothing.'),
  (32, NULL, 'Custom 6ft6 ice rod', 'rods', 'new_without_tags', 9000,
       '55550006-0000-4000-8000-000000000006', '66660003-0000-4000-8000-000000000003', 'Marquette', 'MI',
       '55550001-0000-4000-8000-000000000001', 100, 5,
       'Sensitive enough to feel a perch breathe. Already ordered a second one.'),
  (33, NULL, 'Rod building thread and guides kit', 'tackle', 'new_with_tags', 6000,
       '55550006-0000-4000-8000-000000000006', '66660003-0000-4000-8000-000000000003', 'Marquette', 'MI',
       '22222222-2222-2222-2222-222222222222', 140, 4,
       'Everything was there. Took about a week to ship.'),
  (34, NULL, 'Custom 8ft steelhead float rod', 'rods', 'new_without_tags', 26000,
       '55550006-0000-4000-8000-000000000006', '66660003-0000-4000-8000-000000000003', 'Marquette', 'MI',
       '55550002-0000-4000-8000-000000000002', 200, 5, NULL),

  -- Members selling on their own
  (35, NULL, 'Shimano Sedona 2500', 'reels', 'good', 4500,
       '11111111-1111-1111-1111-111111111111', NULL, 'Cookeville', 'TN',
       '55550004-0000-4000-8000-000000000004', 50, 5,
       'Reel was cleaned and spooled with fresh line. Great communication.'),
  (36, NULL, 'Bass jig assortment (15)', 'lures', 'good', 2500,
       '11111111-1111-1111-1111-111111111111', NULL, 'Cookeville', 'TN',
       '55550008-0000-4000-8000-000000000008', 120, 4, NULL),
  (37, NULL, 'Frabill landing net', 'tackle', 'fair', 2000,
       '11111111-1111-1111-1111-111111111111', NULL, 'Cookeville', 'TN',
       '55550005-0000-4000-8000-000000000005', 180, 5,
       'Net has some wear, as described. Good seller.'),
  (38, NULL, 'Redington Vice 9ft 5wt', 'rods', 'good', 15000,
       '55550004-0000-4000-8000-000000000004', NULL, 'Lyons', 'CO',
       '55550006-0000-4000-8000-000000000006', 90, 5,
       'Honest description, fast ship.'),
  (39, NULL, 'Tackle box, stocked for bluegill', 'tackle', 'good', 3500,
       '22222222-2222-2222-2222-222222222222', NULL, 'Nashville', 'TN',
       '55550005-0000-4000-8000-000000000005', 65, 4,
       'Box was as advertised. Packed loose so a few things rattled around, but nothing broke.'),
  (40, NULL, 'Texas rig worm lot (50)', 'lures', 'new_without_tags', 2000,
       '55550007-0000-4000-8000-000000000007', NULL, 'Austin', 'TX',
       '55550006-0000-4000-8000-000000000006', 55, 5,
       'Good worms, good price.'),
  (41, NULL, 'Cast net, 6ft, 3/8 mesh', 'tackle', 'good', 4500,
       '55550005-0000-4000-8000-000000000005', NULL, 'Houma', 'LA',
       '55550002-0000-4000-8000-000000000002', 85, 5,
       'Throws a perfect circle. Earl even sent a short video on how he loads it.');

-- 2. Archived listings for the older sales
INSERT INTO public.listings (
  id, title, description, category, condition, price_cents, status,
  seller_id, member_id, shop_id, is_visible, location_city, location_state, quantity,
  published_at, sold_at, created_at
)
SELECT
  ('c0000000-0000-4000-8000-0000000000' || lpad(r.n::text, 2, '0'))::uuid,
  r.title,
  'Sold on Nessi and archived by the seller.',
  r.category, r.condition, r.price_cents, 'archived',
  r.seller_id,
  CASE WHEN r.shop_id IS NULL THEN r.seller_id END,
  r.shop_id, true, r.city, r.state, 1,
  now() - make_interval(days => r.days_ago + 40),
  now() - make_interval(days => r.days_ago + 9),
  now() - make_interval(days => r.days_ago + 40)
FROM _seed_reviews r
WHERE r.existing_listing IS NULL
ON CONFLICT (id) DO NOTHING;

-- 3. A released order behind every review (and behind the two left for the UI to review)
INSERT INTO public.orders (
  id, listing_id, buyer_id, seller_id, buyer_email, stripe_payment_intent_id,
  amount_cents, nessi_fee_cents, shipping_cost_cents, status, escrow_status, shipping_address,
  carrier, tracking_number, shipped_at, delivered_at, verification_deadline, buyer_accepted_at,
  released_at, created_at, updated_at
)
SELECT
  ('d0000000-0000-4000-8000-0000000000' || lpad(r.n::text, 2, '0'))::uuid,
  l.id, r.buyer_id, l.seller_id, u.email,
  'pi_audit_review_' || lpad(r.n::text, 2, '0'),
  l.price_cents, round(l.price_cents * 0.05)::int, 0, 'released', 'released',
  jsonb_build_object('line1', '100 River Rd', 'city', 'Nashville', 'state', 'TN',
                     'zip', '37201', 'country', 'US'),
  'USPS', '9400' || lpad(r.n::text, 18, '0'),
  now() - make_interval(days => r.days_ago + 7),
  now() - make_interval(days => r.days_ago + 1),
  now() - make_interval(days => r.days_ago - 2),
  now() - make_interval(days => r.days_ago),
  now() - make_interval(days => r.days_ago),
  now() - make_interval(days => r.days_ago + 9),
  now() - make_interval(days => r.days_ago)
FROM _seed_reviews r
JOIN public.listings l
  ON l.id = COALESCE(r.existing_listing,
                     ('c0000000-0000-4000-8000-0000000000' || lpad(r.n::text, 2, '0'))::uuid)
JOIN auth.users u ON u.id = r.buyer_id
ON CONFLICT (id) DO NOTHING;

-- 4. The reviews. Subject and listing title are filled by the reviews_resolve_subject trigger
--    from the order, exactly as for a review written in the app.
INSERT INTO public.reviews (order_id, reviewer_id, rating, body, listing_title, subject_type,
                            subject_id, created_at, updated_at)
SELECT
  ('d0000000-0000-4000-8000-0000000000' || lpad(r.n::text, 2, '0'))::uuid,
  r.buyer_id, r.rating, r.body, '', 'member', r.buyer_id,
  now() - make_interval(days => r.days_ago) + interval '1 day' - make_interval(hours => r.n % 7),
  now() - make_interval(days => r.days_ago) + interval '1 day' - make_interval(hours => r.n % 7)
FROM _seed_reviews r
WHERE r.rating IS NOT NULL
ON CONFLICT (order_id) DO NOTHING;

-- 5. Recompute every counter from the rows (the trigger already did for the subjects above; this
--    also clears any hand-written count on a seller this file gives no reviews), then prove it.
SELECT public.refresh_review_aggregates('member', id) FROM public.members;
SELECT public.refresh_review_aggregates('shop', id) FROM public.shops;

DO $$
DECLARE
  _bad INT;
BEGIN
  SELECT count(*) INTO _bad FROM (
    SELECT m.id FROM public.members m
     WHERE m.review_count <> (SELECT count(*) FROM public.reviews r
                               WHERE r.subject_type = 'member' AND r.subject_id = m.id AND NOT r.is_hidden)
        OR m.average_rating IS DISTINCT FROM (SELECT round(avg(r.rating)::numeric, 2) FROM public.reviews r
                               WHERE r.subject_type = 'member' AND r.subject_id = m.id AND NOT r.is_hidden)
    UNION ALL
    SELECT s.id FROM public.shops s
     WHERE s.review_count <> (SELECT count(*) FROM public.reviews r
                               WHERE r.subject_type = 'shop' AND r.subject_id = s.id AND NOT r.is_hidden)
        OR s.average_rating IS DISTINCT FROM (SELECT round(avg(r.rating)::numeric, 2) FROM public.reviews r
                               WHERE r.subject_type = 'shop' AND r.subject_id = s.id AND NOT r.is_hidden)
  ) mismatched;

  IF _bad > 0 THEN
    RAISE EXCEPTION '% review counters do not match their rows', _bad;
  END IF;
END
$$;

COMMIT;
