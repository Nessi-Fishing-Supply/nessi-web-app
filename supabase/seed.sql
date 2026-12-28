-- ============================================================
-- Local development seed
--
-- Runs ONLY on `supabase db reset` against the local stack. It is not a
-- migration and never touches the hosted project — which is deliberate:
-- seeding editorial content through a migration would insert invented
-- maker stories into production the moment anyone applied it.
--
-- Everything here is fictional. Photos are Unsplash URLs so the local app
-- renders real gear rather than grey boxes — dev only; nothing in
-- production ever writes one (real photos go to Supabase Storage).
--
-- Sign in locally with any of:
--   hollowayalexh@gmail.com / password123   (the owner's own address)
--   dana@nessi.test          / password123
--   kyle@nessi.test          / password123
--   osprey@nessi.test        / password123
--
-- Safe to delete wholesale — the app works against an empty database, it
-- just has nothing to show.
-- ============================================================

-- ============================================================
-- 1. Auth users
--
-- `on_auth_user_created` creates the matching members row and registers
-- the slug, reading firstName/lastName out of raw_user_meta_data — so
-- members are never inserted directly here.
-- ============================================================

-- The four empty-string columns are not padding. GoTrue scans confirmation_token,
-- recovery_token, email_change_token_new and email_change as non-nullable Go strings, so a NULL
-- in any of them fails EVERY sign-in with a 500 "Database error querying schema" — the row looks
-- perfectly fine in psql, and the error names neither the column nor the table.
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  created_at, updated_at
)
VALUES
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
   'authenticated', 'authenticated', 'dana@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Dana","lastName":"Rivers"}', '', '', '', '',
   now() - interval '400 days', now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222',
   'authenticated', 'authenticated', 'kyle@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Kyle","lastName":"Holloway"}', '', '', '', '',
   now() - interval '300 days', now()),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333',
   'authenticated', 'authenticated', 'osprey@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Mara","lastName":"Vance"}', '', '', '', '',
   now() - interval '900 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55555555-5555-5555-5555-555555555555',
   'authenticated', 'authenticated', 'hollowayalexh@gmail.com',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Alex","lastName":"Holloway"}', '', '', '', '',
   now() - interval '500 days', now())
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 2. Members — finish what the trigger started
-- ============================================================

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '200 days',
  home_state = 'TN',
  years_fishing = 12,
  primary_species = ARRAY['largemouth-bass', 'trout'],
  bio = 'Tailwater regular. Sells what no longer earns a spot in the boat.',
  average_rating = 4.8,
  review_count = 24,
  total_transactions = 31,
  follower_count = 86
WHERE id = '11111111-1111-1111-1111-111111111111';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '150 days',
  home_state = 'TN',
  years_fishing = 6,
  primary_species = ARRAY['smallmouth-bass'],
  average_rating = 4.6,
  review_count = 9,
  total_transactions = 11,
  follower_count = 14
WHERE id = '22222222-2222-2222-2222-222222222222';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '600 days',
  home_state = 'MT',
  years_fishing = 24,
  primary_species = ARRAY['trout'],
  average_rating = 4.9,
  review_count = 132,
  total_transactions = 210,
  follower_count = 640
WHERE id = '33333333-3333-3333-3333-333333333333';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '400 days',
  home_state = 'TN',
  years_fishing = 18,
  primary_species = ARRAY['largemouth-bass', 'trout'],
  bio = 'Building Nessi. Fishes more than he lists.',
  average_rating = 5.0,
  review_count = 12,
  total_transactions = 15,
  follower_count = 40
WHERE id = '55555555-5555-5555-5555-555555555555';

-- ============================================================
-- 3. A shop, with the highlight copy SP2's ShopHighlight reads
-- ============================================================

