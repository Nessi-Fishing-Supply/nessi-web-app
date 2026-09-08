-- ============================================================
-- Local development seed
--
-- Runs ONLY on `supabase db reset` against the local stack. It is not a
-- migration and never touches the hosted project — which is deliberate:
-- seeding editorial content through a migration would insert invented
-- maker stories into production the moment anyone applied it.
--
-- Everything here is fictional. Photos point at public objects already in
-- the hosted storage bucket so the local app renders real gear rather than
-- grey boxes; nothing is uploaded or written there.
--
-- Sign in locally with any of:
--   dana@nessi.test / password123
--   kyle@nessi.test / password123
--   osprey@nessi.test / password123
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

INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at
)
VALUES
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
   'authenticated', 'authenticated', 'dana@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Dana","lastName":"Rivers"}', now() - interval '400 days', now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222',
   'authenticated', 'authenticated', 'kyle@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Kyle","lastName":"Holloway"}', now() - interval '300 days', now()),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333',
   'authenticated', 'authenticated', 'osprey@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Mara","lastName":"Vance"}', now() - interval '900 days', now())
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

-- ============================================================
-- 3. A shop, with the highlight copy SP2's ShopHighlight reads
-- ============================================================

INSERT INTO public.shops (
  id, owner_id, shop_name, slug, description, status,
  average_rating, review_count, total_transactions, follower_count,
  is_verified, is_featured, tagline, identity_tags, created_at
)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  '33333333-3333-3333-3333-333333333333',
  'Osprey Tackle', 'osprey-tackle',
  'Small-batch tackle out of a garage in Livingston, Montana. Built for cold water and long days.',
  'active', 4.9, 132, 210, 640, true, true,
  'We build what we fish. If it has not survived a season on the Yellowstone, it does not get a name.',
  ARRAY['Small batch', 'Montana', 'Fly gear', 'Repairs welcome'],
  now() - interval '600 days'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.slugs (slug, entity_type, entity_id)
VALUES ('osprey-tackle', 'shop', '44444444-4444-4444-4444-444444444444')
ON CONFLICT (slug) DO NOTHING;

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
-- Public objects already in the hosted bucket. next.config.mjs allows
-- *.supabase.co/storage/v1/object/public/**, so they render locally.
-- Several listings get two photos, which is what exercises the card's
-- scroll-snap strip.
-- ============================================================

INSERT INTO public.listing_photos (listing_id, image_url, thumbnail_url, position)
VALUES
  ('a0000001-0000-4000-8000-000000000001', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/674f4791-3eae-4bc7-b319-8f40aee0ef0b/d67cda09-a926-4f66-b563-7a85adcb9bf4.webp', NULL, 0),
  ('a0000001-0000-4000-8000-000000000001', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/674f4791-3eae-4bc7-b319-8f40aee0ef0b/85db1876-e9ed-47bd-aef3-ab7d6dc4fa81.webp', NULL, 1),
  ('a0000002-0000-4000-8000-000000000002', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/674f4791-3eae-4bc7-b319-8f40aee0ef0b/546ba00f-5e78-4a3c-968a-187a0c2bba4f.webp', NULL, 0),
  ('a0000003-0000-4000-8000-000000000003', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/5d4615c4-7582-4c0f-957c-041c15ee7199/6651e5d6-6e2f-4eca-8245-ca87a10c11a2.webp', NULL, 0),
  ('a0000003-0000-4000-8000-000000000003', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/5d4615c4-7582-4c0f-957c-041c15ee7199/a19dce31-c9a6-4aae-bd21-b46e4bceeed0.webp', NULL, 1),
  ('a0000004-0000-4000-8000-000000000004', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/d0757f9f-0734-47e0-a20d-f49214aa50de/8d2c68fd-776d-496b-bd95-4134e3cfebcb.webp', NULL, 0),
  ('a0000005-0000-4000-8000-000000000005', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/674f4791-3eae-4bc7-b319-8f40aee0ef0b/d67cda09-a926-4f66-b563-7a85adcb9bf4.webp', NULL, 0),
  ('a0000006-0000-4000-8000-000000000006', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/5d4615c4-7582-4c0f-957c-041c15ee7199/6651e5d6-6e2f-4eca-8245-ca87a10c11a2.webp', NULL, 0),
  ('a0000007-0000-4000-8000-000000000007', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/d0757f9f-0734-47e0-a20d-f49214aa50de/8d2c68fd-776d-496b-bd95-4134e3cfebcb.webp', NULL, 0),
  ('a0000008-0000-4000-8000-000000000008', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/674f4791-3eae-4bc7-b319-8f40aee0ef0b/85db1876-e9ed-47bd-aef3-ab7d6dc4fa81.webp', NULL, 0),
  ('a0000009-0000-4000-8000-000000000009', 'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/5d4615c4-7582-4c0f-957c-041c15ee7199/a19dce31-c9a6-4aae-bd21-b46e4bceeed0.webp', NULL, 0);

UPDATE public.listings l
SET cover_photo_url = (
  SELECT p.image_url FROM public.listing_photos p
  WHERE p.listing_id = l.id ORDER BY p.position LIMIT 1
)
WHERE l.cover_photo_url IS NULL;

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
   'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/5d4615c4-7582-4c0f-957c-041c15ee7199/6651e5d6-6e2f-4eca-8245-ca87a10c11a2.webp',
   'Streamers drying on the bench, Livingston MT',
   true, 0),
  ('44444444-4444-4444-4444-444444444444',
   'Secondhand gear has already told you the truth about itself.',
   'The best rod in the garage is a Fenwick that came out of an estate sale with a cracked tip. Rebuilt once, fished for eleven seasons. That is the argument for buying used: a rod that has survived somebody else is a rod that will survive you.',
   'Mara Vance',
   'https://aquubzufyrgkokvjggze.supabase.co/storage/v1/object/public/listing-images/6b2e3b04-0d84-4be7-afb1-968882379125/674f4791-3eae-4bc7-b319-8f40aee0ef0b/546ba00f-5e78-4a3c-968a-187a0c2bba4f.webp',
   'The rebuilt Fenwick',
   true, 1);
