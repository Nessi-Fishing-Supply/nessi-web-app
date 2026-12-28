-- ============================================================
-- Density seed for UI/UX audits. LOCAL ONLY, APPLIED BY HAND.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/audit-density.sql
--
-- Deliberately absent from `sql_paths` in supabase/config.toml: `supabase db reset` loads
-- seed.sql only and returns the database to its sparse state (7 active listings), which is the
-- state a launch-week visitor sees and the first half of every audit. Apply this file on top to
-- get the dense half: 60 more active listings, 10 more sold, 8 more members and 3 more shops.
--
-- Same conventions as supabase/seed.sql: everything is fictional, photos are Unsplash URLs
-- (dev only; the host is allowed in next.config.mjs for exactly this), auth users are inserted so
-- `on_auth_user_created` builds the members rows and slugs. Sign in as any of them with
-- <first name>@nessi.test / password123. Shop roles: hank owns Ozark Bait & Barrel, where earl
-- is a Manager and sam a Contributor; lucia and maggie own the other two shops.
--
-- Safe to apply twice: inserts use fixed ids with ON CONFLICT DO NOTHING and the photo insert is
-- guarded. The member UPDATEs re-run and re-stamp their relative dates, which is harmless.
-- The whole file is one transaction, so a failure leaves nothing behind.
--
-- It refuses to run anywhere but a database already holding supabase/seed.sql: it creates eight
-- accounts with a well-known password, which must never reach a hosted project.
--
-- Generated once from a data table, then committed as plain SQL. Edit it by hand.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test') THEN
    RAISE EXCEPTION 'audit-density.sql is local only: supabase/seed.sql has not been applied to this database';
  END IF;
END
$$;

-- 1. Auth users (the four empty-string token columns are required — see seed.sql)
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  created_at, updated_at
)
VALUES
  ('00000000-0000-0000-0000-000000000000', '55550001-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'hank@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Hank","lastName":"Brewer"}', '', '', '', '',
   now() - interval '700 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550002-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'lucia@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Lucia","lastName":"Ortega"}', '', '', '', '',
   now() - interval '520 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550003-0000-4000-8000-000000000003',
   'authenticated', 'authenticated', 'tom@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Tom","lastName":"Wysocki"}', '', '', '', '',
   now() - interval '410 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550004-0000-4000-8000-000000000004',
   'authenticated', 'authenticated', 'priya@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Priya","lastName":"Nair"}', '', '', '', '',
   now() - interval '260 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550005-0000-4000-8000-000000000005',
   'authenticated', 'authenticated', 'earl@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Earl","lastName":"Jessup"}', '', '', '', '',
   now() - interval '90 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550006-0000-4000-8000-000000000006',
   'authenticated', 'authenticated', 'maggie@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Maggie","lastName":"Thibodeaux"}', '', '', '', '',
   now() - interval '640 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550007-0000-4000-8000-000000000007',
   'authenticated', 'authenticated', 'dev@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Dev","lastName":"Okafor"}', '', '', '', '',
   now() - interval '120 days', now()),
  ('00000000-0000-0000-0000-000000000000', '55550008-0000-4000-8000-000000000008',
   'authenticated', 'authenticated', 'sam@nessi.test',
   extensions.crypt('password123', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"firstName":"Sam","lastName":"Whitehorse"}', '', '', '', '',
   now() - interval '480 days', now())
ON CONFLICT (id) DO NOTHING;

-- 2. Members — finish what the trigger started. Earl Jessup has no avatar and no bio on purpose:
--    the audit needs a seller who never filled in a profile.
UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '670 days',
  home_state = 'AR',
  years_fishing = 31,
  primary_species = ARRAY['largemouth-bass', 'crappie'],
  bio = 'Runs a bait shop off Highway 62. Lists what the shop outgrows.',
  average_rating = 4.9,
  review_count = 88,
  total_transactions = 140,
  follower_count = 212,
  avatar_url = 'https://images.unsplash.com/photo-1695187101014-d34735a4a951?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.38&fp-y=0.33&fp-z=1.25'
WHERE id = '55550001-0000-4000-8000-000000000001';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '490 days',
  home_state = 'FL',
  years_fishing = 14,
  primary_species = ARRAY['redfish', 'snook'],
  bio = 'Inshore guide out of Cedar Key. Salt eats gear; I sell it before it does.',
  average_rating = 4.8,
  review_count = 61,
  total_transactions = 97,
  follower_count = 305,
  avatar_url = 'https://images.unsplash.com/photo-1664737426331-a1cde6c831d5?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.28&fp-y=0.5&fp-z=1.25'
WHERE id = '55550002-0000-4000-8000-000000000002';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '380 days',
  home_state = 'MN',
  years_fishing = 22,
  primary_species = ARRAY['walleye', 'northern-pike'],
  bio = 'Ice in winter, Mille Lacs in summer.',
  average_rating = 4.7,
  review_count = 19,
  total_transactions = 26,
  follower_count = 33,
  avatar_url = 'https://images.unsplash.com/photo-1618200471414-0b01c7ad31f1?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.66&fp-y=0.5&fp-z=1.15'
WHERE id = '55550003-0000-4000-8000-000000000003';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '230 days',
  home_state = 'CO',
  years_fishing = 8,
  primary_species = ARRAY['trout'],
  bio = 'Front Range tailwaters. Too many 4-weights.',
  average_rating = 5.0,
  review_count = 7,
  total_transactions = 9,
  follower_count = 21,
  avatar_url = 'https://images.unsplash.com/photo-1634540391897-f7929a7674ba?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.36&fp-z=1.4'
WHERE id = '55550004-0000-4000-8000-000000000004';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '60 days',
  home_state = 'LA',
  years_fishing = 40,
  primary_species = ARRAY['catfish', 'redfish'],
  average_rating = 4.4,
  review_count = 5,
  total_transactions = 6,
  follower_count = 3
WHERE id = '55550005-0000-4000-8000-000000000005';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '610 days',
  home_state = 'MI',
  years_fishing = 17,
  primary_species = ARRAY['steelhead', 'salmon'],
  bio = 'Builds and rebuilds rods in a pole barn outside Marquette.',
  average_rating = 4.9,
  review_count = 74,
  total_transactions = 118,
  follower_count = 188,
  avatar_url = 'https://images.unsplash.com/photo-1603430846676-dc9068ef491e?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.38&fp-y=0.52&fp-z=1.5'
WHERE id = '55550006-0000-4000-8000-000000000006';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '90 days',
  home_state = 'TX',
  years_fishing = 5,
  primary_species = ARRAY['largemouth-bass'],
  bio = 'Bank fisherman turned kayak fisherman. Clearing the garage.',
  average_rating = 4.5,
  review_count = 4,
  total_transactions = 5,
  follower_count = 8,
  avatar_url = 'https://images.unsplash.com/photo-1515631449022-6db46f5c7dc5?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.8&fp-y=0.4&fp-z=1.2'
WHERE id = '55550007-0000-4000-8000-000000000007';

UPDATE public.members SET
  status = 'active',
  is_seller = true,
  onboarding_completed_at = now() - interval '450 days',
  home_state = 'WA',
  years_fishing = 27,
  primary_species = ARRAY['salmon', 'steelhead'],
  bio = 'Skagit drifter. Honest descriptions, fast shipping.',
  average_rating = 4.8,
  review_count = 33,
  total_transactions = 41,
  follower_count = 57,
  avatar_url = 'https://images.unsplash.com/photo-1536045976839-45d2ab9d56ef?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.62&fp-y=0.5&fp-z=1'
WHERE id = '55550008-0000-4000-8000-000000000008';

-- 2b. Member since. `on_auth_user_created` stamps members.created_at with the moment the seed
--     ran, so every seeded member (Mara Vance of Osprey Tackle among them, from seed.sql) read as
--     joining after the shop they own and "Member since" said this year. A member joins when
--     their account does: take the auth user's backdated created_at.
UPDATE public.members m
SET created_at = u.created_at
FROM auth.users u
WHERE u.id = m.id
  AND u.email LIKE '%@nessi.test'
  AND m.created_at > u.created_at;