INSERT INTO public.shops (
  id, owner_id, shop_name, slug, description, status,
  average_rating, review_count, total_transactions, follower_count,
  is_verified, is_featured, tagline, identity_tags,
  avatar_url, hero_banner_url, created_at
)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  '33333333-3333-3333-3333-333333333333',
  'Osprey Tackle', 'osprey-tackle',
  'Small-batch tackle out of a garage in Livingston, Montana. Built for cold water and long days.',
  'active', 4.9, 132, 210, 640, true, true,
  'We build what we fish. If it has not survived a season on the Yellowstone, it does not get a name.',
  ARRAY['Small batch', 'Montana', 'Fly gear', 'Repairs welcome'],
  'https://images.unsplash.com/photo-1605064931297-f1ea6b59b654?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1',
  'https://images.unsplash.com/photo-1597957722301-dc702c4e91ec?w=1800&h=600&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.42&fp-y=0.55&fp-z=1.1',
  now() - interval '600 days'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.slugs (slug, entity_type, entity_id)
VALUES ('osprey-tackle', 'shop', '44444444-4444-4444-4444-444444444444')
ON CONFLICT (slug) DO NOTHING;

-- The owner's Owner membership: permission checks read shop_members, not shops.owner_id. The
-- shops insert trigger (migration 20261203000600) adds it too; this is the explicit record.
INSERT INTO public.shop_members (shop_id, member_id, role_id)
VALUES ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111101')
ON CONFLICT (shop_id, member_id) DO NOTHING;

-- ============================================================
-- 4. Listings
--
-- One is flagged is_featured for the Home hero; two are sold so the
-- RecentlySoldTicker has something honest to show. Watcher counts vary so
-- the featured fallback (most-watched active listing) is exercised by
-- simply clearing the flag.
-- ============================================================

INSERT INTO public.listings (
  id, title, description, category, condition, price_cents, status,
  seller_id, member_id, shop_id, is_visible, is_featured,
  location_city, location_state, watcher_count, view_count,
  quantity, shipping_paid_by, shipping_price_cents,
  published_at, sold_at, created_at
)
VALUES
  ('a0000001-0000-4000-8000-000000000001', 'Shimano Stradic CI4+ 2500',
   'Three seasons on it, drag serviced last spring. Smooth as new, a couple of handle scuffs.',
   'reels', 'good', 18500, 'active', '11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111', NULL, true, true,
   'Cookeville', 'TN', 27, 412, 1, 'buyer', 1200,
   now() - interval '6 days', NULL, now() - interval '6 days'),

  ('a0000002-0000-4000-8000-000000000002', 'Orvis Clearwater 9ft 5wt',
   'Starter rod that outgrew me. No dings, original tube and sock.',
   'rods', 'like_new', 14000, 'active', '11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111', NULL, true, false,
   'Cookeville', 'TN', 12, 190, 1, 'seller', 0,
   now() - interval '11 days', NULL, now() - interval '11 days'),

  ('a0000003-0000-4000-8000-000000000003', 'Box of hand-tied streamers (12)',
   'Twelve articulated streamers, olive and white. Tied on Gamakatsu irons.',
   'flies', 'new_with_tags', 5400, 'active', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false,
   'Livingston', 'MT', 41, 733, 4, 'seller', 0,
   now() - interval '3 days', NULL, now() - interval '3 days'),

  ('a0000004-0000-4000-8000-000000000004', 'Simms Freestone waders, size L',
   'Two seasons, no leaks. Gravel guards intact, boots not included.',
   'apparel', 'good', 11000, 'active', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false,
   'Nashville', 'TN', 8, 121, 1, 'buyer', 1800,
   now() - interval '15 days', NULL, now() - interval '15 days'),

  ('a0000005-0000-4000-8000-000000000005', 'Rapala Original Floater lot',
   'Nine lures, mixed sizes. A few have teeth marks, which is the point.',
   'lures', 'fair', 3200, 'active', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false,
   'Nashville', 'TN', 3, 64, 1, 'buyer', 700,
   now() - interval '20 days', NULL, now() - interval '20 days'),

  ('a0000006-0000-4000-8000-000000000006', 'Abu Garcia Revo SX, spare spool',
   'Sold as-is: the spool tension knob sticks. Easy fix if you know them.',
   'reels', 'poor', 4500, 'active', '11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111', NULL, true, false,
   'Cookeville', 'TN', 2, 38, 1, 'buyer', 900,
   now() - interval '25 days', NULL, now() - interval '25 days'),

  ('a0000007-0000-4000-8000-000000000007', 'Lowrance Hook Reveal 5',
   'Upgraded the boat, this came off working. Transducer and mount included.',
   'electronics', 'good', 22000, 'active', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false,
   'Livingston', 'MT', 19, 286, 1, 'buyer', 2400,
   now() - interval '8 days', NULL, now() - interval '8 days'),

  ('a0000008-0000-4000-8000-000000000008', 'Redington Behemoth 5/6',
   'Great drag for the money. Went to a bigger frame.',
   'reels', 'like_new', 9000, 'sold', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false,
   'Livingston', 'MT', 6, 210, 1, 'seller', 0,
   now() - interval '40 days', now() - interval '2 days', now() - interval '40 days'),

  ('a0000009-0000-4000-8000-000000000009', 'Fenwick HMG spinning rod 6ft6',
   'Light action, one owner. Cork is clean.',
   'rods', 'good', 7500, 'sold', '11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111', NULL, true, false,
   'Cookeville', 'TN', 4, 95, 1, 'buyer', 1100,
   now() - interval '50 days', now() - interval '5 days', now() - interval '50 days')
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 5. Photos
--
-- Unsplash gear photography, chosen so the local app looks like the
-- approved Home design rather than like three repeated placeholders.
-- Dev-only: `images.unsplash.com` is in next.config.mjs remotePatterns
-- for exactly this, and nothing in production ever writes such a URL —
-- real listing photos are uploaded to Supabase Storage by the listing
-- routes. Several listings carry two photos, which is what exercises the
-- card's scroll-snap strip.
-- ============================================================

INSERT INTO public.listing_photos (listing_id, image_url, thumbnail_url, position)
VALUES
  ('a0000001-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1593442998882-7cb49031174b?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000001-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1605064931297-f1ea6b59b654?w=1200&q=75&fm=jpg&fit=crop', NULL, 1),
  ('a0000002-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1636404052981-a107622e09e0?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000002-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1657071825728-390f4dad9b31?w=1200&q=75&fm=jpg&fit=crop', NULL, 1),
  ('a0000003-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1750944730385-c99159c4baee?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000003-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1618323915383-3512a81165e9?w=1200&q=75&fm=jpg&fit=crop', NULL, 1),
  ('a0000004-0000-4000-8000-000000000004', 'https://images.unsplash.com/photo-1527906006592-285d9a58ef10?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000005-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1618323915383-3512a81165e9?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000005-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1750944730385-c99159c4baee?w=1200&q=75&fm=jpg&fit=crop', NULL, 1),
  ('a0000006-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1583249598754-b7a2f59651fb?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000007-0000-4000-8000-000000000007', 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000008-0000-4000-8000-000000000008', 'https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop', NULL, 0),
  ('a0000009-0000-4000-8000-000000000009', 'https://images.unsplash.com/photo-1636404052981-a107622e09e0?w=1200&q=75&fm=jpg&fit=crop', NULL, 0);

UPDATE public.listings l
SET cover_photo_url = (
  SELECT p.image_url FROM public.listing_photos p
  WHERE p.listing_id = l.id ORDER BY p.position LIMIT 1
)
WHERE l.cover_photo_url IS NULL;

-- 5b. Hold every live listing to the app's own publishing rules
--    (`findListingProblem`, src/features/listings/validations/listing.ts): at least two photos,
--    and a package weight on anything that ships. Until 2026-12-03 most seeded live listings had
--    one photo and no weight — listings no seller could have published, sitting on Browse.
--    `src/features/listings/validations/__tests__/seeded-listings.db.test.ts` holds the line.
--    Both statements only fill gaps, so a second apply changes nothing.

-- Typical packed shipping weight by category, in ounces.
UPDATE public.listings
SET weight_oz = CASE category
    WHEN 'rods' THEN 40
    WHEN 'reels' THEN 18
    WHEN 'lures' THEN 4
    WHEN 'flies' THEN 3
    WHEN 'line' THEN 6
    WHEN 'tackle' THEN 24
    WHEN 'apparel' THEN 20
    WHEN 'electronics' THEN 36
    WHEN 'watercraft' THEN 960
    ELSE 16
  END
WHERE id::text LIKE 'a00000%'
  AND shipping_paid_by IS NOT NULL
  AND (weight_oz IS NULL OR weight_oz <= 0);

-- A second photo for each live listing the photos above leave with one. Each is chosen by hand:
-- a photograph already in the seed files of the same kind of gear, or, where nothing else shows
-- that kind of item, the listing's own photo at a square crop (`h=1200&crop=entropy`). Until
-- 2026-12-03 this statement borrowed "the first unused photo" of any listing in the category,
-- which put mismatched gear on seeded listings and, on a used local database, other people's test
-- uploads. The UPDATE replaces such a borrowed photo in place on a database seeded before then;
-- the INSERT adds the photo where it is missing. A second apply changes nothing.
WITH second_photo(listing_id, image_url) AS (VALUES
  ('a0000004-0000-4000-8000-000000000004', 'https://images.unsplash.com/photo-1597957722301-dc702c4e91ec?w=1200&q=75&fm=jpg&fit=crop'), -- the fly rod in hand that was this listing's cover until 2026-12-28, when the wader photo took first place
  ('a0000006-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1605064931297-f1ea6b59b654?w=1200&q=75&fm=jpg&fit=crop'), -- the fly reel and box that was this listing's cover until 2026-12-28; the baitcaster is first now
  ('a0000007-0000-4000-8000-000000000007', 'https://images.unsplash.com/photo-1761197379839-b5759e0146a0?w=1200&q=75&fm=jpg&fit=crop') -- the rod at sunset that was this listing's cover until 2026-12-28; the Lowrance unit is first now
), replaced AS (
  UPDATE public.listing_photos p
  SET image_url = s.image_url, thumbnail_url = NULL
  FROM second_photo s
  WHERE p.listing_id = s.listing_id::uuid
    AND p.position = 1
    AND p.image_url <> s.image_url
  RETURNING p.id
)
INSERT INTO public.listing_photos (listing_id, image_url, thumbnail_url, position)
SELECT s.listing_id::uuid, s.image_url, NULL, 1
FROM second_photo s
WHERE NOT EXISTS (
  SELECT 1 FROM public.listing_photos p
  WHERE p.listing_id = s.listing_id::uuid AND p.position >= 1
);

-- ============================================================
-- 6. Maker stories — the one Home block with no derivable source
-- ============================================================

INSERT INTO public.maker_stories (
  shop_id, quote, narrative, author, image_url, image_caption,
  is_published, sort_order
)
VALUES
  ('44444444-4444-4444-4444-444444444444',
   'A fly is a promise you make to water you have not seen yet.',
   'Mara Vance started tying at a kitchen table in Livingston because the shop patterns kept coming apart on the Yellowstone. Twenty years later the table is a bench, the bench is a garage, and the patterns still get tested before they get sold. Nothing leaves with a name on it until it has been fished through a season.',
   'Mara Vance',
   'https://images.unsplash.com/photo-1750944730385-c99159c4baee?w=1200&q=75&fm=jpg&fit=crop',
   'Streamers drying on the bench, Livingston MT',
   true, 0),
  ('44444444-4444-4444-4444-444444444444',
   'Secondhand gear has already told you the truth about itself.',
   'The best rod in the garage is a Fenwick that came out of an estate sale with a cracked tip. Rebuilt once, fished for eleven seasons. That is the argument for buying used: a rod that has survived somebody else is a rod that will survive you.',
   'Mara Vance',
   'https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop',
   'The rebuilt Fenwick',
   true, 1);