-- 3. Shops. North Shore Rod Works has no hero banner on purpose.
INSERT INTO public.shops (
  id, owner_id, shop_name, slug, description, status,
  average_rating, review_count, total_transactions, follower_count,
  is_verified, is_featured, tagline, identity_tags,
  avatar_url, hero_banner_url, created_at
)
VALUES
  ('66660001-0000-4000-8000-000000000001', '55550001-0000-4000-8000-000000000001',
   'Ozark Bait & Barrel', 'ozark-bait-and-barrel',
   'A two-room bait shop in Eureka Springs. Used reels cleaned and spooled before they ship.',
   'active', 4.9, 88, 140, 212, true, false,
   'If we would not fish it Saturday, we will not sell it Monday.',
   ARRAY['Arkansas', 'Bass', 'Serviced reels'],
   'https://images.unsplash.com/photo-1588623421822-cfe216893703?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.45&fp-y=0.6&fp-z=1',
   'https://images.unsplash.com/photo-1761303506065-872086753a0c?w=1800&h=600&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.62&fp-z=1',
   now() - interval '700 days'),
  ('66660002-0000-4000-8000-000000000002', '55550002-0000-4000-8000-000000000002',
   'Gulfside Salt Co.', 'gulfside-salt-co',
   'Inshore tackle that has seen salt and survived it. Rinsed, checked, and photographed in daylight.',
   'active', 4.8, 61, 97, 305, true, false,
   'Salt tells the truth about gear in one season.',
   ARRAY['Florida', 'Inshore', 'Saltwater'],
   'https://images.unsplash.com/photo-1604417429445-2ef33ea36574?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.58&fp-y=0.5&fp-z=1',
   'https://images.unsplash.com/photo-1763653731663-f18a228ca9c6?w=1800&h=600&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.64&fp-y=0.5&fp-z=1.39',
   now() - interval '520 days'),
  ('66660003-0000-4000-8000-000000000003', '55550006-0000-4000-8000-000000000006',
   'North Shore Rod Works', 'north-shore-rod-works',
   'Custom and rebuilt rods from Marquette, Michigan. Guides rewrapped, cork replaced, blanks straight.',
   'active', 4.9, 74, 118, 188, false, false,
   'A rod is a lever with a memory.',
   ARRAY['Michigan', 'Rod building', 'Steelhead'],
   'https://images.unsplash.com/photo-1763047254772-d84e8c3fa346?w=200&h=200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1',
   NULL,
   now() - interval '640 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.slugs (slug, entity_type, entity_id)
VALUES
  ('ozark-bait-and-barrel', 'shop', '66660001-0000-4000-8000-000000000001'),
  ('gulfside-salt-co', 'shop', '66660002-0000-4000-8000-000000000002'),
  ('north-shore-rod-works', 'shop', '66660003-0000-4000-8000-000000000003')
ON CONFLICT (slug) DO NOTHING;

-- 3b. Shop memberships. Every owner needs their Owner row: permission checks read shop_members,
--     never shops.owner_id, so a shop without one locks its own owner out (the 2026-12-02 audit
--     added these by hand). The database now creates the owner's row when a shop is inserted;
--     this keeps the seed correct on a database from before that trigger. Ozark also gets a
--     Manager (Earl) and a Contributor (Sam), so every system role can be signed in as.
INSERT INTO public.shop_members (shop_id, member_id, role_id)
VALUES
  ('66660001-0000-4000-8000-000000000001', '55550001-0000-4000-8000-000000000001',
   '11111111-1111-1111-1111-111111111101'),
  ('66660002-0000-4000-8000-000000000002', '55550002-0000-4000-8000-000000000002',
   '11111111-1111-1111-1111-111111111101'),
  ('66660003-0000-4000-8000-000000000003', '55550006-0000-4000-8000-000000000006',
   '11111111-1111-1111-1111-111111111101'),
  ('66660001-0000-4000-8000-000000000001', '55550005-0000-4000-8000-000000000005',
   '11111111-1111-1111-1111-111111111102'),
  ('66660001-0000-4000-8000-000000000001', '55550008-0000-4000-8000-000000000008',
   '11111111-1111-1111-1111-111111111103')
ON CONFLICT (shop_id, member_id) DO NOTHING;

-- 4. Listings: 60 active (b0000001..60) and 10 sold (b0000061..70).
--    Edge cases are marked with a comment on the row.
INSERT INTO public.listings (
  id, title, description, category, condition, price_cents, status,
  seller_id, member_id, shop_id, is_visible, is_featured, brand, model,
  location_city, location_state, watcher_count, view_count,
  quantity, shipping_paid_by, shipping_price_cents,
  published_at, sold_at, created_at
)
VALUES
  ('b0000001-0000-4000-8000-000000000001', 'St. Croix Avid 7ft MF spinning rod',
   'Fished one season for smallmouth. No nicks in the blank, cork is still pale. Ships in a PVC tube.',
   'rods', 'like_new', 26500, 'active', '55550006-0000-4000-8000-000000000006',
   NULL, '66660003-0000-4000-8000-000000000003', true, false, 'St. Croix', 'Avid AVS70MF',
   'Marquette', 'MI', 18, 240, 1, 'buyer', 2200,
   now() - interval '1 days 1 hours', NULL, now() - interval '1 days 1 hours'),
  ('b0000002-0000-4000-8000-000000000002', 'Ugly Stik GX2 6ft6 medium, two-piece',
   'The rod you lend to your brother-in-law. Guides straight, a little reel-seat wear.',
   'rods', 'good', 8500, 'active', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false, 'Shakespeare', 'Ugly Stik GX2',
   'Nashville', 'TN', 4, 77, 1, 'buyer', 1500,
   now() - interval '3 days 2 hours', NULL, now() - interval '3 days 2 hours'),
  ('b0000003-0000-4000-8000-000000000003', 'G. Loomis NRX+ 852C jig and worm rod',
   'Bought two, fished one. Tags still on, plastic on the grip.',
   'rods', 'new_with_tags', 42000, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'G. Loomis', 'NRX+ 852C JWR',
   'Eureka Springs', 'AR', 36, 512, 1, 'seller', 0,
   now() - interval '2 days 3 hours', NULL, now() - interval '2 days 3 hours'),
  ('b0000004-0000-4000-8000-000000000004', 'Fenwick Eagle 7ft, tip guide replaced',
   'Tip guide is not original and sits a hair off. Fishes fine. Priced for it.',
   'rods', 'fair', 4000, 'active', '55550003-0000-4000-8000-000000000003',
   '55550003-0000-4000-8000-000000000003', NULL, true, false, 'Fenwick', 'Eagle',
   'Brainerd', 'MN', 2, 41, 1, 'buyer', 1400,
   now() - interval '9 days 4 hours', NULL, now() - interval '9 days 4 hours'),
  ('b0000005-0000-4000-8000-000000000005', 'Custom 10ft6 steelhead float rod, rebuilt',
   'Rebuilt on a Lamiglas blank: new cork, new single-foot guides, wraps in dark green. Throws 8 to 12 lb line all day.',
   'rods', 'good', 31000, 'active', '55550006-0000-4000-8000-000000000006',
   NULL, '66660003-0000-4000-8000-000000000003', true, false, 'Lamiglas', 'Custom build',
   'Marquette', 'MI', 22, 301, 1, 'buyer', 1800,
   now() - interval '5 days 5 hours', NULL, now() - interval '5 days 5 hours'),
  ('b0000006-0000-4000-8000-000000000006', 'Temple Fork Outfitters Pro II 9ft 5wt',
   'Never strung. No tube, will ship in a carpet roll core.',
   'rods', 'new_without_tags', 15000, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'TFO', 'Pro II 905-4',
   'Lyons', 'CO', 9, 133, 1, 'buyer', 1600,
   now() - interval '7 days 6 hours', NULL, now() - interval '7 days 6 hours'),
  ('b0000007-0000-4000-8000-000000000007', 'Zebco 33 combo, needs a new tip',
   'Tip broke in a truck door. Reel works. Good kid rod once somebody glues a tip top on.',
   'rods', 'poor', 1500, 'active', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, 'Zebco', '33',
   'Houma', 'LA', 0, 19, 1, 'buyer', 1200,
   now() - interval '12 days 7 hours', NULL, now() - interval '12 days 7 hours'),
  ('b0000008-0000-4000-8000-000000000008', 'Six-rod offshore trolling set with holders',
   'Six matched trolling rods, roller guides, used two trips. Rod holders included. Local pickup preferred, will ship in two boxes.',
   'rods', 'like_new', 54000, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, 'Penn', 'Rampage',
   'Cedar Key', 'FL', 11, 188, 1, 'buyer', 8500,
   now() - interval '4 days 8 hours', NULL, now() - interval '4 days 8 hours'),
  ('b0000009-0000-4000-8000-000000000009', 'Okuma Celilo 8ft6 salmon/steelhead',
   'Good river rod for the money. Cork has fish slime memories, cleaned up fine.',
   'rods', 'good', 12000, 'active', '55550008-0000-4000-8000-000000000008',
   '55550008-0000-4000-8000-000000000008', NULL, true, false, 'Okuma', 'Celilo',
   'Mount Vernon', 'WA', 6, 90, 1, 'buyer', 1800,
   now() - interval '14 days 9 hours', NULL, now() - interval '14 days 9 hours'),
  -- edge case: quantity above 1
  ('b0000010-0000-4000-8000-000000000010', 'Penn Battle III 3000',
   'Rinsed after every trip. Bail is crisp, drag is smooth, a few boat-rash marks on the rotor.',
   'reels', 'good', 9500, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, 'Penn', 'Battle III 3000',
   'Cedar Key', 'FL', 27, 420, 2, 'seller', 0,
   now() - interval '1 days 10 hours', NULL, now() - interval '1 days 10 hours'),
  ('b0000011-0000-4000-8000-000000000011', 'Daiwa Fuego LT 2500',
   'Two trips. Comes with the box and the spare shims.',
   'reels', 'like_new', 16500, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Daiwa', 'Fuego LT 2500D',
   'Eureka Springs', 'AR', 31, 455, 1, 'buyer', 900,
   now() - interval '2 days 11 hours', NULL, now() - interval '2 days 11 hours'),
  -- edge case: title over 110 characters
  ('b0000012-0000-4000-8000-000000000012', 'Vintage Garcia Mitchell 300 spinning reel, original box, spare spool, serviced',
   'Works. Clicks like they all do. Box is rough but complete.',
   'reels', 'fair', 3500, 'active', '55550003-0000-4000-8000-000000000003',
   '55550003-0000-4000-8000-000000000003', NULL, true, false, 'Garcia', 'Mitchell 300',
   'Brainerd', 'MN', 14, 260, 1, 'buyer', 900,
   now() - interval '6 days 12 hours', NULL, now() - interval '6 days 12 hours'),
  ('b0000013-0000-4000-8000-000000000013', 'Shimano Curado DC 150',
   'Unopened. Won it at a tournament and I am a spinning-rod person.',
   'reels', 'new_with_tags', 28000, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, 'Shimano', 'Curado DC 150',
   'Austin', 'TX', 44, 690, 1, 'seller', 0,
   now() - interval '0 days 13 hours', NULL, now() - interval '0 days 13 hours'),
  ('b0000014-0000-4000-8000-000000000014', 'Orvis Battenkill III click-pawl',
   'A simple reel that sings. Light rash on the rim from a rocky bank.',
   'reels', 'good', 21000, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Orvis', 'Battenkill III',
   'Lyons', 'CO', 16, 205, 1, 'buyer', 1000,
   now() - interval '8 days 14 hours', NULL, now() - interval '8 days 14 hours'),
  ('b0000015-0000-4000-8000-000000000015', 'Box of three parts reels',
   'Two Zebcos and a no-name spinning reel. None work. Good for handles, bails and springs.',
   'reels', 'poor', 1200, 'active', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, NULL, NULL,
   'Houma', 'LA', 1, 30, 1, 'buyer', 1100,
   now() - interval '20 days 15 hours', NULL, now() - interval '20 days 15 hours'),
  ('b0000016-0000-4000-8000-000000000016', 'Lamson Liquid 5+ with spare spool',
   'Fished a week in Montana. Both spools, both pouches.',
   'reels', 'like_new', 34000, 'active', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false, 'Lamson', 'Liquid 5+',
   'Livingston', 'MT', 29, 377, 1, 'seller', 0,
   now() - interval '3 days 16 hours', NULL, now() - interval '3 days 16 hours'),
  ('b0000017-0000-4000-8000-000000000017', 'Pflueger President 30',
   'Spooled once and never fished. No box.',
   'reels', 'new_without_tags', 7500, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Pflueger', 'President 30',
   'Eureka Springs', 'AR', 12, 160, 1, 'buyer', 800,
   now() - interval '5 days 17 hours', NULL, now() - interval '5 days 17 hours'),
  -- edge case: eight photos
  ('b0000018-0000-4000-8000-000000000018', 'Penn International 30 two-speed',
   'Serviced in 2025 with receipts. Spooled with 50 lb mono that should be replaced.',
   'reels', 'good', 48000, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, 'Penn', 'International 30VISW',
   'Cedar Key', 'FL', 19, 330, 1, 'buyer', 2400,
   now() - interval '10 days 18 hours', NULL, now() - interval '10 days 18 hours'),
  -- edge case: the $4 item; quantity above 1
  ('b0000019-0000-4000-8000-000000000019', 'Mepps Aglia #2, silver',
   'One spinner, still on the card.',
   'lures', 'new_with_tags', 400, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Mepps', 'Aglia #2',
   'Eureka Springs', 'AR', 3, 52, 6, 'buyer', 400,
   now() - interval '1 days 19 hours', NULL, now() - interval '1 days 19 hours'),
  ('b0000020-0000-4000-8000-000000000020', 'Spoon and spinner lot (11)',
   'Eleven mixed spoons and inline spinners. Hooks are sharp, a couple of split rings need replacing.',
   'lures', 'good', 2800, 'active', '55550003-0000-4000-8000-000000000003',
   '55550003-0000-4000-8000-000000000003', NULL, true, false, NULL, NULL,
   'Brainerd', 'MN', 8, 121, 1, 'buyer', 600,
   now() - interval '2 days 20 hours', NULL, now() - interval '2 days 20 hours'),
  ('b0000021-0000-4000-8000-000000000021', 'Megabass Vision 110 jerkbait, two colors',
   'Two baits, fished a morning each. No hook rash.',
   'lures', 'like_new', 2200, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, 'Megabass', 'Vision Oneten',
   'Austin', 'TX', 21, 300, 1, 'buyer', 500,
   now() - interval '1 days 21 hours', NULL, now() - interval '1 days 21 hours'),
  ('b0000022-0000-4000-8000-000000000022', 'Soft swimbaits, perch pattern (4)',
   'Four 5-inch paddle tails, loose in a bag. Never rigged.',
   'lures', 'new_without_tags', 1800, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, NULL, NULL,
   'Eureka Springs', 'AR', 5, 88, 3, 'buyer', 500,
   now() - interval '4 days 22 hours', NULL, now() - interval '4 days 22 hours'),
  ('b0000023-0000-4000-8000-000000000023', 'Crankbait with teeth marks',
   'A pike got it. Still runs true.',
   'lures', 'fair', 900, 'active', '55550003-0000-4000-8000-000000000003',
   '55550003-0000-4000-8000-000000000003', NULL, true, false, 'Rapala', 'Shad Rap',
   'Brainerd', 'MN', 1, 25, 1, 'buyer', 400,
   now() - interval '15 days 0 hours', NULL, now() - interval '15 days 0 hours'),
  ('b0000024-0000-4000-8000-000000000024', 'Topwater plug collection (6)',
   'Six walking baits and poppers for redfish and trout. Rinsed, hooks swapped to inline singles.',
   'lures', 'good', 4500, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, NULL, NULL,
   'Cedar Key', 'FL', 13, 170, 1, 'seller', 0,
   now() - interval '3 days 1 hours', NULL, now() - interval '3 days 1 hours'),
  ('b0000025-0000-4000-8000-000000000025', 'Lipless crankbait, chrome blue',
   'On the card. Never tied on.',
   'lures', 'new_with_tags', 1400, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, 'Strike King', 'Red Eye Shad',
   'Austin', 'TX', 2, 40, 2, 'buyer', 400,
   now() - interval '6 days 2 hours', NULL, now() - interval '6 days 2 hours'),
  ('b0000026-0000-4000-8000-000000000026', 'Rusty spoon lot for restoration',
   'For people who like polishing brass. Some are older than me.',
   'lures', 'poor', 600, 'active', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, NULL, NULL,
   'Houma', 'LA', 0, 14, 1, 'buyer', 500,
   now() - interval '30 days 3 hours', NULL, now() - interval '30 days 3 hours'),
  ('b0000027-0000-4000-8000-000000000027', 'Parachute Adams, dozen, size 14',
   'Tied this month. Stiff hackle, proper posts.',
   'flies', 'new_with_tags', 3200, 'active', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false, NULL, NULL,
   'Livingston', 'MT', 24, 290, 5, 'seller', 0,
   now() - interval '1 days 4 hours', NULL, now() - interval '1 days 4 hours'),
  ('b0000028-0000-4000-8000-000000000028', 'Loaded fly box, 80 nymphs and dries',
   'A full working box: pheasant tails, hares ears, elk hair caddis, a row of midges. Box included.',
   'flies', 'new_without_tags', 6000, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, NULL, NULL,
   'Lyons', 'CO', 17, 240, 1, 'buyer', 600,
   now() - interval '2 days 5 hours', NULL, now() - interval '2 days 5 hours'),
  -- edge case: one-line description
  ('b0000029-0000-4000-8000-000000000029', 'Stimulators, half dozen, fished once',
   'They float. Size 12, orange bodies, hackle still stiff.',
   'flies', 'good', 1800, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Umpqua', NULL,
   'Lyons', 'CO', 3, 61, 1, 'buyer', 400,
   now() - interval '10 days 6 hours', NULL, now() - interval '10 days 6 hours'),
  ('b0000030-0000-4000-8000-000000000030', 'Intruder-style steelhead flies (6)',
   'Six shank flies in black and blue, pink, and purple. Tied on 35mm shanks with trailing hooks.',
   'flies', 'new_with_tags', 4800, 'active', '55550008-0000-4000-8000-000000000008',
   '55550008-0000-4000-8000-000000000008', NULL, true, false, NULL, NULL,
   'Mount Vernon', 'WA', 11, 150, 2, 'buyer', 500,
   now() - interval '4 days 7 hours', NULL, now() - interval '4 days 7 hours'),
  ('b0000031-0000-4000-8000-000000000031', 'Dry fly assortment in a foam case',
   'About thirty dries, sizes 12 to 18. Case has one cracked hinge.',
   'flies', 'like_new', 2500, 'active', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false, NULL, NULL,
   'Nashville', 'TN', 5, 70, 1, 'buyer', 500,
   now() - interval '18 days 8 hours', NULL, now() - interval '18 days 8 hours'),
  ('b0000032-0000-4000-8000-000000000032', 'Hand-tied articulated streamers, big water set (8)',
   'Eight streamers for brown trout in high water. Heavy, loud, and ugly on purpose.',
   'flies', 'new_with_tags', 7500, 'active', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false, NULL, NULL,
   'Livingston', 'MT', 33, 410, 3, 'seller', 0,
   now() - interval '0 days 9 hours', NULL, now() - interval '0 days 9 hours'),
  ('b0000033-0000-4000-8000-000000000033', 'Plano 3700 boxes, set of four with terminal tackle',
   'Four boxes, half full of hooks, weights and swivels. Latches all work.',
   'tackle', 'good', 3800, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Plano', '3700',
   'Eureka Springs', 'AR', 7, 110, 1, 'buyer', 1200,
   now() - interval '3 days 10 hours', NULL, now() - interval '3 days 10 hours'),
  ('b0000034-0000-4000-8000-000000000034', 'Vintage steel tackle box, loaded',
   'My grandfather’s box. Rust on the corners, trays slide fine. Contents as pictured.',
   'tackle', 'fair', 5500, 'active', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, NULL, NULL,
   'Houma', 'LA', 15, 280, 1, 'buyer', 1600,
   now() - interval '8 days 11 hours', NULL, now() - interval '8 days 11 hours'),
  ('b0000035-0000-4000-8000-000000000035', 'Fishpond Nomad mid-length net',
   'Carbon and fiberglass, rubber bag. Scuffed once on a rock.',
   'tackle', 'like_new', 11000, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Fishpond', 'Nomad Mid-Length',
   'Lyons', 'CO', 20, 255, 1, 'buyer', 1400,
   now() - interval '2 days 12 hours', NULL, now() - interval '2 days 12 hours'),
  ('b0000036-0000-4000-8000-000000000036', 'Soft bait and terminal grab bag',
   'Unopened packs: worms, craws, jig heads, a pack of 3/0 EWG hooks.',
   'tackle', 'new_with_tags', 2400, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, NULL, NULL,
   'Austin', 'TX', 4, 66, 4, 'buyer', 700,
   now() - interval '5 days 13 hours', NULL, now() - interval '5 days 13 hours'),
  ('b0000037-0000-4000-8000-000000000037', 'Wooden landing net, hand laced',
   'Ash hoop, walnut handle, bag re-laced last winter.',
   'tackle', 'good', 6500, 'active', '55550006-0000-4000-8000-000000000006',
   NULL, '66660003-0000-4000-8000-000000000003', true, false, NULL, NULL,
   'Marquette', 'MI', 9, 131, 1, 'buyer', 1300,
   now() - interval '11 days 14 hours', NULL, now() - interval '11 days 14 hours'),
  ('b0000038-0000-4000-8000-000000000038', 'Cast net, 6ft, needs mending',
   'Three holes near the lead line. Mendable in an evening.',
   'tackle', 'poor', 1000, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, NULL, NULL,
   'Cedar Key', 'FL', 1, 22, 1, 'buyer', 900,
   now() - interval '22 days 15 hours', NULL, now() - interval '22 days 15 hours'),
  ('b0000039-0000-4000-8000-000000000039', 'Scientific Anglers Amplitude Smooth WF5F',
   'In the box. Bought the wrong weight.',
   'line', 'new_with_tags', 7000, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Scientific Anglers', 'Amplitude Smooth',
   'Lyons', 'CO', 8, 95, 1, 'seller', 0,
   now() - interval '2 days 16 hours', NULL, now() - interval '2 days 16 hours'),
  ('b0000040-0000-4000-8000-000000000040', 'PowerPro braid 30 lb, 300 yd',
   'Spool is full, label is gone.',
   'line', 'new_without_tags', 1600, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'PowerPro', 'Spectra 30 lb',
   'Eureka Springs', 'AR', 3, 58, 5, 'buyer', 500,
   now() - interval '6 days 17 hours', NULL, now() - interval '6 days 17 hours'),
  ('b0000041-0000-4000-8000-000000000041', 'Skagit head 480 grain with tips',
   'Cast a dozen times. Comes with three sink tips in a wallet.',
   'line', 'like_new', 3500, 'active', '55550008-0000-4000-8000-000000000008',
   '55550008-0000-4000-8000-000000000008', NULL, true, false, 'Airflo', 'Skagit Scout',
   'Mount Vernon', 'WA', 6, 84, 1, 'buyer', 600,
   now() - interval '9 days 18 hours', NULL, now() - interval '9 days 18 hours'),
  ('b0000042-0000-4000-8000-000000000042', 'Fluorocarbon leader, 12 lb, 25 yd',
   'Sealed. Bought two, need one.',
   'line', 'new_with_tags', 900, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, 'Seaguar', 'Blue Label',
   'Cedar Key', 'FL', 1, 33, 8, 'buyer', 400,
   now() - interval '13 days 19 hours', NULL, now() - interval '13 days 19 hours'),
  ('b0000043-0000-4000-8000-000000000043', 'Simms G3 Guide waders, size MK',
   'Three seasons. Leak tested last month: dry. Gravel guard elastic is tired.',
   'apparel', 'good', 24000, 'active', '55550008-0000-4000-8000-000000000008',
   '55550008-0000-4000-8000-000000000008', NULL, true, false, 'Simms', 'G3 Guide',
   'Mount Vernon', 'WA', 25, 340, 1, 'buyer', 1800,
   now() - interval '1 days 20 hours', NULL, now() - interval '1 days 20 hours'),
  ('b0000044-0000-4000-8000-000000000044', 'Patagonia wading jacket, size M',
   'Worn in the rain twice. Hood stiffener intact.',
   'apparel', 'like_new', 9500, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Patagonia', 'River Salt',
   'Lyons', 'CO', 14, 190, 1, 'buyer', 1200,
   now() - interval '4 days 21 hours', NULL, now() - interval '4 days 21 hours'),
  ('b0000045-0000-4000-8000-000000000045', 'Trucker hat, gray and black',
   'Never worn. One size.',
   'apparel', 'new_with_tags', 2800, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Sawgrass', NULL,
   'Eureka Springs', 'AR', 2, 47, 3, 'buyer', 600,
   now() - interval '3 days 22 hours', NULL, now() - interval '3 days 22 hours'),
  ('b0000046-0000-4000-8000-000000000046', 'Chest waders with boots attached, size 10',
   'Neoprene, warm, one patched knee. Good duck-blind and catfish waders.',
   'apparel', 'fair', 4500, 'active', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, NULL, NULL,
   'Houma', 'LA', 3, 55, 1, 'buyer', 2000,
   now() - interval '17 days 0 hours', NULL, now() - interval '17 days 0 hours'),
  ('b0000047-0000-4000-8000-000000000047', 'Fishing vest, loaded pockets',
   'Vest plus what was in it: nippers, forceps, two tippet spools, a fly patch.',
   'apparel', 'good', 6000, 'active', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false, 'Orvis', NULL,
   'Nashville', 'TN', 7, 102, 1, 'buyer', 1000,
   now() - interval '7 days 1 hours', NULL, now() - interval '7 days 1 hours'),
  ('b0000048-0000-4000-8000-000000000048', 'Sun hoodie, UPF 50, size L',
   'Tried on, too long in the arms. No tags.',
   'apparel', 'new_without_tags', 3500, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, 'Free Fly', NULL,
   'Cedar Key', 'FL', 10, 140, 2, 'seller', 0,
   now() - interval '2 days 2 hours', NULL, now() - interval '2 days 2 hours'),
  ('b0000049-0000-4000-8000-000000000049', 'Garmin Echomap UHD 93sv with transducer',
   'Came off the console when I upgraded. Includes GT56 transducer, mount, and power cable.',
   'electronics', 'good', 65000, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Garmin', 'Echomap UHD 93sv',
   'Eureka Springs', 'AR', 38, 560, 1, 'buyer', 2800,
   now() - interval '2 days 3 hours', NULL, now() - interval '2 days 3 hours'),
  ('b0000050-0000-4000-8000-000000000050', 'Humminbird Helix 10 MEGA SI+ G4N',
   'One season. Screen protector on since day one. Box and all cables.',
   'electronics', 'like_new', 115000, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, 'Humminbird', 'Helix 10 MEGA SI+',
   'Austin', 'TX', 41, 610, 1, 'seller', 0,
   now() - interval '5 days 4 hours', NULL, now() - interval '5 days 4 hours'),
  ('b0000051-0000-4000-8000-000000000051', 'Portable flasher for ice fishing',
   'Battery holds about four hours now. Unit reads fine.',
   'electronics', 'fair', 8000, 'active', '55550003-0000-4000-8000-000000000003',
   '55550003-0000-4000-8000-000000000003', NULL, true, false, 'Vexilar', 'FL-8',
   'Brainerd', 'MN', 5, 93, 1, 'buyer', 1800,
   now() - interval '12 days 5 hours', NULL, now() - interval '12 days 5 hours'),
  ('b0000052-0000-4000-8000-000000000052', 'Handheld marine GPS',
   'Sealed in the box. Never powered on.',
   'electronics', 'new_with_tags', 13000, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, 'Garmin', 'GPSMAP 79s',
   'Cedar Key', 'FL', 6, 88, 1, 'buyer', 900,
   now() - interval '6 days 6 hours', NULL, now() - interval '6 days 6 hours'),
  ('b0000053-0000-4000-8000-000000000053', 'Old fish finder head unit, no transducer',
   'Powers on. Sold for parts or for someone with the right transducer in a drawer.',
   'electronics', 'poor', 2500, 'active', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, 'Lowrance', NULL,
   'Houma', 'LA', 0, 17, 1, 'buyer', 1200,
   now() - interval '26 days 7 hours', NULL, now() - interval '26 days 7 hours'),
  -- edge case: the $4,800 item; description over 1,500 characters
  ('b0000054-0000-4000-8000-000000000054', '17ft aluminum bass boat, 60hp four-stroke, trailer',
   'Selling my bass boat because the kids are grown and I fish from a kayak now. I am the second owner and have every receipt since 2014. Hull: 17 ft 6 in aluminum, welded, no leaks, a few dock scrapes on the port side that I have photographed. Transom is solid; I had it inspected last spring. Motor: 60 hp four-stroke, about 310 hours, water pump and lower unit oil done in March, starts on the first turn cold. Trolling motor: 24 volt bow mount with spot lock, two batteries new last season, onboard charger included. Electronics: a 7 inch unit at the console and a 5 inch at the bow, both with transducers, both working. Livewell pump replaced two years ago and the aerator timer works. Trailer: single axle, new bearings and tires in 2025, lights all work, spare included, title in hand for both boat and trailer. What is wrong with it: the carpet on the front deck is worn through in one spot by the pedal, the driver seat has a split seam, the bilge pump float switch is lazy and I run it from the manual switch, and the tach reads about 200 rpm low. I have fished it hard on Table Rock and Bull Shoals and it has never left me on the water. Local pickup only, obviously. I will meet at a ramp so you can run it before any money moves. Comes with two life jackets, a throwable, the cover (faded, no tears), dock lines, and the paddle I never needed. No trades, and I am in no rush, so please do not send half-price offers. Happy to answer questions, send more photos of anything, or get on a call and walk around the boat with the camera before you make the drive.',
   'watercraft', 'good', 480000, 'active', '55550001-0000-4000-8000-000000000001',
   '55550001-0000-4000-8000-000000000001', NULL, true, false, 'Tracker', 'Pro Team 175',
   'Eureka Springs', 'AR', 52, 980, 1, 'buyer', 0,
   now() - interval '3 days 8 hours', NULL, now() - interval '3 days 8 hours'),
  ('b0000055-0000-4000-8000-000000000055', 'Old Town Sportsman 120 PDL pedal kayak',
   'Twenty trips. Pedal drive greased and stored indoors. Seat and rudder perfect.',
   'watercraft', 'like_new', 145000, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, 'Old Town', 'Sportsman 120 PDL',
   'Austin', 'TX', 47, 720, 1, 'buyer', 0,
   now() - interval '1 days 9 hours', NULL, now() - interval '1 days 9 hours'),
  ('b0000056-0000-4000-8000-000000000056', 'Sit-on-top fishing kayak, 10ft, with paddle',
   'Sun faded, scratched on the keel, floats and tracks fine. Two flush rod holders.',
   'watercraft', 'fair', 38000, 'active', '55550002-0000-4000-8000-000000000002',
   NULL, '66660002-0000-4000-8000-000000000002', true, false, NULL, NULL,
   'Cedar Key', 'FL', 16, 270, 1, 'buyer', 0,
   now() - interval '9 days 10 hours', NULL, now() - interval '9 days 10 hours'),
  ('b0000057-0000-4000-8000-000000000057', 'Float tube with fins and pump',
   'U-boat style tube. Bladders hold air for a week. Fins are size 9 to 11.',
   'watercraft', 'good', 29000, 'active', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Outcast', 'Fish Cat 4',
   'Lyons', 'CO', 8, 118, 1, 'buyer', 3500,
   now() - interval '14 days 11 hours', NULL, now() - interval '14 days 11 hours'),
  ('b0000058-0000-4000-8000-000000000058', 'Minnow trap and bait bucket set',
   'Wire trap, insulated bucket, clip-on aerator.',
   'other', 'good', 4500, 'active', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, NULL, NULL,
   'Eureka Springs', 'AR', 2, 39, 1, 'buyer', 1400,
   now() - interval '8 days 12 hours', NULL, now() - interval '8 days 12 hours'),
  ('b0000059-0000-4000-8000-000000000059', 'Rod rack for a truck bed, holds six',
   'Powder-coated steel. Bolts and clamps included.',
   'other', 'like_new', 8500, 'active', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, NULL, NULL,
   'Austin', 'TX', 6, 97, 1, 'buyer', 2200,
   now() - interval '5 days 13 hours', NULL, now() - interval '5 days 13 hours'),
  ('b0000060-0000-4000-8000-000000000060', 'Fishing books, lot of five',
   'Trout bum classics. Spines uncracked.',
   'other', 'new_without_tags', 2000, 'active', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false, NULL, NULL,
   'Nashville', 'TN', 1, 28, 1, 'buyer', 800,
   now() - interval '19 days 14 hours', NULL, now() - interval '19 days 14 hours'),
  ('b0000061-0000-4000-8000-000000000061', 'Shimano Stradic FL 2500',
   'Clean reel, fresh grease.',
   'reels', 'good', 14000, 'sold', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Shimano', 'Stradic FL 2500',
   'Eureka Springs', 'AR', 22, 400, 1, 'buyer', 900,
   now() - interval '35 days', now() - interval '1 days', now() - interval '35 days'),
  ('b0000062-0000-4000-8000-000000000062', 'Sage Foundation 9ft 6wt',
   'Fished a week.',
   'rods', 'like_new', 38000, 'sold', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Sage', 'Foundation 690-4',
   'Lyons', 'CO', 18, 310, 1, 'seller', 0,
   now() - interval '40 days', now() - interval '3 days', now() - interval '40 days'),
  ('b0000063-0000-4000-8000-000000000063', 'Jig lot, football heads (20)',
   'Twenty jigs, mixed weights.',
   'lures', 'good', 3000, 'sold', '55550007-0000-4000-8000-000000000007',
   '55550007-0000-4000-8000-000000000007', NULL, true, false, NULL, NULL,
   'Austin', 'TX', 6, 120, 1, 'buyer', 600,
   now() - interval '28 days', now() - interval '6 days', now() - interval '28 days'),
  ('b0000064-0000-4000-8000-000000000064', 'Euro nymph selection (24)',
   'Tungsten beads, barbless.',
   'flies', 'new_with_tags', 4000, 'sold', '33333333-3333-3333-3333-333333333333',
   NULL, '44444444-4444-4444-4444-444444444444', true, false, NULL, NULL,
   'Livingston', 'MT', 14, 205, 1, 'seller', 0,
   now() - interval '25 days', now() - interval '8 days', now() - interval '25 days'),
  ('b0000065-0000-4000-8000-000000000065', 'Korkers wading boots, size 11',
   'Two sole sets included.',
   'apparel', 'good', 13000, 'sold', '55550008-0000-4000-8000-000000000008',
   '55550008-0000-4000-8000-000000000008', NULL, true, false, 'Korkers', 'Devil’s Canyon',
   'Mount Vernon', 'WA', 9, 160, 1, 'buyer', 1600,
   now() - interval '45 days', now() - interval '11 days', now() - interval '45 days'),
  ('b0000066-0000-4000-8000-000000000066', 'Lowrance Elite FS 7',
   'Works as it should.',
   'electronics', 'good', 30000, 'sold', '55550001-0000-4000-8000-000000000001',
   NULL, '66660001-0000-4000-8000-000000000001', true, false, 'Lowrance', 'Elite FS 7',
   'Eureka Springs', 'AR', 25, 365, 1, 'buyer', 2000,
   now() - interval '50 days', now() - interval '14 days', now() - interval '50 days'),
  ('b0000067-0000-4000-8000-000000000067', 'Tackle backpack with four trays',
   'Zippers all good.',
   'tackle', 'like_new', 7000, 'sold', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222', NULL, true, false, NULL, NULL,
   'Nashville', 'TN', 5, 98, 1, 'buyer', 1500,
   now() - interval '33 days', now() - interval '17 days', now() - interval '33 days'),
  ('b0000068-0000-4000-8000-000000000068', '12ft jon boat, flat bottom',
   'No leaks. No motor.',
   'watercraft', 'good', 90000, 'sold', '55550005-0000-4000-8000-000000000005',
   '55550005-0000-4000-8000-000000000005', NULL, true, false, NULL, NULL,
   'Houma', 'LA', 30, 520, 1, 'buyer', 0,
   now() - interval '60 days', now() - interval '21 days', now() - interval '60 days'),
  ('b0000069-0000-4000-8000-000000000069', 'Rio Gold WF4F',
   'Boxed.',
   'line', 'new_with_tags', 5500, 'sold', '55550004-0000-4000-8000-000000000004',
   '55550004-0000-4000-8000-000000000004', NULL, true, false, 'Rio', 'Gold',
   'Lyons', 'CO', 4, 77, 1, 'seller', 0,
   now() - interval '22 days', now() - interval '25 days', now() - interval '22 days'),
  ('b0000070-0000-4000-8000-000000000070', 'Abu Garcia Ambassadeur 5000',
   'Red one. Needs a clean.',
   'reels', 'fair', 6000, 'sold', '55550003-0000-4000-8000-000000000003',
   '55550003-0000-4000-8000-000000000003', NULL, true, false, 'Abu Garcia', 'Ambassadeur 5000',
   'Brainerd', 'MN', 12, 230, 1, 'buyer', 900,
   now() - interval '55 days', now() - interval '29 days', now() - interval '55 days')
ON CONFLICT (id) DO NOTHING;

-- 5. Photos. listing_photos has no natural key to conflict on, so the insert is guarded:
--    it only runs for listings that have no photos yet, which is what makes a second apply a no-op.
INSERT INTO public.listing_photos (listing_id, image_url, thumbnail_url, position)
SELECT v.listing_id::uuid, v.image_url, NULL, v.position
FROM (VALUES
  ('b0000001-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1529230117010-b6c436154f25?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000002-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1759259639638-0202c16b9458?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.62&fp-z=1.7', 0),
  ('b0000003-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1541742425281-c1d3fc8aff96?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000003-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1676396096916-4d1849f66e45?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000004-0000-4000-8000-000000000004', 'https://images.unsplash.com/photo-1771056511594-05e25e299812?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000005-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1763047254772-d84e8c3fa346?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000005-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1583249598754-b7a2f59651fb?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000005-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1613742518061-7b65f85ec418?w=1200&q=75&fm=jpg&fit=crop', 2),
  ('b0000006-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1657071825728-390f4dad9b31?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000007-0000-4000-8000-000000000007', 'https://images.unsplash.com/photo-1624218656926-da680b8127c9?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000008-0000-4000-8000-000000000008', 'https://images.unsplash.com/photo-1619054976487-7198b8924922?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000008-0000-4000-8000-000000000008', 'https://images.unsplash.com/photo-1761303506065-872086753a0c?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000008-0000-4000-8000-000000000008', 'https://images.unsplash.com/photo-1537872384762-e785271d14f8?w=1200&q=75&fm=jpg&fit=crop', 2),
  ('b0000009-0000-4000-8000-000000000009', 'https://images.unsplash.com/photo-1764549045790-f40e61a8edc4?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000010-0000-4000-8000-000000000010', 'https://images.unsplash.com/photo-1650081484358-b338642813c0?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000011-0000-4000-8000-000000000011', 'https://images.unsplash.com/photo-1687143011322-67bcdb248d65?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000012-0000-4000-8000-000000000012', 'https://images.unsplash.com/photo-1729362337858-49794cc5aa22?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000012-0000-4000-8000-000000000012', 'https://images.unsplash.com/photo-1684495598276-453d74f4d96f?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000013-0000-4000-8000-000000000013', 'https://images.unsplash.com/photo-1583249598754-b7a2f59651fb?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000014-0000-4000-8000-000000000014', 'https://images.unsplash.com/photo-1566014727723-20aa739a7b11?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000015-0000-4000-8000-000000000015', 'https://images.unsplash.com/photo-1656331590861-af0568640836?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000016-0000-4000-8000-000000000016', 'https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000016-0000-4000-8000-000000000016', 'https://images.unsplash.com/photo-1452109436269-d410ed332571?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000017-0000-4000-8000-000000000017', 'https://images.unsplash.com/photo-1588623421822-cfe216893703?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1537872384762-e785271d14f8?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1716984313065-977c85f8cdb2?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1535036997436-f088d7774803?w=1200&q=75&fm=jpg&fit=crop', 2),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1657071825728-390f4dad9b31?w=1200&q=75&fm=jpg&fit=crop', 3),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1505850557988-b858c0aec076?w=1200&q=75&fm=jpg&fit=crop', 4),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1532985686121-69cd16c17471?w=1200&q=75&fm=jpg&fit=crop', 5),
  ('b0000018-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1593442998882-7cb49031174b?w=1200&q=75&fm=jpg&fit=crop', 6),
  ('b0000019-0000-4000-8000-000000000019', 'https://images.unsplash.com/photo-1570353825353-5daea21cdc4d?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000020-0000-4000-8000-000000000020', 'https://images.unsplash.com/photo-1592929043000-fbea34bc8ad5?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000020-0000-4000-8000-000000000020', 'https://images.unsplash.com/photo-1592928230658-87ab4b4141a6?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000021-0000-4000-8000-000000000021', 'https://images.unsplash.com/photo-1707059833911-8a3ab7b396ec?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000021-0000-4000-8000-000000000021', 'https://images.unsplash.com/photo-1695189545827-43ca5dc1629f?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000022-0000-4000-8000-000000000022', 'https://images.unsplash.com/photo-1762110749192-8d936cf59911?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000022-0000-4000-8000-000000000022', 'https://images.unsplash.com/photo-1762110751033-882a1ecc63ea?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000023-0000-4000-8000-000000000023', 'https://images.unsplash.com/photo-1762110807986-1f71d85df1bb?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000024-0000-4000-8000-000000000024', 'https://images.unsplash.com/photo-1604417429445-2ef33ea36574?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000024-0000-4000-8000-000000000024', 'https://images.unsplash.com/photo-1695189545827-43ca5dc1629f?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000025-0000-4000-8000-000000000025', 'https://images.unsplash.com/photo-1762110745505-68a0a9a10d68?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000026-0000-4000-8000-000000000026', 'https://images.unsplash.com/photo-1592929043000-fbea34bc8ad5?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000027-0000-4000-8000-000000000027', 'https://images.unsplash.com/photo-1750944730385-c99159c4baee?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000027-0000-4000-8000-000000000027', 'https://images.unsplash.com/photo-1750944530598-584ae01e4a18?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000028-0000-4000-8000-000000000028', 'https://images.unsplash.com/photo-1506098920664-bd27e1edfe6a?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000028-0000-4000-8000-000000000028', 'https://images.unsplash.com/photo-1600544141525-047f56e42f79?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000029-0000-4000-8000-000000000029', 'https://images.unsplash.com/photo-1687873560542-c89c0605ef44?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000030-0000-4000-8000-000000000030', 'https://images.unsplash.com/photo-1651185474370-951cb4b28184?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000030-0000-4000-8000-000000000030', 'https://images.unsplash.com/photo-1600544141525-047f56e42f79?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000031-0000-4000-8000-000000000031', 'https://images.unsplash.com/photo-1590003789453-9bec53d5d499?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000032-0000-4000-8000-000000000032', 'https://images.unsplash.com/photo-1611954838324-90796cec6278?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000032-0000-4000-8000-000000000032', 'https://images.unsplash.com/photo-1750944730385-c99159c4baee?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000033-0000-4000-8000-000000000033', 'https://images.unsplash.com/photo-1783464553837-c6829805772d?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000033-0000-4000-8000-000000000033', 'https://images.unsplash.com/photo-1783464553842-96bec1c4d8e7?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000034-0000-4000-8000-000000000034', 'https://images.unsplash.com/photo-1611110176776-ea2a9ba5d376?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000034-0000-4000-8000-000000000034', 'https://images.unsplash.com/photo-1645072773972-d6f591c8d21d?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000035-0000-4000-8000-000000000035', 'https://images.unsplash.com/photo-1626640674019-ec2ed4e9506a?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000036-0000-4000-8000-000000000036', 'https://images.unsplash.com/photo-1586920917141-71ffe0798441?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000037-0000-4000-8000-000000000037', 'https://images.unsplash.com/photo-1689709112699-779cbf0eb1f5?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000037-0000-4000-8000-000000000037', 'https://images.unsplash.com/photo-1612456534843-0f299dd61684?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000038-0000-4000-8000-000000000038', 'https://images.unsplash.com/photo-1502312288937-ab7650a1ed41?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000039-0000-4000-8000-000000000039', 'https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000040-0000-4000-8000-000000000040', 'https://images.unsplash.com/photo-1692617986895-383082fe0f84?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000041-0000-4000-8000-000000000041', 'https://images.unsplash.com/photo-1716984313065-977c85f8cdb2?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000042-0000-4000-8000-000000000042', 'https://images.unsplash.com/photo-1593442998882-7cb49031174b?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000043-0000-4000-8000-000000000043', 'https://images.unsplash.com/photo-1611954268683-6a7fab18afdf?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000043-0000-4000-8000-000000000043', 'https://images.unsplash.com/photo-1527906006592-285d9a58ef10?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000044-0000-4000-8000-000000000044', 'https://images.unsplash.com/photo-1505852959938-8193566b2f8e?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000045-0000-4000-8000-000000000045', 'https://images.unsplash.com/photo-1695189465737-8823832b0f97?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000046-0000-4000-8000-000000000046', 'https://images.unsplash.com/photo-1646316147205-621c91bfae62?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000047-0000-4000-8000-000000000047', 'https://images.unsplash.com/photo-1634540391897-f7929a7674ba?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000048-0000-4000-8000-000000000048', 'https://images.unsplash.com/photo-1695187101014-d34735a4a951?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000049-0000-4000-8000-000000000049', 'https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000050-0000-4000-8000-000000000050', 'https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.36&fp-y=0.36&fp-z=2.2', 0),
  ('b0000051-0000-4000-8000-000000000051', 'https://images.unsplash.com/photo-1764182160030-f274751838a3?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000052-0000-4000-8000-000000000052', 'https://images.unsplash.com/photo-1676396096916-4d1849f66e45?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000053-0000-4000-8000-000000000053', 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.42&fp-z=1.7', 0),
  ('b0000054-0000-4000-8000-000000000054', 'https://images.unsplash.com/photo-1783459221893-716af41484ff?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000054-0000-4000-8000-000000000054', 'https://images.unsplash.com/photo-1516894039413-0ee3187dbd9d?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000054-0000-4000-8000-000000000054', 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&q=75&fm=jpg&fit=crop', 2),
  ('b0000054-0000-4000-8000-000000000054', 'https://images.unsplash.com/photo-1763653731663-f18a228ca9c6?w=1200&q=75&fm=jpg&fit=crop', 3),
  ('b0000055-0000-4000-8000-000000000055', 'https://images.unsplash.com/photo-1606370889351-6ee4e339312d?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000055-0000-4000-8000-000000000055', 'https://images.unsplash.com/photo-1764182160030-f274751838a3?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000055-0000-4000-8000-000000000055', 'https://images.unsplash.com/photo-1595951294141-329602bb14fd?w=1200&q=75&fm=jpg&fit=crop', 2),
  ('b0000056-0000-4000-8000-000000000056', 'https://images.unsplash.com/photo-1763653731663-f18a228ca9c6?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000056-0000-4000-8000-000000000056', 'https://images.unsplash.com/photo-1762655889164-a8c60705d314?w=1200&q=75&fm=jpg&fit=crop', 1),
  ('b0000057-0000-4000-8000-000000000057', 'https://images.unsplash.com/photo-1762654514822-74b2d444814a?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000058-0000-4000-8000-000000000058', 'https://images.unsplash.com/photo-1503145854865-b4fb2ab87e1b?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000059-0000-4000-8000-000000000059', 'https://images.unsplash.com/photo-1761171865044-f6f959fd07ea?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000060-0000-4000-8000-000000000060', 'https://images.unsplash.com/photo-1632862316541-0b75b0126544?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000061-0000-4000-8000-000000000061', 'https://images.unsplash.com/photo-1650081484358-b338642813c0?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000062-0000-4000-8000-000000000062', 'https://images.unsplash.com/photo-1566014727723-20aa739a7b11?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000063-0000-4000-8000-000000000063', 'https://images.unsplash.com/photo-1592928230658-87ab4b4141a6?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000064-0000-4000-8000-000000000064', 'https://images.unsplash.com/photo-1750944530598-584ae01e4a18?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000065-0000-4000-8000-000000000065', 'https://images.unsplash.com/photo-1661348581998-8def028c2509?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000066-0000-4000-8000-000000000066', 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000067-0000-4000-8000-000000000067', 'https://images.unsplash.com/photo-1695918432235-ff769e8233c2?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000068-0000-4000-8000-000000000068', 'https://images.unsplash.com/photo-1783459221893-716af41484ff?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000069-0000-4000-8000-000000000069', 'https://images.unsplash.com/photo-1716984313065-977c85f8cdb2?w=1200&q=75&fm=jpg&fit=crop', 0),
  ('b0000070-0000-4000-8000-000000000070', 'https://images.unsplash.com/photo-1684495598276-453d74f4d96f?w=1200&q=75&fm=jpg&fit=crop', 0)
) AS v(listing_id, image_url, position)
WHERE NOT EXISTS (
  SELECT 1 FROM public.listing_photos p WHERE p.listing_id = v.listing_id::uuid
);

UPDATE public.listings l
SET cover_photo_url = (
  SELECT p.image_url FROM public.listing_photos p
  WHERE p.listing_id = l.id ORDER BY p.position LIMIT 1
)
WHERE l.cover_photo_url IS NULL
  AND l.id::text LIKE 'b00000%';

-- 6. Hold every live listing to the app's own publishing rules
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
WHERE id::text LIKE 'b00000%'
  AND shipping_paid_by IS NOT NULL
  AND (weight_oz IS NULL OR weight_oz <= 0);

-- Photos in the insert above that changed on 2026-12-28: each of these listings led with a
-- photograph of other gear than its title names (a fly reel on a pair of waders), or one that
-- no frame could crop well. A fresh database gets them from the insert; this brings a database
-- seeded before then in line, in place, and runs before the second-photo statement below so the
-- two never leave a listing showing one photograph twice. A second apply changes nothing.
WITH moved_photo(listing_id, position, image_url) AS (VALUES
  ('b0000002-0000-4000-8000-000000000002', 0, 'https://images.unsplash.com/photo-1759259639638-0202c16b9458?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.62&fp-z=1.7'),
  ('b0000006-0000-4000-8000-000000000006', 0, 'https://images.unsplash.com/photo-1657071825728-390f4dad9b31?w=1200&q=75&fm=jpg&fit=crop'),
  ('b0000012-0000-4000-8000-000000000012', 0, 'https://images.unsplash.com/photo-1729362337858-49794cc5aa22?w=1200&q=75&fm=jpg&fit=crop'),
  ('b0000012-0000-4000-8000-000000000012', 1, 'https://images.unsplash.com/photo-1684495598276-453d74f4d96f?w=1200&q=75&fm=jpg&fit=crop'),
  ('b0000049-0000-4000-8000-000000000049', 0, 'https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&q=75&fm=jpg&fit=crop'),
  ('b0000050-0000-4000-8000-000000000050', 0, 'https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.36&fp-y=0.36&fp-z=2.2'),
  ('b0000053-0000-4000-8000-000000000053', 0, 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.42&fp-z=1.7')
)
UPDATE public.listing_photos p
SET image_url = m.image_url, thumbnail_url = NULL, focal_x = 50, focal_y = 50
FROM moved_photo m
WHERE p.listing_id = m.listing_id::uuid
  AND p.position = m.position
  AND p.image_url <> m.image_url;

-- A seeded listing's cover is its first photo, whichever statement put it there.
UPDATE public.listings l
SET cover_photo_url = f.image_url
FROM (
  SELECT DISTINCT ON (p.listing_id) p.listing_id, p.image_url
  FROM public.listing_photos p
  ORDER BY p.listing_id, p.position
) f
WHERE l.id = f.listing_id
  AND l.id::text LIKE 'b00000%'
  AND l.cover_photo_url IS DISTINCT FROM f.image_url;

-- A second photo for each live listing the photos above leave with one. Each is chosen by hand:
-- a photograph already in the seed files of the same kind of gear, or, where nothing else shows
-- that kind of item, the listing's own photo at a square crop (`h=1200&crop=entropy`). Until
-- 2026-12-03 this statement borrowed "the first unused photo" of any listing in the category,
-- which put mismatched gear on seeded listings and, on a used local database, other people's test
-- uploads. The UPDATE replaces such a borrowed photo in place on a database seeded before then;
-- the INSERT adds the photo where it is missing. A second apply changes nothing.
-- Four listings (29, 39, 57, 60) were missing from this table until 2026-12-22: on the database
-- the table was written against they had already been bought in testing, so the guard, which reads
-- live listings only, never saw them. The first rebuild from zero (`pnpm demo:reset`) did.
WITH second_photo(listing_id, image_url) AS (VALUES
  ('b0000001-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1759259639638-0202c16b9458?w=1200&q=75&fm=jpg&fit=crop'), -- spinning rod (Ugly Stik)
  ('b0000002-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1529230117010-b6c436154f25?w=1200&q=75&fm=jpg&fit=crop'), -- spinning rod (St. Croix)
  ('b0000006-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1601776945824-880c978dd931?w=1200&q=75&fm=jpg&fit=crop'), -- the rod blank and lure that was this listing's cover until 2026-12-28; the fly reel on the rod is first now
  ('b0000007-0000-4000-8000-000000000007', 'https://images.unsplash.com/photo-1624218656926-da680b8127c9?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other spincast combo
  ('b0000009-0000-4000-8000-000000000009', 'https://images.unsplash.com/photo-1613742518061-7b65f85ec418?w=1200&q=75&fm=jpg&fit=crop'), -- steelhead rod (the float rod's third photo)
  ('b0000010-0000-4000-8000-000000000010', 'https://images.unsplash.com/photo-1687143011322-67bcdb248d65?w=1200&q=75&fm=jpg&fit=crop'), -- spinning reel (Daiwa Fuego)
  ('b0000011-0000-4000-8000-000000000011', 'https://images.unsplash.com/photo-1650081484358-b338642813c0?w=1200&q=75&fm=jpg&fit=crop'), -- spinning reel (Penn Battle)
  ('b0000013-0000-4000-8000-000000000013', 'https://images.unsplash.com/photo-1605064931297-f1ea6b59b654?w=1200&q=75&fm=jpg&fit=crop'), -- baitcaster (Abu Garcia Revo)
  ('b0000014-0000-4000-8000-000000000014', 'https://images.unsplash.com/photo-1452109436269-d410ed332571?w=1200&q=75&fm=jpg&fit=crop'), -- fly reel (Lamson, second photo)
  ('b0000015-0000-4000-8000-000000000015', 'https://images.unsplash.com/photo-1729362337858-49794cc5aa22?w=1200&q=75&fm=jpg&fit=crop'), -- vintage spinning reel (Mitchell, second photo)
  ('b0000017-0000-4000-8000-000000000017', 'https://images.unsplash.com/photo-1593442998882-7cb49031174b?w=1200&q=75&fm=jpg&fit=crop'), -- spinning reel (Stradic)
  ('b0000019-0000-4000-8000-000000000019', 'https://images.unsplash.com/photo-1592929043000-fbea34bc8ad5?w=1200&q=75&fm=jpg&fit=crop'), -- spinners (the spoon and spinner lot)
  ('b0000023-0000-4000-8000-000000000023', 'https://images.unsplash.com/photo-1762110745505-68a0a9a10d68?w=1200&q=75&fm=jpg&fit=crop'), -- crankbait (lipless crankbait)
  ('b0000025-0000-4000-8000-000000000025', 'https://images.unsplash.com/photo-1762110807986-1f71d85df1bb?w=1200&q=75&fm=jpg&fit=crop'), -- crankbait
  ('b0000026-0000-4000-8000-000000000026', 'https://images.unsplash.com/photo-1592928230658-87ab4b4141a6?w=1200&q=75&fm=jpg&fit=crop'), -- spoons (the spoon lot, second photo)
  ('b0000029-0000-4000-8000-000000000029', 'https://images.unsplash.com/photo-1590003789453-9bec53d5d499?w=1200&q=75&fm=jpg&fit=crop'), -- dry flies (the Parachute Adams listing's photo)
  ('b0000031-0000-4000-8000-000000000031', 'https://images.unsplash.com/photo-1687873560542-c89c0605ef44?w=1200&q=75&fm=jpg&fit=crop'), -- dry flies (stimulators)
  ('b0000035-0000-4000-8000-000000000035', 'https://images.unsplash.com/photo-1689709112699-779cbf0eb1f5?w=1200&q=75&fm=jpg&fit=crop'), -- landing net (wooden net)
  ('b0000036-0000-4000-8000-000000000036', 'https://images.unsplash.com/photo-1783464553842-96bec1c4d8e7?w=1200&q=75&fm=jpg&fit=crop'), -- terminal tackle (the Plano set, second photo)
  ('b0000038-0000-4000-8000-000000000038', 'https://images.unsplash.com/photo-1502312288937-ab7650a1ed41?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other cast net
  ('b0000039-0000-4000-8000-000000000039', 'https://images.unsplash.com/photo-1716984313065-977c85f8cdb2?w=1200&q=75&fm=jpg&fit=crop'), -- fly line (the other fly line listing's photo)
  ('b0000040-0000-4000-8000-000000000040', 'https://images.unsplash.com/photo-1692617986895-383082fe0f84?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other braid
  ('b0000041-0000-4000-8000-000000000041', 'https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop'), -- fly line (the Amplitude listing's photo)
  ('b0000042-0000-4000-8000-000000000042', 'https://images.unsplash.com/photo-1692617986895-383082fe0f84?w=1200&q=75&fm=jpg&fit=crop'), -- line spool (PowerPro braid)
  ('b0000044-0000-4000-8000-000000000044', 'https://images.unsplash.com/photo-1505852959938-8193566b2f8e?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=focalpoint&fp-x=0.38&fp-y=0.55&fp-z=1.6'), -- own photo, a closer square crop on the jacket and pack: no other jacket
  ('b0000045-0000-4000-8000-000000000045', 'https://images.unsplash.com/photo-1695189465737-8823832b0f97?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other hat
  ('b0000046-0000-4000-8000-000000000046', 'https://images.unsplash.com/photo-1597957722301-dc702c4e91ec?w=1200&q=75&fm=jpg&fit=crop'), -- waders (Simms Freestone)
  ('b0000047-0000-4000-8000-000000000047', 'https://images.unsplash.com/photo-1634540391897-f7929a7674ba?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other vest
  ('b0000048-0000-4000-8000-000000000048', 'https://images.unsplash.com/photo-1695187101014-d34735a4a951?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other hoodie
  ('b0000049-0000-4000-8000-000000000049', 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&q=75&fm=jpg&fit=crop'), -- a chartplotter at the helm (the Lowrance Hook listing's photo)
  ('b0000050-0000-4000-8000-000000000050', 'https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&q=75&fm=jpg&fit=crop'), -- a chartplotter at the helm (the Lowrance Hook listing's photo)
  ('b0000051-0000-4000-8000-000000000051', 'https://images.unsplash.com/photo-1764182160030-f274751838a3?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other flasher
  ('b0000052-0000-4000-8000-000000000052', 'https://images.unsplash.com/photo-1676396096916-4d1849f66e45?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other GPS
  ('b0000053-0000-4000-8000-000000000053', 'https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&q=75&fm=jpg&fit=crop'), -- two head units at a helm (the Garmin Echomap listing's photo)
  ('b0000057-0000-4000-8000-000000000057', 'https://images.unsplash.com/photo-1762654514822-74b2d444814a?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other float tube
  ('b0000058-0000-4000-8000-000000000058', 'https://images.unsplash.com/photo-1503145854865-b4fb2ab87e1b?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other bait gear
  ('b0000059-0000-4000-8000-000000000059', 'https://images.unsplash.com/photo-1761171865044-f6f959fd07ea?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy'), -- own photo, square crop: no other rod rack
  ('b0000060-0000-4000-8000-000000000060', 'https://images.unsplash.com/photo-1632862316541-0b75b0126544?w=1200&h=1200&q=75&fm=jpg&fit=crop&crop=entropy') -- own photo, square crop: no other books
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

COMMIT;
