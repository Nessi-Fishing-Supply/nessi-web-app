-- ============================================================
-- Owner dashboard seed: a full account for the project owner. LOCAL ONLY, APPLIED BY HAND.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -q -v ON_ERROR_STOP=1 \
--     < supabase/dev-seeds/owner-dashboard.sql
--
-- Remove it again (exactly the rows below, nothing else):
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -q -v ON_ERROR_STOP=1 \
--     < supabase/dev-seeds/owner-dashboard.cleanup.sql
--
-- Deliberately NOT in supabase/seeds/ and NOT in scripts/demo-reset.sh: the demo walkthrough and
-- the perf specs depend on the state `pnpm demo:reset` builds (what is on Home, how many listings
-- a search returns). This file adds about 50 listings to Browse and Home, so it is applied on top
-- by hand, after a reset, whenever the owner's account should be full. It needs
-- supabase/seed.sql and supabase/seeds/audit-density.sql (the other members and their listings);
-- every other seed is optional.
--
-- It fills the account of auth user 55555555-5555-5555-5555-555555555555 (seed.sql) so every tile,
-- list, tab and chart in the signed-in dashboard has something behind it:
--
--   Listings   56 by the owner, all ten categories: 17 active (one sells in quantity), 1 on hold
--              at checkout, 3 drafts, 4 deactivated, 31 sold. Photos, attributes, views, watchers,
--              four price drops.
--   Sales      34 over six months: 6 to ship, 1 to hand over, 2 shipped, 2 delivered inside the
--              check window, 1 whose window has ended, 1 under review, 1 refunded, 20 released.
--   Purchases  12: awaiting shipment, shipped, delivered (to accept), awaiting pickup, picked up,
--              under review, refunded, 5 released (3 reviewed, 2 not yet).
--   Offers     received and sent: pending, countered, accepted, declined, expired, one used at
--              checkout and one ended because the listing sold.
--   Inbox      22 conversations (questions, offers, people, order threads, one archived),
--              10 unread messages.
--   Also       16 reviews received and 3 written, notifications of every type the app writes
--              except a shop ownership transfer, 11 saved listings, 6 follows and 9 followers,
--              4 addresses, 3 cart lines, 10 recently viewed, 1 blocked member, 1 report,
--              1 shop invitation.
--
-- TEST DATA MARKERS. Every row this file creates has an id starting `a1e8`; the next four digits
-- say what it is (0001 the owner's listings, 0002 listings the owner bought, 0003 sales,
-- 0004 purchases, 0005 reviews, 0006 threads, 0007 participants, 0008 offers, 0009 messages,
-- 0010 notifications, 0011 saves, 0012 follows, 0013 addresses, 0014 cart lines,
-- 0015 recently viewed, 0016 price drops, 0017 blocks, 0018 problem reports, 0019 photos,
-- 0020 the four extra members, 0021 reports, 0022 checkout holds, 0023 shop invitations).
-- Payment ids are `test_pi_owner_…`, with ledger rows `test_pi_owner_…` / `test_tr_owner_…` /
-- `test_re_owner_…` in public.test_payments. Four extra members exist only for this file:
-- nora, ben, walt and rex @nessi.test, password123 like every seeded member.
--
-- Counters are kept by the app's own triggers (watchers, followers, review averages, sales
-- counted, unread messages, message previews), so they describe the rows. View counts have no
-- rows behind them anywhere in the app and are written directly.
--
-- Safe to apply twice: fixed ids with ON CONFLICT DO NOTHING (orders are skipped before the
-- insert, because the sale counter runs ahead of the conflict check); unread counts are set only for
-- conversations this run created, so a second apply does not mark anything unread again. Dates
-- are relative to now() at first apply. Offers and the checkout hold run out as they would for
-- real (a day for an open offer, four hours for an accepted one; the hold is given six hours
-- rather than the app's ten minutes so it can be seen). For fresh dates, clean up and apply again.
-- One transaction, so a failure leaves nothing behind.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test')
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'hank@nessi.test') THEN
    RAISE EXCEPTION 'owner-dashboard.sql is local only: apply supabase/seed.sql and supabase/seeds/audit-density.sql first';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.members WHERE id = '55555555-5555-5555-5555-555555555555') THEN
    RAISE EXCEPTION 'owner-dashboard.sql needs the owner account from supabase/seed.sql';
  END IF;
END
$$;

-- ------------------------------------------------------------
-- 0. Helpers (session-local: pg_temp functions and temp tables vanish with the connection)
-- ------------------------------------------------------------

-- A marked id: a1e8 + the kind + a running number.
CREATE OR REPLACE FUNCTION pg_temp.sid(kind int, n bigint) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('a1e8' || lpad(kind::text, 4, '0') || '-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- A moment `d` days before now.
CREATE OR REPLACE FUNCTION pg_temp.ago(d numeric) RETURNS timestamptz LANGUAGE sql STABLE AS
$$ SELECT now() - d * interval '1 day' $$;

-- Nessi's fee, as `calculateFee` (src/features/shared/utils/format.ts): 6% of the price, $0.99 under $15.
CREATE OR REPLACE FUNCTION pg_temp.fee(price int) RETURNS int LANGUAGE sql IMMUTABLE AS
$$ SELECT CASE WHEN price <= 0 THEN 0 WHEN price < 1500 THEN 99 ELSE round(price * 0.06)::int END $$;

-- "$1,234.50", as `formatPriceExact`.
CREATE OR REPLACE FUNCTION pg_temp.usd(cents int) RETURNS text LANGUAGE sql IMMUTABLE AS
$$ SELECT '$' || trim(to_char(cents / 100.0, 'FM999,999,990.00')) $$;

-- A seed photograph's URL, in the one shape every seed file uses (the only shape known to load).
CREATE OR REPLACE FUNCTION pg_temp.img(pid text) RETURNS text LANGUAGE sql IMMUTABLE AS
$$ SELECT 'https://images.unsplash.com/photo-' || pid || '?w=1200&q=75&fm=jpg&fit=crop' $$;

-- Typical packed shipping weight by category, in ounces (the same table as seed.sql).
CREATE OR REPLACE FUNCTION pg_temp.packed_oz(category text) RETURNS numeric LANGUAGE sql IMMUTABLE AS
$$ SELECT CASE category
     WHEN 'rods' THEN 40 WHEN 'reels' THEN 18 WHEN 'lures' THEN 4 WHEN 'flies' THEN 3
     WHEN 'line' THEN 6 WHEN 'tackle' THEN 24 WHEN 'apparel' THEN 20 WHEN 'electronics' THEN 36
     WHEN 'watercraft' THEN 960 ELSE 16 END $$;

-- People: the owner, the seeded members, and four members this file adds. Addresses are
-- fictional; they are what each buyer's orders ship to.
CREATE TEMP TABLE _who (
  k text PRIMARY KEY, id uuid NOT NULL, full_name text NOT NULL,
  line1 text, line2 text, city text, state text, zip text
) ON COMMIT DROP;

INSERT INTO _who VALUES
  ('me',     '55555555-5555-5555-5555-555555555555', 'Alex Holloway',     '1904 Heron Creek Dr',  NULL,    'Austin',      'TX', '78704'),
  ('dana',   '11111111-1111-1111-1111-111111111111', 'Dana Rivers',       '14 Lakeview Dr',       NULL,    'Duluth',      'MN', '55802'),
  ('kyle',   '22222222-2222-2222-2222-222222222222', 'Kyle Holloway',     '402 River Rd',         'Apt 3', 'Missoula',    'MT', '59801'),
  ('mara',   '33333333-3333-3333-3333-333333333333', 'Mara Vance',        '118 Callender St',     NULL,    'Livingston',  'MT', '59047'),
  ('hank',   '55550001-0000-4000-8000-000000000001', 'Hank Brewer',       '77 Spring Hollow Rd',  NULL,    'Eureka Springs', 'AR', '72632'),
  ('lucia',  '55550002-0000-4000-8000-000000000002', 'Lucia Ortega',      '31 Dock St',           NULL,    'Cedar Key',   'FL', '32625'),
  ('tom',    '55550003-0000-4000-8000-000000000003', 'Tom Wysocki',       '908 Gull Lake Rd',     NULL,    'Brainerd',    'MN', '56401'),
  ('priya',  '55550004-0000-4000-8000-000000000004', 'Priya Nair',        '455 Main St',          NULL,    'Lyons',       'CO', '80540'),
  ('earl',   '55550005-0000-4000-8000-000000000005', 'Earl Jessup',       '1612 Bayou Rd',        NULL,    'Houma',       'LA', '70360'),
  ('maggie', '55550006-0000-4000-8000-000000000006', 'Maggie Thibodeaux', '240 County Road 550',  NULL,    'Marquette',   'MI', '49855'),
  ('dev',    '55550007-0000-4000-8000-000000000007', 'Dev Okafor',        '619 Pecan Hollow Ln',  NULL,    'Austin',      'TX', '78745'),
  ('sam',    '55550008-0000-4000-8000-000000000008', 'Sam Whitehorse',    '73 Skagit View Ln',    NULL,    'Mount Vernon', 'WA', '98273'),
  ('nora',   pg_temp.sid(20, 1),                     'Nora Castillo',     '1408 Mesquite Trl',    NULL,    'San Antonio', 'TX', '78209'),
  ('ben',    pg_temp.sid(20, 2),                     'Ben Tran',          '5 Harbor View Ct',     'Unit B', 'Tulsa',      'OK', '74104'),
  ('walt',   pg_temp.sid(20, 3),                     'Walt Greer',        '3301 Cedar Bend Dr',   NULL,    'Austin',      'TX', '78758'),
  ('rex',    pg_temp.sid(20, 4),                     'Rex Dalton',        NULL,                   NULL,    NULL,          NULL, NULL);

-- Shops (from the seeds).
CREATE TEMP TABLE _shop (k text PRIMARY KEY, id uuid NOT NULL) ON COMMIT DROP;
INSERT INTO _shop VALUES
  ('osprey',     '44444444-4444-4444-4444-444444444444'),
  ('ozark',      '66660001-0000-4000-8000-000000000001'),
  ('gulfside',   '66660002-0000-4000-8000-000000000002'),
  ('northshore', '66660003-0000-4000-8000-000000000003');

-- The seed photographs, named for what each one shows in a square crop. Every one is already
-- used by seed.sql or supabase/seeds/*.sql; none is new.
CREATE TEMP TABLE _photo (k text PRIMARY KEY, pid text NOT NULL) ON COMMIT DROP;
INSERT INTO _photo VALUES
  ('fly_reel_hand',        '1452109436269-d410ed332571'), -- black fly reel on a rod, in hand
  ('net_teal',             '1502312288937-ab7650a1ed41'), -- knotted teal netting, close
  ('bait_net',             '1503145854865-b4fb2ab87e1b'), -- a net of baitfish in shallow water
  ('spin_red_lake',        '1505850557988-b858c0aec076'), -- spinning reel with a red spool, lake behind
  ('angler_pack',          '1505852959938-8193566b2f8e'), -- angler from behind in a jacket and pack
  ('fly_boxes',            '1506098920664-bd27e1edfe6a'), -- two open fly boxes, full
  ('canoe_bow',            '1516894039413-0ee3187dbd9d'), -- the bow of a boat on flat water
  ('wader_net',            '1527906006592-285d9a58ef10'), -- angler in waders with a net, sunglasses
  ('spin_sea',             '1529230117010-b6c436154f25'), -- spinning rod and reel over open water
  ('spin_hands_gold',      '1532985686121-69cd16c17471'), -- hands on a spinning reel
  ('spin_hands_silver',    '1535036997436-f088d7774803'), -- a silver spinning reel, in hand
  ('trolling_reel',        '1537872384762-e785271d14f8'), -- gold trolling reel on a boat
  ('rod_sunset',           '1541742425281-c1d3fc8aff96'), -- a rod bent in its holder at sunset
  ('fly_reel_classic',     '1566014727723-20aa739a7b11'), -- click-pawl fly reel on a rod
  ('spoon_hang',           '1570353825353-5daea21cdc4d'), -- a spoon hanging over water
  ('baitcaster_lake',      '1583249598754-b7a2f59651fb'), -- baitcasting reel in hand, lake behind
  ('softbait_box',         '1586920917141-71ffe0798441'), -- a tackle box of soft-bait packs
  ('spin_dock',            '1588623421822-cfe216893703'), -- spinning reel and cork handle on a dock
  ('dry_fly_rod',          '1590003789453-9bec53d5d499'), -- one dry fly hooked on a rod
  ('lures_wood',           '1592928230658-87ab4b4141a6'), -- mixed lures laid out on wood
  ('spoons_wood',          '1592929043000-fbea34bc8ad5'), -- spoons and spinners laid out on wood
  ('braid_reel',           '1593442998882-7cb49031174b'), -- a reel spooled with blue braid
  ('kayak_angler_net',     '1595951294141-329602bb14fd'), -- kayak angler from behind, net up
  ('fly_rod_sunset',       '1597957722301-dc702c4e91ec'), -- fly rod and reel in hand, low sun
  ('fly_box_color',        '1600544141525-047f56e42f79'), -- a fly box of bright dries
  ('spinnerbait_rod',      '1601776945824-880c978dd931'), -- a spinnerbait hanging from a rod
  ('plug_hand',            '1604417429445-2ef33ea36574'), -- a silver plug held up
  ('fly_kit_rock',         '1605064931297-f1ea6b59b654'), -- fly reel, fly box and net on a rock
  ('kayak_blue',           '1606370889351-6ee4e339312d'), -- a blue kayak rigged on the bank
  ('tackle_box_blue',      '1611110176776-ea2a9ba5d376'), -- an old steel tackle box, open and full
  ('wader_cast_lake',      '1611954268683-6a7fab18afdf'), -- angler in a jacket and waders, casting
  ('streamer_box_hand',    '1611954838324-90796cec6278'), -- a box of big streamers, in hand
  ('trout_net_release',    '1612456534843-0f299dd61684'), -- a trout released beside a net
  ('fly_cast_green',       '1613742518061-7b65f85ec418'), -- fly rod mid-cast
  ('spinnerbait_rail',     '1618323915383-3512a81165e9'), -- rods and a chartreuse spinnerbait on a rail
  ('rod_row',              '1619054976487-7198b8924922'), -- a row of rods and reels in holders
  ('spin_rocks',           '1624218656926-da680b8127c9'), -- spinning rod and reel on rocks
  ('net_trout',            '1626640674019-ec2ed4e9506a'), -- a trout in a rubber landing net
  ('vest_cap',             '1634540391897-f7929a7674ba'), -- angler in a vest and cap
  ('fly_rod_river',        '1636404052981-a107622e09e0'), -- fly rod and reel on a rock by a river
  ('tackle_box_gray',      '1645072773972-d6f591c8d21d'), -- a gray steel tackle box, closed
  ('wader_cast_river',     '1646316147205-621c91bfae62'), -- angler in waders casting in a river
  ('fly_reel_green_line',  '1649260664200-d92b3ad50a49'), -- fly reel with bright green line
  ('spin_red_studio',      '1650081484358-b338642813c0'), -- spinning reel, red spool, plain background
  ('streamer_box_blue',    '1651185474370-951cb4b28184'), -- a blue box of streamers
  ('spin_combo_dock',      '1656331590861-af0568640836'), -- spinning combo with a lure, on a post
  ('fly_reel_orange_line', '1657071825728-390f4dad9b31'), -- fly reel with orange line by a stream
  ('wader_pond',           '1661348581998-8def028c2509'), -- angler in waders standing in a pond
  ('bassboat_deck',        '1676396096916-4d1849f66e45'), -- rods and reels on a bass boat deck
  ('baitcaster_studio',    '1684495598276-453d74f4d96f'), -- low-profile baitcaster, plain background
  ('spin_gold_studio',     '1687143011322-67bcdb248d65'), -- spinning reel, gold spool, plain background
  ('dry_flies_macro',      '1687873560542-c89c0605ef44'), -- dry flies, close
  ('net_wood_wading',      '1689709112699-779cbf0eb1f5'), -- a wooden landing net, held while wading
  ('line_wall',            '1692617986895-383082fe0f84'), -- a wall of line and lure packs
  ('chartplotter',         '1695035279245-db61bd599d0b'), -- a chartplotter at a boat's console
  ('sun_hoodie',           '1695187101014-d34735a4a951'), -- angler in a sun hoodie and sunglasses
  ('crankbaits',           '1695189545827-43ca5dc1629f'), -- crankbaits, close
  ('tackle_trays_hands',   '1695918432235-ff769e8233c2'), -- hands sorting a tackle tray and bag
  ('jerkbait_moss',        '1707059833911-8a3ab7b396ec'), -- a jerkbait on a mossy rock
  ('conv_reel_silver',     '1716984313065-977c85f8cdb2'), -- a silver conventional reel, close
  ('rod_hands_bw',         '1729362337858-49794cc5aa22'), -- hands on a rod and reel, black and white
  ('nymphs_white',         '1750944530598-584ae01e4a18'), -- nymphs and buggers on white
  ('dries_white',          '1750944730385-c99159c4baee'), -- dry flies on white
  ('rod_rack_bw',          '1761171865044-f6f959fd07ea'), -- a rack of rods and reels
  ('baitcaster_sunset',    '1761197379839-b5759e0146a0'), -- rod and baitcaster against a low sun
  ('rods_rail',            '1761303506065-872086753a0c'), -- rods in holders along a boat rail
  ('canoe_paddle',         '1762654514822-74b2d444814a'), -- paddling a small boat, from behind
  ('kayak_lake',           '1762655889164-a8c60705d314'), -- a kayak angler on a lake
  ('spin_trout_dock',      '1763047254772-d84e8c3fa346'), -- spinning rod beside a trout on a dock
  ('kayak_red_beach',      '1763653731663-f18a228ca9c6'), -- a red kayak rigged on a beach
  ('kayak_bow',            '1764182160030-f274751838a3'), -- the bow of a kayak on the water
  ('spin_hand_green',      '1764549045790-f40e61a8edc4'), -- spinning reel and rod in hand
  ('rod_tip_water',        '1771056511594-05e25e299812'), -- a rod tip over open water
  ('jon_boats',            '1783459221893-716af41484ff'), -- jon boats pulled up on a bank
  ('tray_bobbers',         '1783464553837-c6829805772d'), -- a tackle tray with bobbers
  ('tray_bobbers_close',   '1783464553842-96bec1c4d8e7'); -- the same tray, closer

-- ------------------------------------------------------------
-- 1. Four more members, the way every seed adds one: an auth user, and the trigger builds the
--    members row and the slug. The four empty-string columns are required (see seed.sql).
-- ------------------------------------------------------------

INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  created_at, updated_at
)
SELECT '00000000-0000-0000-0000-000000000000', w.id, 'authenticated', 'authenticated',
       w.k || '@nessi.test', extensions.crypt('password123', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}',
       jsonb_build_object('firstName', split_part(w.full_name, ' ', 1), 'lastName', split_part(w.full_name, ' ', 2)),
       '', '', '', '', pg_temp.ago(v.joined_days), now()
FROM _who w
JOIN (VALUES ('nora', 310), ('ben', 205), ('walt', 440), ('rex', 60)) AS v(k, joined_days) ON v.k = w.k
ON CONFLICT (id) DO NOTHING;

UPDATE public.members m SET
  status = 'active',
  is_seller = v.is_seller,
  onboarding_completed_at = COALESCE(m.onboarding_completed_at, m.created_at + interval '1 day'),
  home_state = v.home_state,
  years_fishing = v.years_fishing,
  primary_species = v.species,
  bio = v.bio
FROM (VALUES
  ('nora', false, 'TX', 9,  ARRAY['redfish', 'largemouth-bass'], 'Hill Country creeks on weekdays, the coast when I can get there.'),
  ('ben',  false, 'OK', 4,  ARRAY['crappie'],                    NULL),
  ('walt', true,  'TX', 35, ARRAY['largemouth-bass', 'catfish'], 'Retired guide on Lake Travis. Thinning out forty years of gear.'),
  ('rex',  false, 'NV', 2,  ARRAY[]::text[],                     NULL)
) AS v(k, is_seller, home_state, years_fishing, species, bio)
JOIN _who w ON w.k = v.k
WHERE m.id = w.id AND m.status = 'onboarding';

-- ------------------------------------------------------------
-- 2. The owner's listings
--    kind: active | reserved | draft | archived | sold.  ship: who pays shipping (NULL = it does
--    not ship).  watchers: how many members save it (section 10 writes those rows).  d_pub: days
--    since it was listed.  d_upd: days since the seller last touched it.  d_end: days since it
--    sold off Nessi or was deactivated (a Nessi sale takes its date from the order, section 4).
-- ------------------------------------------------------------

CREATE TEMP TABLE _l (
  n int PRIMARY KEY, kind text NOT NULL, title text NOT NULL, descr text, category text NOT NULL,
  condition text NOT NULL, price int NOT NULL, brand text, model text, ship text, ship_cents int,
  pickup boolean NOT NULL, qty int NOT NULL, views int NOT NULL, watchers int NOT NULL,
  d_pub numeric NOT NULL, d_upd numeric, d_end numeric, attrs jsonb NOT NULL, photos text[] NOT NULL
) ON COMMIT DROP;

INSERT INTO _l VALUES
  -- Active
  (1, 'active', 'Shimano Stradic FL 2500 Spinning Reel',
   'Two seasons of light freshwater use. Drag is smooth, no wobble in the handle, and the spool lip is clean. Comes with the box and the spare shims.',
   'reels', 'like_new', 16500, 'Shimano', 'Stradic FL 2500', 'buyer', 1200, false, 1, 342, 9, 12, 3, NULL,
   '{"reel_type":"Spinning","size":"2500","hand":"Switchable","gear_ratio":"6.0:1","max_drag_lb":20}',
   ARRAY['spin_red_studio', 'spin_gold_studio', 'spin_hands_silver']),
  (2, 'active', 'St. Croix Triumph 7ft Medium Fast Spinning Rod',
   'Two-piece, fished a dozen times. Guides are straight and the cork has only light soiling near the reel seat.',
   'rods', 'good', 8500, 'St. Croix', 'Triumph TRS70MF2', 'buyer', 1800, false, 1, 121, 3, 19, NULL, NULL,
   '{"rod_type":"Spinning","length_ft":7,"power":"Medium","action":"Fast","pieces":2}',
   ARRAY['spin_sea', 'spin_rocks', 'spin_hand_green']),
  (3, 'active', 'Sage Foundation 9ft 5wt Fly Rod With Tube',
   'Four-piece with the original tube and sock. One small rub mark on the butt section from the rod rack, nothing in the blank.',
   'rods', 'like_new', 32500, 'Sage', 'Foundation 590-4', 'seller', 0, false, 1, 468, 11, 9, NULL, NULL,
   '{"rod_type":"Fly","length_ft":9,"power":"Medium","action":"Fast","pieces":4}',
   ARRAY['fly_rod_river', 'fly_rod_sunset', 'fly_cast_green', 'fly_kit_rock']),
  (4, 'active', 'Daiwa Tatula SV TW 103 Baitcaster',
   'Right-hand retrieve, 7.1:1. Serviced this fall with fresh bearings oil. Some boat rash on the palm side plate.',
   'reels', 'good', 13000, 'Daiwa', 'Tatula SV TW 103', 'buyer', 1000, false, 1, 205, 6, 7, NULL, NULL,
   '{"reel_type":"Baitcasting","size":"103","hand":"Right hand","gear_ratio":"7.1:1","max_drag_lb":11}',
   ARRAY['baitcaster_studio', 'baitcaster_lake', 'baitcaster_sunset']),
  (5, 'active', 'Megabass Vision 110 Jerkbait Lot (4)',
   'Four colors, two never tied on. Hooks are sharp and the lips are uncracked. Great cold-water set.',
   'lures', 'like_new', 4800, 'Megabass', 'Vision Oneten', 'buyer', 600, false, 1, 96, 4, 15, NULL, NULL,
   '{"lure_type":"Jerkbait","length_in":4.33,"weight_oz":0.5,"count":4}',
   ARRAY['jerkbait_moss', 'plug_hand', 'crankbaits']),
  (6, 'active', 'Spinner and Spoon Assortment (14)',
   'Fourteen spinners and spoons from a trout box I no longer carry. A few have honest wear on the blades.',
   'lures', 'good', 3200, NULL, NULL, 'buyer', 600, false, 1, 58, 2, 24, 6, NULL,
   '{"lure_type":"Spoon","count":14}',
   ARRAY['spoons_wood', 'lures_wood', 'spoon_hang']),
  (7, 'active', 'Hand-Tied Woolly Bugger Dozen, Size 8',
   'Twelve buggers in olive and black, tied on heavy wire hooks with a bead head. I tie these in batches, so more than one dozen is available.',
   'flies', 'new_without_tags', 2400, NULL, NULL, 'seller', 0, false, 4, 187, 5, 96, 16, NULL,
   '{"fly_type":"Streamer","pattern":"Woolly Bugger","hook_size":"#8","count":12}',
   ARRAY['nymphs_white', 'dries_white', 'dry_flies_macro']),
  (8, 'active', 'Loaded Streamer Box, 40 Articulated Patterns',
   'Forty articulated streamers in a waterproof box. About half are unfished. Olive, white, black and a few yellow.',
   'flies', 'good', 9500, NULL, NULL, 'buyer', 700, false, 1, 143, 4, 21, NULL, NULL,
   '{"fly_type":"Streamer","count":40}',
   ARRAY['streamer_box_blue', 'streamer_box_hand', 'fly_boxes']),
  (9, 'active', 'Plano 3700 Tackle Trays, Set of Four',
   'Four 3700 trays with all dividers. Latches snap tight. Comes with the bobbers and terminal bits shown.',
   'tackle', 'good', 2800, 'Plano', '3700', 'buyer', 1200, false, 1, 44, 1, 30, NULL, NULL,
   '{"tackle_type":"Tackle box or bag","size":"3700","count":4}',
   ARRAY['tray_bobbers', 'tray_bobbers_close', 'tackle_trays_hands']),
  (10, 'active', 'Fishpond Nomad Emerger Landing Net',
   'Carbon and fiberglass frame with the clear rubber bag. Used one season, no chips in the hoop.',
   'tackle', 'like_new', 11500, 'Fishpond', 'Nomad Emerger', 'buyer', 1400, false, 1, 231, 7, 17, NULL, NULL,
   '{"tackle_type":"Landing net","size":"Emerger"}',
   ARRAY['net_trout', 'net_wood_wading', 'trout_net_release']),
  (11, 'active', 'PowerPro Braid 30 lb, 300 yd, Moss Green',
   'Sealed spools bought for a trip that did not happen. Three available, priced per spool.',
   'line', 'new_with_tags', 1800, 'PowerPro', 'Spectra', 'buyer', 500, false, 3, 37, 0, 26, NULL, NULL,
   '{"line_type":"Braid","test_lb":30,"length_yd":300,"color":"Moss green"}',
   ARRAY['line_wall', 'braid_reel']),
  (12, 'active', 'Rio Gold WF5F Fly Line, Used One Season',
   'One season on a trout reel. Cleaned and dressed, no cracks, welded loops intact on both ends.',
   'line', 'good', 4200, 'Rio', 'Gold WF5F', 'seller', 0, false, 1, 72, 2, 33, NULL, NULL,
   '{"line_type":"Fly line","length_yd":30,"color":"Moss and gold"}',
   ARRAY['fly_reel_green_line', 'fly_reel_orange_line']),
  (13, 'active', 'Simms G3 Guide Stockingfoot Waders, Size LK',
   'Large king. Three seasons, pressure tested last month with no leaks. Gravel guards and belt included.',
   'apparel', 'good', 28000, 'Simms', 'G3 Guide', 'buyer', 1800, false, 1, 389, 8, 14, NULL, NULL,
   '{"apparel_type":"Waders","size":"LK","fit":"Men''s"}',
   ARRAY['wader_net', 'wader_cast_river', 'wader_pond']),
  (14, 'active', 'Simms Freestone Wading Jacket, Size L',
   'Seam tape is intact and the cuffs still seal. A little fading on the shoulders from the sun.',
   'apparel', 'good', 12000, 'Simms', 'Freestone', 'buyer', 1200, false, 1, 88, 3, 28, NULL, NULL,
   '{"apparel_type":"Jacket","size":"L","fit":"Men''s","color":"Carbon"}',
   ARRAY['wader_cast_lake', 'angler_pack']),
  (15, 'active', 'Lowrance Elite FS 9 With Active Imaging Transducer',
   'Came off the boat working when I upgraded. Includes the 3-in-1 transducer, power cable, gimbal bracket and sun cover.',
   'electronics', 'good', 64000, 'Lowrance', 'Elite FS 9', 'buyer', 2800, false, 1, 510, 10, 11, 4, NULL,
   '{"device_type":"Chartplotter combo","screen_in":9,"transducer_included":"Yes","model_year":2023}',
   ARRAY['chartplotter', 'bassboat_deck']),
  (16, 'active', 'Old Town Topwater 120 Fishing Kayak',
   'Twelve-foot sit-on-top with the framed seat, rod holders and a paddle. Hull has the usual scuffs and no deep gouges. Pickup only in Austin.',
   'watercraft', 'good', 78000, 'Old Town', 'Topwater 120', NULL, NULL, true, 1, 297, 9, 8, NULL, NULL,
   '{"watercraft_type":"Kayak","length_ft":12,"propulsion":"Paddle","capacity_lb":500,"trailer_included":"No"}',
   ARRAY['kayak_blue', 'kayak_bow', 'kayak_lake', 'kayak_angler_net']),
  (17, 'active', 'Truck Bed Rod Rack, Holds Six',
   'Powder-coated steel rack that clamps to the bed rails, no drilling. Holds six rigged rods. Can ship or meet in Austin.',
   'other', 'good', 7500, NULL, NULL, 'buyer', 2200, true, 1, 64, 2, 36, NULL, NULL,
   '{}',
   ARRAY['rod_rack_bw', 'rod_row']),
  -- On hold: a buyer is at checkout (section 10 writes the hold)
  (18, 'reserved', 'Penn Battle III 4000 Spinning Reel',
   'Inshore reel rinsed after every trip. Bail spring is strong and the drag washers were greased this year.',
   'reels', 'good', 9000, 'Penn', 'Battle III 4000', 'buyer', 1100, false, 1, 156, 5, 10, NULL, NULL,
   '{"reel_type":"Spinning","size":"4000","hand":"Switchable","gear_ratio":"6.2:1","max_drag_lb":15}',
   ARRAY['spin_red_lake', 'spin_hands_gold', 'spin_combo_dock']),
  -- Drafts: one nearly done, one half done, one as the app creates a blank draft
  (21, 'draft', 'Abu Garcia Revo SX Baitcaster',
   'Left-hand retrieve. Needs a photo of the spool before I list it.',
   'reels', 'good', 9500, 'Abu Garcia', 'Revo SX', NULL, NULL, false, 1, 0, 0, 2, 2, NULL,
   '{"reel_type":"Baitcasting","hand":"Left hand"}',
   ARRAY['baitcaster_lake']),
  (22, 'draft', 'Redington Classic Trout 8ft6 4wt',
   NULL,
   'rods', 'like_new', 14500, 'Redington', NULL, NULL, NULL, false, 1, 0, 0, 5, 4, NULL,
   '{}',
   ARRAY['fly_rod_sunset', 'fly_reel_hand']),
  (23, 'draft', 'Untitled Draft',
   NULL,
   'other', 'good', 0, NULL, NULL, NULL, NULL, false, 1, 0, 0, 9, 9, NULL,
   '{}',
   ARRAY[]::text[]),
  -- Deactivated
  (26, 'archived', 'Ugly Stik Elite 6ft6 Medium Spinning Rod',
   'Two-piece. Pulled the listing to take it on a trip; will relist when I am back.',
   'rods', 'good', 4500, 'Ugly Stik', 'Elite', 'buyer', 1500, false, 1, 83, 0, 74, 40, 40,
   '{"rod_type":"Spinning","length_ft":6.5,"power":"Medium","action":"Moderate Fast","pieces":2}',
   ARRAY['spin_combo_dock', 'spin_rocks']),
  (27, 'archived', 'Soft Bait and Terminal Tackle Grab Bag',
   'Opened packs of soft plastics, hooks and weights. Good starter bag for a new bass angler.',
   'tackle', 'fair', 2200, NULL, NULL, 'buyer', 700, false, 1, 41, 0, 110, 65, 65,
   '{"tackle_type":"Terminal tackle","count":60}',
   ARRAY['softbait_box', 'tackle_trays_hands']),
  (28, 'archived', 'Lowrance Hook Reveal 5 SplitShot',
   'Working unit with transducer. Deactivated while I find the mounting hardware.',
   'electronics', 'fair', 16000, 'Lowrance', 'Hook Reveal 5', 'buyer', 1800, false, 1, 129, 0, 52, 18, 18,
   '{"device_type":"Fish finder","screen_in":5,"transducer_included":"Yes"}',
   ARRAY['chartplotter', 'canoe_bow']),
  -- Sold on Nessi (the order is in section 4)
  (31, 'sold', 'Shimano Curado 200 K Baitcasting Reel',
   'Right-hand, 7.4:1. Clean inside and out, with the box.',
   'reels', 'like_new', 14500, 'Shimano', 'Curado 200 K', 'buyer', 1100, false, 1, 174, 0, 6, NULL, NULL,
   '{"reel_type":"Baitcasting","size":"200","hand":"Right hand","gear_ratio":"7.4:1","max_drag_lb":12}',
   ARRAY['baitcaster_lake', 'baitcaster_studio']),
  (32, 'sold', 'Orvis Hydros II Fly Reel, 3-5wt',
   'Sealed drag, light marks on the rim. Includes the neoprene pouch.',
   'reels', 'good', 13500, 'Orvis', 'Hydros II', 'seller', 0, false, 1, 122, 0, 9, NULL, NULL,
   '{"reel_type":"Fly","size":"3-5 wt","hand":"Left hand"}',
   ARRAY['fly_reel_classic', 'fly_reel_hand', 'fly_kit_rock']),
  (33, 'sold', 'Rapala Shad Rap Assortment (10)',
   'Ten Shad Raps in sizes 5 and 7. All run true.',
   'lures', 'good', 3600, 'Rapala', 'Shad Rap', 'buyer', 600, false, 1, 67, 0, 11, NULL, NULL,
   '{"lure_type":"Crankbait","count":10}',
   ARRAY['crankbaits', 'lures_wood']),
  (34, 'sold', 'Simms Tributary Wading Boots, Size 11',
   'Rubber soles with plenty of tread left. Laces replaced this year.',
   'apparel', 'good', 6800, 'Simms', 'Tributary', 'buyer', 1400, false, 1, 95, 0, 13, NULL, NULL,
   '{"apparel_type":"Wading boots","size":"11","fit":"Men''s"}',
   ARRAY['wader_pond', 'wader_cast_river']),
  (35, 'sold', 'Scientific Anglers Amplitude Smooth WF6F',
   'Spooled once and fished two days. Basically new.',
   'line', 'like_new', 5800, 'Scientific Anglers', 'Amplitude Smooth', 'seller', 0, false, 1, 51, 0, 15, NULL, NULL,
   '{"line_type":"Fly line","length_yd":30,"color":"Optic green"}',
   ARRAY['fly_reel_orange_line', 'fly_reel_green_line']),
  (36, 'sold', 'Vintage Steel Tackle Box, Loaded',
   'My grandfather''s box, sold with everything in it: spoons, sinkers, a stringer and an old reel oiler.',
   'tackle', 'fair', 5200, NULL, NULL, 'buyer', 1600, false, 1, 138, 0, 18, NULL, NULL,
   '{"tackle_type":"Tackle box or bag"}',
   ARRAY['tackle_box_blue', 'tackle_box_gray']),
  (37, 'sold', 'Float Tube With Fins and Pump',
   'Holds air for days. Fins fit a size 9 to 12 boot. Pickup only in Austin.',
   'watercraft', 'good', 21000, NULL, NULL, NULL, NULL, true, 1, 112, 0, 16, NULL, NULL,
   '{"watercraft_type":"Float tube","propulsion":"Paddle","capacity_lb":250}',
   ARRAY['canoe_paddle', 'kayak_bow']),
  (38, 'sold', 'G. Loomis IMX-PRO 843C Casting Rod',
   'Seven foot, medium heavy, extra fast. No tip wear and the cork is clean.',
   'rods', 'like_new', 29500, 'G. Loomis', 'IMX-PRO 843C', 'buyer', 2000, false, 1, 264, 0, 20, NULL, NULL,
   '{"rod_type":"Casting","length_ft":7,"power":"Medium Heavy","action":"Extra Fast","pieces":1}',
   ARRAY['rod_sunset', 'baitcaster_sunset', 'bassboat_deck']),
  (39, 'sold', 'Abu Garcia Ambassadeur 6500 C3',
   'Classic round reel, serviced with new drag washers.',
   'reels', 'good', 8800, 'Abu Garcia', 'Ambassadeur 6500 C3', 'buyer', 1000, false, 1, 101, 0, 22, NULL, NULL,
   '{"reel_type":"Baitcasting","size":"6500","hand":"Right hand","gear_ratio":"5.3:1"}',
   ARRAY['conv_reel_silver', 'rod_hands_bw']),
  (40, 'sold', 'Garmin Striker Vivid 7sv With Transducer',
   'Seven-inch unit with the GT52 transducer and all cables.',
   'electronics', 'good', 31000, 'Garmin', 'Striker Vivid 7sv', 'buyer', 1800, false, 1, 233, 0, 25, NULL, NULL,
   '{"device_type":"Fish finder","screen_in":7,"transducer_included":"Yes","model_year":2022}',
   ARRAY['chartplotter', 'canoe_bow']),
  (41, 'sold', 'Costa Fantail Sunglasses, 580G Lenses',
   'Green mirror glass lenses with no scratches. Case and cloth included.',
   'apparel', 'like_new', 11000, 'Costa', 'Fantail', 'buyer', 600, false, 1, 147, 0, 19, NULL, NULL,
   '{"apparel_type":"Sunglasses","size":"One size","fit":"Unisex","color":"Green mirror"}',
   ARRAY['sun_hoodie', 'wader_net']),
  (42, 'sold', 'Lamson Guru S 7+ Fly Reel',
   'Sealed conical drag. A couple of rim marks from being set down on rocks.',
   'reels', 'good', 24000, 'Lamson', 'Guru S 7+', 'seller', 0, false, 1, 158, 0, 27, NULL, NULL,
   '{"reel_type":"Fly","size":"7/8 wt","hand":"Left hand"}',
   ARRAY['fly_reel_green_line', 'fly_reel_hand', 'fly_reel_classic']),
  (43, 'sold', 'Zebco Omega Pro Spincast Reel',
   'Works, drag serviced. Cosmetic wear on the cone.',
   'reels', 'fair', 2800, 'Zebco', 'Omega Pro', 'buyer', 800, false, 1, 49, 0, 21, NULL, NULL,
   '{"reel_type":"Spincast","hand":"Switchable"}',
   ARRAY['spin_dock', 'spin_combo_dock']),
  (44, 'sold', 'Spinnerbait Lot, Chartreuse and White (8)',
   'Eight spinnerbaits, half ounce and three eighths. Skirts are full.',
   'lures', 'good', 2600, NULL, NULL, 'buyer', 500, false, 1, 58, 0, 33, NULL, NULL,
   '{"lure_type":"Spinnerbait","weight_oz":0.5,"color":"Chartreuse and white","count":8}',
   ARRAY['spinnerbait_rail', 'spinnerbait_rod']),
  (45, 'sold', 'Fenwick HMG 7ft Medium Spinning Rod',
   'Two-piece, one owner. Cork is clean and every guide insert is whole.',
   'rods', 'good', 7800, 'Fenwick', 'HMG', 'buyer', 1600, false, 1, 119, 0, 44, NULL, NULL,
   '{"rod_type":"Spinning","length_ft":7,"power":"Medium","action":"Fast","pieces":2}',
   ARRAY['spin_sea', 'spin_trout_dock']),
  (46, 'sold', 'Humminbird Helix 5 CHIRP GPS G3',
   'Five-inch unit with the transducer and a RAM mount.',
   'electronics', 'good', 18500, 'Humminbird', 'Helix 5 CHIRP GPS G3', 'buyer', 1500, false, 1, 176, 0, 47, NULL, NULL,
   '{"device_type":"Fish finder","screen_in":5,"transducer_included":"Yes","model_year":2021}',
   ARRAY['chartplotter', 'bassboat_deck']),
  (47, 'sold', 'Tacky Original Fly Box With 60 Dries',
   'Sixty dries from size 12 to 18 in a slim silicone box.',
   'flies', 'good', 6400, 'Tacky', 'Original', 'buyer', 600, false, 1, 91, 0, 50, NULL, NULL,
   '{"fly_type":"Dry","count":60}',
   ARRAY['fly_box_color', 'fly_boxes', 'dry_fly_rod']),
  (49, 'sold', 'Shimano SLX 150 Baitcasting Reel',
   'Right-hand, 7.2:1. Fished one summer.',
   'reels', 'good', 7200, 'Shimano', 'SLX 150', 'buyer', 900, false, 1, 84, 0, 58, NULL, NULL,
   '{"reel_type":"Baitcasting","size":"150","hand":"Right hand","gear_ratio":"7.2:1"}',
   ARRAY['baitcaster_studio', 'baitcaster_lake']),
  (50, 'sold', 'Bass Jig Assortment, Football Heads (20)',
   'Twenty football jigs, half ounce, in green pumpkin and black and blue.',
   'lures', 'good', 3000, NULL, NULL, 'buyer', 500, false, 1, 46, 0, 61, NULL, NULL,
   '{"lure_type":"Jig","weight_oz":0.5,"count":20}',
   ARRAY['lures_wood', 'spoons_wood']),
  (51, 'sold', 'Sun Hoodie, UPF 50, Size L',
   'Worn a handful of times. No stains or snags.',
   'apparel', 'like_new', 3400, NULL, NULL, 'buyer', 600, false, 1, 53, 0, 66, NULL, NULL,
   '{"apparel_type":"Shirt","size":"L","fit":"Unisex","color":"Fog gray"}',
   ARRAY['sun_hoodie', 'vest_cap']),
  (52, 'sold', 'Redington Behemoth 7/8 Fly Reel',
   'Strong drag for the money. Went to a lighter frame.',
   'reels', 'good', 8500, 'Redington', 'Behemoth 7/8', 'seller', 0, false, 1, 97, 0, 75, NULL, NULL,
   '{"reel_type":"Fly","size":"7/8 wt","hand":"Switchable"}',
   ARRAY['fly_reel_green_line', 'fly_kit_rock']),
  (53, 'sold', 'Cast Net, 6ft, 3/8 Mesh',
   'Throws flat and has no tears. Rinsed after every use.',
   'tackle', 'good', 4000, NULL, NULL, 'buyer', 1000, false, 1, 39, 0, 92, NULL, NULL,
   '{"tackle_type":"Landing net","size":"6 ft cast net"}',
   ARRAY['net_teal', 'bait_net']),
  (54, 'sold', 'Wooden Landing Net, Hand Laced',
   'Walnut and ash hoop with a rubber bag I laced in myself.',
   'tackle', 'like_new', 7000, NULL, NULL, 'buyer', 1200, false, 1, 108, 0, 99, NULL, NULL,
   '{"tackle_type":"Landing net"}',
   ARRAY['net_wood_wading', 'trout_net_release', 'net_trout']),
  (55, 'sold', 'Okuma Ceymar C-30 Spinning Reel',
   'Light and smooth. Backup reel that never left the bag much.',
   'reels', 'good', 4200, 'Okuma', 'Ceymar C-30', 'buyer', 800, false, 1, 61, 0, 108, NULL, NULL,
   '{"reel_type":"Spinning","size":"30","hand":"Switchable","gear_ratio":"5.0:1"}',
   ARRAY['spin_dock', 'spin_hands_silver']),
  (56, 'sold', 'Six-Rod Trolling Set With Holders',
   'Six matched trolling rods with rail-mount holders. Reels not included. Pickup only in Austin.',
   'rods', 'good', 38000, NULL, NULL, NULL, NULL, true, 1, 142, 0, 121, NULL, NULL,
   '{"rod_type":"Trolling","length_ft":8,"power":"Medium Heavy","action":"Moderate","pieces":1}',
   ARRAY['rods_rail', 'rod_row', 'trolling_reel']),
  (57, 'sold', 'Dry Fly Assortment in a Foam Case (30)',
   'Thirty dries: Adams, Elk Hair Caddis and a few Stimulators.',
   'flies', 'good', 2800, NULL, NULL, 'buyer', 500, false, 1, 44, 0, 126, NULL, NULL,
   '{"fly_type":"Dry","count":30}',
   ARRAY['dries_white', 'dry_flies_macro', 'dry_fly_rod']),
  (58, 'sold', 'Orvis Clearwater 9ft 5wt Fly Rod Outfit',
   'Rod, reel and line, ready to fish. Tube included.',
   'rods', 'good', 19000, 'Orvis', 'Clearwater', 'buyer', 1800, false, 1, 171, 0, 139, NULL, NULL,
   '{"rod_type":"Fly","length_ft":9,"action":"Moderate Fast","pieces":4}',
   ARRAY['fly_rod_river', 'fly_rod_sunset']),
  (59, 'sold', 'Topwater Plug Collection (6)',
   'Six walking baits and poppers. Two have never been wet.',
   'lures', 'good', 4400, NULL, NULL, 'buyer', 600, false, 1, 73, 0, 152, NULL, NULL,
   '{"lure_type":"Topwater","count":6}',
   ARRAY['plug_hand', 'crankbaits']),
  (60, 'sold', '12ft Jon Boat, Flat Bottom',
   'Aluminum hull, no leaks, with oars. Trailer not included. Pickup only in Austin.',
   'watercraft', 'fair', 65000, NULL, NULL, NULL, NULL, true, 1, 204, 0, 170, NULL, NULL,
   '{"watercraft_type":"Jon boat","length_ft":12,"propulsion":"Oars","capacity_lb":470,"trailer_included":"No"}',
   ARRAY['jon_boats', 'canoe_bow']),
  (61, 'sold', 'Simms Freestone Waders, Size L',
   'Two seasons, no leaks. Gravel guards intact.',
   'apparel', 'good', 12500, 'Simms', 'Freestone', 'buyer', 1800, false, 1, 133, 0, 181, NULL, NULL,
   '{"apparel_type":"Waders","size":"L","fit":"Men''s"}',
   ARRAY['wader_cast_river', 'wader_net']),
  -- Deactivated after its sale was refunded (order 20 in section 4)
  (48, 'archived', 'Lowrance Hook2 4x Fish Finder',
   'Found a crack in the screen while packing it, so the sale was canceled and refunded.',
   'electronics', 'fair', 9500, 'Lowrance', 'Hook2 4x', 'buyer', 1200, false, 1, 77, 0, 49, 40, 40,
   '{"device_type":"Fish finder","screen_in":4,"transducer_included":"Yes"}',
   ARRAY['chartplotter', 'baitcaster_sunset']),
  -- Marked sold by hand (sold off Nessi, so there is no order)
  (62, 'sold', 'Minnow Trap and Bait Bucket Set',
   'Wire trap and an aerated bucket. Sold to a neighbor before it found a buyer here.',
   'other', 'good', 2800, NULL, NULL, 'buyer', 1000, true, 1, 31, 0, 46, 22, 22,
   '{}',
   ARRAY['bait_net', 'net_teal']);

-- ------------------------------------------------------------
-- 3. The owner's sales (the orders are written in section 4)
--    l: the listing sold.  price: what it sold for when that is not the asking price (an accepted
--    offer).  d: days since payment; d_ship / d_deliv / d_rel: days since it shipped, arrived (or
--    was picked up) and was released.  accepted: the buyer confirmed, rather than the 3-day check
--    running out.
-- ------------------------------------------------------------

CREATE TEMP TABLE _s (
  n int PRIMARY KEY, l int NOT NULL, buyer text NOT NULL, price int, stage text NOT NULL,
  method text NOT NULL, d numeric NOT NULL, d_ship numeric, d_deliv numeric, d_rel numeric,
  accepted boolean NOT NULL, carrier text, tracking text
) ON COMMIT DROP;

INSERT INTO _s VALUES
  -- To ship (six) and to hand over (one)
  (1,  31, 'dana',   NULL, 'paid',      'shipping', 0.2,  NULL, NULL, NULL, false, NULL, NULL),
  (2,  32, 'nora',   NULL, 'paid',      'shipping', 0.9,  NULL, NULL, NULL, false, NULL, NULL),
  (3,  33, 'tom',    NULL, 'paid',      'shipping', 1.4,  NULL, NULL, NULL, false, NULL, NULL),
  (4,  34, 'priya',  NULL, 'paid',      'shipping', 2.1,  NULL, NULL, NULL, false, NULL, NULL),
  (5,  35, 'kyle',   NULL, 'paid',      'shipping', 3.0,  NULL, NULL, NULL, false, NULL, NULL),
  (6,  36, 'ben',    NULL, 'paid',      'shipping', 4.2,  NULL, NULL, NULL, false, NULL, NULL),
  (7,  37, 'dev',    NULL, 'paid',      'pickup',   1.8,  NULL, NULL, NULL, false, NULL, NULL),
  -- Shipped
  (8,  38, 'sam',    NULL, 'shipped',   'shipping', 5.0,  3.2,  NULL, NULL, false, 'USPS',  '9400111899561200000008'),
  (9,  39, 'walt',   NULL, 'shipped',   'shipping', 7.0,  5.5,  NULL, NULL, false, 'UPS',   '1Z999AA10300000009'),
  -- Arrived, inside the 3-day check
  (10, 40, 'hank',   NULL, 'delivered', 'shipping', 9.0,  7.5,  1.0,  NULL, false, 'UPS',   '1Z999AA10300000010'),
  (11, 41, 'lucia',  NULL, 'delivered', 'shipping', 10.5, 9.0,  2.2,  NULL, false, 'USPS',  '9400111899561200000011'),
  -- Arrived, check ended (the release cron would pay it)
  (12, 42, 'maggie', NULL, 'delivered', 'shipping', 14.0, 12.5, 4.5,  NULL, false, 'FedEx', '771200000012'),
  -- Under review: the buyer reported a problem
  (13, 43, 'earl',   NULL, 'disputed',  'shipping', 12.0, 10.5, 6.0,  NULL, false, 'USPS',  '9400111899561200000013'),
  -- Released, this month
  (14, 7,  'mara',   NULL, 'released',  'shipping', 16.0, 15.0, 12.0, 11.5, true,  'USPS',  '9400111899561200000014'),
  (15, 44, 'nora',   NULL, 'released',  'shipping', 21.0, 20.0, 16.5, 13.5, false, 'USPS',  '9400111899561200000015'),
  -- Last month
  (16, 45, 'kyle',   7000, 'released',  'shipping', 29.0, 28.0, 24.5, 24.0, true,  'UPS',   '1Z999AA10300000016'),
  (17, 46, 'tom',    NULL, 'released',  'shipping', 31.0, 30.0, 26.0, 25.5, true,  'FedEx', '771200000017'),
  (18, 7,  'priya',  NULL, 'released',  'shipping', 34.0, 33.0, 29.5, 29.0, true,  'USPS',  '9400111899561200000018'),
  (19, 47, 'ben',    NULL, 'released',  'shipping', 38.0, 37.0, 33.0, 30.0, false, 'USPS',  '9400111899561200000019'),
  (20, 48, 'walt',   NULL, 'refunded',  'shipping', 41.0, NULL, NULL, NULL, false, NULL, NULL),
  (21, 49, 'hank',   NULL, 'released',  'shipping', 45.0, 41.0, 37.5, 37.0, true,  'UPS',   '1Z999AA10300000021'),
  (22, 50, 'dev',    NULL, 'released',  'shipping', 50.0, 49.0, 45.0, 42.0, false, 'USPS',  '9400111899561200000022'),
  (23, 51, 'lucia',  NULL, 'released',  'shipping', 55.0, 54.0, 50.5, 50.0, true,  'USPS',  '9400111899561200000023'),
  -- Earlier
  (24, 52, 'sam',    NULL, 'released',  'shipping', 63.0, 62.0, 58.0, 57.5, true,  'UPS',   '1Z999AA10300000024'),
  (25, 7,  'maggie', NULL, 'released',  'shipping', 71.0, 70.0, 66.0, 65.0, true,  'USPS',  '9400111899561200000025'),
  (26, 53, 'earl',   NULL, 'released',  'shipping', 80.0, 79.0, 75.0, 72.0, false, 'USPS',  '9400111899561200000026'),
  (27, 54, 'dana',   NULL, 'released',  'shipping', 86.0, 85.0, 81.5, 81.0, true,  'FedEx', '771200000027'),
  (28, 55, 'kyle',   NULL, 'released',  'shipping', 97.0, 96.0, 92.0, 91.5, true,  'USPS',  '9400111899561200000028'),
  (29, 56, 'nora',   NULL, 'released',  'pickup',   108.0, NULL, 106.0, 105.5, true, NULL, NULL),
  (30, 57, 'tom',    NULL, 'released',  'shipping', 115.0, 114.0, 110.0, 107.0, false, 'USPS', '9400111899561200000030'),
  (31, 58, 'priya',  NULL, 'released',  'shipping', 126.0, 125.0, 121.0, 120.5, true, 'UPS',   '1Z999AA10300000031'),
  (32, 59, 'dev',    NULL, 'released',  'shipping', 141.0, 140.0, 136.0, 135.5, true, 'USPS',  '9400111899561200000032'),
  (33, 60, 'hank',   NULL, 'released',  'pickup',   158.0, NULL, 155.0, 154.5, true, NULL, NULL),
  (34, 61, 'walt',   NULL, 'released',  'shipping', 172.0, 171.0, 167.0, 164.0, false, 'UPS',  '1Z999AA10300000034');

DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(DISTINCT p.k, ', ') INTO missing
  FROM _l l CROSS JOIN LATERAL unnest(l.photos) AS p(k)
  WHERE NOT EXISTS (SELECT 1 FROM _photo ph WHERE ph.k = p.k);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'owner-dashboard.sql: unknown photo key(s): %', missing;
  END IF;
  IF EXISTS (SELECT 1 FROM _s s WHERE NOT EXISTS (SELECT 1 FROM _l l WHERE l.n = s.l)
                                   OR NOT EXISTS (SELECT 1 FROM _who w WHERE w.k = s.buyer)) THEN
    RAISE EXCEPTION 'owner-dashboard.sql: a sale names a listing or buyer that is not in the tables above';
  END IF;
END
$$;

-- Listings inserted by this run, with the "last changed" date each was given. Saves, photos and
-- cover updates below touch the listing row, and every touch stamps updated_at with now(); the
-- end of the file puts these dates back (section 12), for the rows of this run only.
CREATE TEMP TABLE _new_listings (id uuid PRIMARY KEY, updated_at timestamptz NOT NULL) ON COMMIT DROP;

WITH inserted AS (
INSERT INTO public.listings (
  id, title, description, category, condition, price_cents, status,
  seller_id, member_id, shop_id, is_visible, brand, model, quantity,
  shipping_paid_by, shipping_price_cents, weight_oz, local_pickup, location_city, location_state,
  view_count, attributes, published_at, sold_at, created_at, updated_at
)
SELECT
  pg_temp.sid(1, l.n), l.title, l.descr, l.category::listing_category, l.condition::listing_condition,
  l.price, l.kind::listing_status,
  me.id, me.id, NULL, true, l.brand, l.model, l.qty,
  l.ship::shipping_paid_by,
  CASE l.ship WHEN 'buyer' THEN l.ship_cents WHEN 'seller' THEN 0 END,
  CASE WHEN l.ship IS NOT NULL THEN pg_temp.packed_oz(l.category) END,
  l.pickup,
  CASE WHEN l.kind <> 'draft' OR l.pickup THEN 'Austin' END,
  CASE WHEN l.kind <> 'draft' OR l.pickup THEN 'TX' END,
  l.views, l.attrs,
  CASE WHEN l.kind <> 'draft' THEN pg_temp.ago(l.d_pub) END,
  CASE WHEN l.kind = 'sold' THEN pg_temp.ago(COALESCE(sale.d, l.d_end)) END,
  pg_temp.ago(l.d_pub),
  pg_temp.ago(LEAST(l.d_pub, COALESCE(l.d_upd, l.d_pub), COALESCE(l.d_end, l.d_pub), COALESCE(sale.d_last, l.d_pub)))
FROM _l l
CROSS JOIN (SELECT id FROM _who WHERE k = 'me') me
LEFT JOIN (
  -- A listing sold in quantity is still active: its sales set no sold date, only the last change.
  SELECT s.l, min(s.d) AS d_last, min(s.d) FILTER (WHERE s.stage <> 'refunded') AS d
  FROM _s s GROUP BY s.l
) sale ON sale.l = l.n
ON CONFLICT (id) DO NOTHING
RETURNING id, updated_at
)
INSERT INTO _new_listings SELECT id, updated_at FROM inserted;

INSERT INTO public.listing_photos (id, listing_id, image_url, thumbnail_url, position)
SELECT pg_temp.sid(19, l.n * 100 + p.ord), pg_temp.sid(1, l.n), pg_temp.img(ph.pid), NULL, p.ord - 1
FROM _l l
CROSS JOIN LATERAL unnest(l.photos) WITH ORDINALITY AS p(k, ord)
JOIN _photo ph ON ph.k = p.k
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 4. Orders for those sales
--    amount_cents = price + what the buyer pays for shipping; nessi_fee_cents on the price alone.
--    Inserting a released order counts the sale on the seller (count_released_sale).
-- ------------------------------------------------------------

INSERT INTO public.orders (
  id, listing_id, buyer_id, buyer_email, seller_id, stripe_payment_intent_id,
  amount_cents, nessi_fee_cents, shipping_cost_cents, status, escrow_status, shipping_address,
  fulfillment_method, carrier, tracking_number, shipped_at, delivered_at, verification_deadline,
  buyer_accepted_at, released_at, created_at, updated_at
)
SELECT
  pg_temp.sid(3, s.n), pg_temp.sid(1, s.l), b.id, u.email, me.id,
  'test_pi_owner_s' || lpad(s.n::text, 2, '0'),
  COALESCE(s.price, l.price) + ship.cents, pg_temp.fee(COALESCE(s.price, l.price)), ship.cents,
  s.stage,
  CASE s.stage WHEN 'released' THEN 'released' WHEN 'disputed' THEN 'disputed'
               WHEN 'refunded' THEN 'refunded' ELSE 'held' END,
  CASE WHEN s.method = 'shipping' THEN jsonb_build_object(
    'name', b.full_name, 'line1', b.line1, 'line2', b.line2, 'city', b.city,
    'state', b.state, 'zip', b.zip, 'country', 'US') END,
  s.method, s.carrier, s.tracking,
  pg_temp.ago(s.d_ship), pg_temp.ago(s.d_deliv), pg_temp.ago(s.d_deliv) + interval '3 days',
  CASE WHEN s.accepted THEN pg_temp.ago(s.d_rel) END, pg_temp.ago(s.d_rel),
  pg_temp.ago(s.d),
  pg_temp.ago(LEAST(s.d, COALESCE(s.d_ship, s.d), COALESCE(s.d_deliv, s.d), COALESCE(s.d_rel, s.d)))
FROM _s s
JOIN _l l ON l.n = s.l
JOIN _who b ON b.k = s.buyer
JOIN auth.users u ON u.id = b.id
CROSS JOIN (SELECT id FROM _who WHERE k = 'me') me
CROSS JOIN LATERAL (
  SELECT CASE WHEN s.method = 'shipping' AND l.ship = 'buyer' THEN l.ship_cents ELSE 0 END AS cents
) ship
-- Not left to ON CONFLICT: the sale-counting trigger runs before the conflict is seen, so a
-- second apply would count every released sale again.
WHERE NOT EXISTS (SELECT 1 FROM public.orders x WHERE x.id = pg_temp.sid(3, s.n))
ORDER BY s.n
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 5. What the owner bought: a listing by another seller, then the order on it
--    shop: the shop that sold it (NULL = the member themselves).  Same day columns as section 3.
-- ------------------------------------------------------------

CREATE TEMP TABLE _b (
  n int PRIMARY KEY, seller text NOT NULL, shop text, title text NOT NULL, descr text NOT NULL,
  category text NOT NULL, condition text NOT NULL, price int NOT NULL, ship text, ship_cents int,
  city text NOT NULL, state text NOT NULL, attrs jsonb NOT NULL, photos text[] NOT NULL,
  stage text NOT NULL, method text NOT NULL, d numeric NOT NULL, d_ship numeric, d_deliv numeric,
  d_rel numeric, accepted boolean NOT NULL, carrier text, tracking text
) ON COMMIT DROP;

INSERT INTO _b VALUES
  (1, 'priya', NULL, 'Sage Spectrum C 5/6 Fly Reel',
   'Barely fished. Drag is sealed and silent, no rim marks.',
   'reels', 'like_new', 16000, 'buyer', 1000, 'Lyons', 'CO',
   '{"reel_type":"Fly","size":"5/6 wt","hand":"Left hand"}',
   ARRAY['fly_reel_classic', 'fly_reel_hand'],
   'paid', 'shipping', 1.2, NULL, NULL, NULL, false, NULL, NULL),
  (2, 'mara', 'osprey', 'Articulated Streamer Set, Big Water (8)',
   'Eight articulated streamers tied for the Yellowstone in spring flows.',
   'flies', 'new_without_tags', 7500, 'seller', 0, 'Livingston', 'MT',
   '{"fly_type":"Streamer","pattern":"Articulated streamer","hook_size":"#2","count":8}',
   ARRAY['streamer_box_hand', 'streamer_box_blue'],
   'shipped', 'shipping', 4.0, 2.2, NULL, NULL, false, 'USPS', '9400111899561200000102'),
  (3, 'tom', NULL, 'Vintage Mitchell 300 Spinning Reel',
   'Original finish, bail trips cleanly. A reel to fish, not to shelve.',
   'reels', 'fair', 3800, 'buyer', 900, 'Brainerd', 'MN',
   '{"reel_type":"Spinning","size":"300","hand":"Left hand"}',
   ARRAY['spin_combo_dock', 'rod_hands_bw'],
   'delivered', 'shipping', 8.0, 6.5, 1.1, NULL, false, 'UPS', '1Z999AA10300000103'),
  (4, 'dev', NULL, 'Sit-On-Top Fishing Kayak, 10ft, With Paddle',
   'Stable ten-footer with two flush rod holders. Pickup only in Austin.',
   'watercraft', 'good', 34000, NULL, NULL, 'Austin', 'TX',
   '{"watercraft_type":"Kayak","length_ft":10,"propulsion":"Paddle","capacity_lb":325,"trailer_included":"No"}',
   ARRAY['kayak_red_beach', 'kayak_lake'],
   'paid', 'pickup', 2.5, NULL, NULL, NULL, false, NULL, NULL),
  (5, 'hank', 'ozark', 'Plano Guide Series Tackle Bag With Trays',
   'Shop demo bag with five trays. Zippers and the shoulder strap are sound.',
   'tackle', 'good', 5800, 'buyer', 1200, 'Eureka Springs', 'AR',
   '{"tackle_type":"Tackle box or bag","size":"3700","count":5}',
   ARRAY['tackle_trays_hands', 'softbait_box'],
   'released', 'shipping', 20.0, 19.0, 15.0, 14.5, true, 'USPS', '9400111899561200000105'),
  (6, 'maggie', 'northshore', 'Custom 7ft Walleye Jigging Rod',
   'Built on a fast graphite blank with a split cork grip. One of a batch of four.',
   'rods', 'new_without_tags', 18500, 'buyer', 2000, 'Marquette', 'MI',
   '{"rod_type":"Spinning","length_ft":7,"power":"Medium Light","action":"Extra Fast","pieces":1}',
   ARRAY['spin_trout_dock', 'spin_hand_green'],
   'released', 'shipping', 35.0, 33.5, 29.0, 28.2, true, 'UPS', '1Z999AA10300000106'),
  (7, 'dana', NULL, 'Lew''s Speed Spool LFS Baitcaster',
   'Right-hand, 7.5:1. Clean, with a little wear on the handle knobs.',
   'reels', 'good', 8200, 'buyer', 900, 'Cookeville', 'TN',
   '{"reel_type":"Baitcasting","size":"100","hand":"Right hand","gear_ratio":"7.5:1"}',
   ARRAY['baitcaster_studio', 'baitcaster_lake'],
   'released', 'shipping', 62.0, 60.5, 57.0, 54.0, false, 'USPS', '9400111899561200000107'),
  (8, 'lucia', 'gulfside', 'Penn Spinfisher VI 4500',
   'Sealed body, rinsed after every charter. Ready for the salt.',
   'reels', 'good', 12000, 'seller', 0, 'Cedar Key', 'FL',
   '{"reel_type":"Spinning","size":"4500","hand":"Switchable","gear_ratio":"6.2:1","max_drag_lb":20}',
   ARRAY['spin_red_lake', 'spin_hands_gold'],
   'released', 'shipping', 95.0, 94.0, 90.0, 89.5, true, 'FedEx', '771200000108'),
  (9, 'kyle', NULL, 'Ugly Stik GX2 7ft Medium Heavy Casting Rod',
   'Two-piece. Tough rod, fished hard and still straight.',
   'rods', 'good', 4800, 'buyer', 1500, 'Nashville', 'TN',
   '{"rod_type":"Casting","length_ft":7,"power":"Medium Heavy","action":"Fast","pieces":2}',
   ARRAY['rod_tip_water', 'rod_sunset'],
   'disputed', 'shipping', 15.0, 13.5, 9.0, NULL, false, 'UPS', '1Z999AA10300000109'),
  (10, 'sam', NULL, 'Korkers Devil''s Canyon Wading Boots, Size 10',
   'Felt and rubber soles both included. One season.',
   'apparel', 'good', 9800, 'buyer', 1400, 'Mount Vernon', 'WA',
   '{"apparel_type":"Wading boots","size":"10","fit":"Men''s"}',
   ARRAY['wader_pond', 'wader_cast_river'],
   'refunded', 'shipping', 45.0, NULL, NULL, NULL, false, NULL, NULL),
  (11, 'priya', NULL, 'Rio Gold WF4F Fly Line',
   'Fished one weekend. Stored loose in the box.',
   'line', 'like_new', 4800, 'seller', 0, 'Lyons', 'CO',
   '{"line_type":"Fly line","length_yd":30,"color":"Moss and gold"}',
   ARRAY['fly_reel_green_line', 'fly_reel_orange_line'],
   'released', 'shipping', 130.0, 129.0, 125.0, 124.6, true, 'USPS', '9400111899561200000111'),
  (12, 'walt', NULL, 'Frabill Conservation Landing Net',
   'Long handle and a knotless bag. Pickup only in Austin.',
   'tackle', 'good', 3500, NULL, NULL, 'Austin', 'TX',
   '{"tackle_type":"Landing net"}',
   ARRAY['net_wood_wading', 'net_trout'],
   'delivered', 'pickup', 6.0, NULL, 1.2, NULL, false, NULL, NULL);

DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(DISTINCT p.k, ', ') INTO missing
  FROM _b b CROSS JOIN LATERAL unnest(b.photos) AS p(k)
  WHERE NOT EXISTS (SELECT 1 FROM _photo ph WHERE ph.k = p.k);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'owner-dashboard.sql: unknown photo key(s): %', missing;
  END IF;
END
$$;

WITH inserted AS (
INSERT INTO public.listings (
  id, title, description, category, condition, price_cents, status,
  seller_id, member_id, shop_id, is_visible, quantity,
  shipping_paid_by, shipping_price_cents, weight_oz, local_pickup, location_city, location_state,
  view_count, attributes, published_at, sold_at, created_at, updated_at
)
SELECT
  pg_temp.sid(2, b.n), b.title, b.descr, b.category::listing_category, b.condition::listing_condition,
  b.price, 'sold', w.id, CASE WHEN b.shop IS NULL THEN w.id END, sh.id, true, 1,
  b.ship::shipping_paid_by,
  CASE b.ship WHEN 'buyer' THEN b.ship_cents WHEN 'seller' THEN 0 END,
  CASE WHEN b.ship IS NOT NULL THEN pg_temp.packed_oz(b.category) END,
  b.ship IS NULL, b.city, b.state,
  40 + b.n * 13, b.attrs,
  pg_temp.ago(b.d + 9), pg_temp.ago(b.d), pg_temp.ago(b.d + 9), pg_temp.ago(b.d)
FROM _b b
JOIN _who w ON w.k = b.seller
LEFT JOIN _shop sh ON sh.k = b.shop
ON CONFLICT (id) DO NOTHING
RETURNING id, updated_at
)
INSERT INTO _new_listings SELECT id, updated_at FROM inserted;

INSERT INTO public.listing_photos (id, listing_id, image_url, thumbnail_url, position)
SELECT pg_temp.sid(19, 10000 + b.n * 100 + p.ord), pg_temp.sid(2, b.n), pg_temp.img(ph.pid), NULL, p.ord - 1
FROM _b b
CROSS JOIN LATERAL unnest(b.photos) WITH ORDINALITY AS p(k, ord)
JOIN _photo ph ON ph.k = p.k
ON CONFLICT (id) DO NOTHING;

-- Every listing above shows its first photo as its cover.
UPDATE public.listings l
SET cover_photo_url = (
  SELECT p.image_url FROM public.listing_photos p
  WHERE p.listing_id = l.id ORDER BY p.position LIMIT 1
)
WHERE l.id::text LIKE 'a1e8%' AND l.cover_photo_url IS NULL
  AND EXISTS (SELECT 1 FROM public.listing_photos p WHERE p.listing_id = l.id);

-- Each photograph keeps the focal point supabase/seeds/photo-framing.sql gave it on the seeded
-- listings (a focal point belongs to the photograph, not the listing), so these crop the same
-- way. Runs only where the columns exist (migration 20261228000200) and only fills the default;
-- the photos trigger copies each first photo's point to its listing. Applying photo-framing.sql
-- after this file does the same job, since it is keyed by image URL.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'listing_photos' AND column_name = 'focal_x'
  ) THEN
    EXECUTE $sql$
      UPDATE public.listing_photos p
      SET focal_x = f.focal_x, focal_y = f.focal_y
      FROM (
        SELECT DISTINCT ON (image_url) image_url, focal_x, focal_y
        FROM public.listing_photos
        WHERE id::text NOT LIKE 'a1e8%' AND (focal_x, focal_y) <> (50, 50)
        ORDER BY image_url, created_at
      ) f
      WHERE p.id::text LIKE 'a1e8%' AND p.image_url = f.image_url
        AND (p.focal_x, p.focal_y) = (50, 50)
    $sql$;
  END IF;
END
$$;

INSERT INTO public.orders (
  id, listing_id, buyer_id, buyer_email, seller_id, stripe_payment_intent_id,
  amount_cents, nessi_fee_cents, shipping_cost_cents, status, escrow_status, shipping_address,
  fulfillment_method, carrier, tracking_number, shipped_at, delivered_at, verification_deadline,
  buyer_accepted_at, released_at, created_at, updated_at
)
SELECT
  pg_temp.sid(4, b.n), pg_temp.sid(2, b.n), me.id, u.email, w.id,
  'test_pi_owner_p' || lpad(b.n::text, 2, '0'),
  b.price + ship.cents, pg_temp.fee(b.price), ship.cents,
  b.stage,
  CASE b.stage WHEN 'released' THEN 'released' WHEN 'disputed' THEN 'disputed'
               WHEN 'refunded' THEN 'refunded' ELSE 'held' END,
  CASE WHEN b.method = 'shipping' THEN jsonb_build_object(
    'name', me.full_name, 'line1', me.line1, 'line2', me.line2, 'city', me.city,
    'state', me.state, 'zip', me.zip, 'country', 'US') END,
  b.method, b.carrier, b.tracking,
  pg_temp.ago(b.d_ship), pg_temp.ago(b.d_deliv), pg_temp.ago(b.d_deliv) + interval '3 days',
  CASE WHEN b.accepted THEN pg_temp.ago(b.d_rel) END, pg_temp.ago(b.d_rel),
  pg_temp.ago(b.d),
  pg_temp.ago(LEAST(b.d, COALESCE(b.d_ship, b.d), COALESCE(b.d_deliv, b.d), COALESCE(b.d_rel, b.d)))
FROM _b b
JOIN _who w ON w.k = b.seller
CROSS JOIN (SELECT * FROM _who WHERE k = 'me') me
JOIN auth.users u ON u.id = me.id
CROSS JOIN LATERAL (
  SELECT CASE WHEN b.method = 'shipping' AND b.ship = 'buyer' THEN b.ship_cents ELSE 0 END AS cents
) ship
WHERE NOT EXISTS (SELECT 1 FROM public.orders x WHERE x.id = pg_temp.sid(4, b.n))
ORDER BY b.n
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 6. The ledger rows a test payment would have left: one PaymentIntent per order, a transfer for
--    each release (keyed like a real release, so a retry finds it) and a refund for each refund.
--    Payouts lists the transfers when local test payments are on (NESSI_TEST_PAYMENTS).
-- ------------------------------------------------------------

INSERT INTO public.test_payments (id, kind, status, amount_cents, idempotency_key, payment_intent_id, metadata, created_at)
SELECT o.stripe_payment_intent_id, 'payment_intent', 'succeeded', o.amount_cents,
       'seed:owner-dashboard:' || o.stripe_payment_intent_id, NULL,
       jsonb_build_object('seed', 'owner-dashboard'), o.created_at
FROM public.orders o
WHERE o.id::text LIKE 'a1e8%'
ON CONFLICT DO NOTHING;

INSERT INTO public.test_payments (id, kind, status, amount_cents, idempotency_key, payment_intent_id, metadata, created_at)
SELECT replace(o.stripe_payment_intent_id, 'test_pi_', 'test_tr_'), 'transfer', 'paid',
       o.amount_cents - o.nessi_fee_cents, 'order-release:' || o.id, o.stripe_payment_intent_id,
       jsonb_build_object('order_id', o.id, 'destination', 'test_acct_not_connected'), o.released_at
FROM public.orders o
WHERE o.id::text LIKE 'a1e8%' AND o.status = 'released'
ON CONFLICT DO NOTHING;

INSERT INTO public.test_payments (id, kind, status, amount_cents, idempotency_key, payment_intent_id, metadata, created_at)
SELECT replace(o.stripe_payment_intent_id, 'test_pi_', 'test_re_'), 'refund', 'succeeded',
       o.amount_cents, 'refund:' || o.stripe_payment_intent_id || ':full', o.stripe_payment_intent_id,
       '{"reason":"seller_canceled"}', o.created_at + interval '1 day'
FROM public.orders o
WHERE o.id::text LIKE 'a1e8%' AND o.status = 'refunded'
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 7. Problem reports behind the two orders under review
-- ------------------------------------------------------------

INSERT INTO public.order_disputes (id, order_id, opened_by, reason, description, status, created_at)
SELECT v.id, v.order_id, w.id, v.reason, v.description, 'open', pg_temp.ago(v.d)
FROM (VALUES
  (pg_temp.sid(18, 1), pg_temp.sid(3, 13), 'earl', 'not_as_described',
   'The listing said the drag was serviced, but it slips under light pressure and the handle wobbles. Photos attached to my message.', 5.5),
  (pg_temp.sid(18, 2), pg_temp.sid(4, 9), 'me', 'damaged',
   'The tip section arrived snapped about four inches from the top. One end of the shipping tube was crushed.', 8.9)
) AS v(id, order_id, opener, reason, description, d)
JOIN _who w ON w.k = v.opener
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 8. Reviews: 16 on the owner's sales, 3 the owner wrote. Subject and title are filled by the
--    reviews trigger; the after-change trigger refreshes each seller's count and average.
--    side: 's' a sale (the buyer reviews the owner), 'p' a purchase (the owner reviews).
-- ------------------------------------------------------------

INSERT INTO public.reviews (id, order_id, reviewer_id, rating, body, subject_type, subject_id, listing_title, created_at, updated_at)
SELECT pg_temp.sid(5, v.n), o.id, o.buyer_id, v.rating, v.body, 'member', o.seller_id, '',
       pg_temp.ago(v.d), pg_temp.ago(v.d)
FROM (VALUES
  (1,  's', 14, 5, 'Tied better than the ones in my shop case. Heavy hooks, full hackle. Ordering again.', 10.6),
  (2,  's', 15, 4, 'Good lot for the price. One skirt was thinner than the photo showed.', 12.4),
  (3,  's', 16, 5, 'Took my offer, shipped the next morning, and the rod was packed in a PVC tube. Exactly as described.', 23.2),
  (4,  's', 17, 5, 'Unit works perfectly and came with every cable. Honest description.', 24.8),
  (5,  's', 18, 5, NULL, 28.1),
  (6,  's', 19, 5, 'Sixty flies as promised, and the box alone is worth half the price.', 29.2),
  (7,  's', 21, 4, 'Reel is great. Took four days to ship, a little slower than I hoped.', 36.3),
  (8,  's', 23, 5, 'Like new. Answered my sizing question within the hour.', 49.1),
  (9,  's', 24, 5, 'Smooth drag, fair price, fast shipping.', 56.9),
  (10, 's', 25, 3, 'Flies are well tied, but two had bent hooks from shipping in a padded envelope.', 64.2),
  (11, 's', 27, 5, 'A beautiful net. You can tell it was laced by hand.', 80.3),
  (12, 's', 28, 4, NULL, 90.7),
  (13, 's', 29, 5, 'Met me at the ramp with the whole set tagged and bundled. Easy pickup.', 104.9),
  (14, 's', 31, 5, 'A complete outfit at a fair price. My son caught his first trout on it.', 119.6),
  (15, 's', 32, 5, 'Two of the plugs were new in the box. Great seller.', 134.8),
  (16, 's', 33, 5, 'Boat was exactly as described, and he helped me load it.', 153.9),
  (17, 'p', 6,  5, 'The rod is gorgeous and the wraps are flawless. Shipped in a proper tube.', 27.5),
  (18, 'p', 7,  4, 'Reel works well. A bit more handle wear than the photos showed.', 53.2),
  (19, 'p', 11, 5, 'Line was as good as new. Quick shipping from Colorado.', 123.8)
) AS v(n, side, order_n, rating, body, d)
JOIN public.orders o ON o.id = pg_temp.sid(CASE v.side WHEN 's' THEN 3 ELSE 4 END, v.order_n)
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 9. Conversations and offers
--    own: one of the owner's listings (section 2); bought: a listing the owner bought (section 5);
--    seeded: a listing from the seed files, named by its full id. A conversation about a seeded
--    listing that is not in this database is skipped, with everything in it.
-- ------------------------------------------------------------

CREATE TEMP TABLE _t (
  n int PRIMARY KEY, type text NOT NULL, status text NOT NULL, listing_id uuid, shop text,
  created_by text NOT NULL, d numeric NOT NULL
) ON COMMIT DROP;

INSERT INTO _t VALUES
  -- Offers on the owner's listings
  (1,  'offer',   'active',   pg_temp.sid(1, 1),  NULL, 'dana',  0.085),
  (2,  'offer',   'active',   pg_temp.sid(1, 3),  NULL, 'kyle',  0.375),
  (3,  'offer',   'active',   pg_temp.sid(1, 4),  NULL, 'tom',   0.25),
  (4,  'offer',   'active',   pg_temp.sid(1, 10), NULL, 'dev',   3.0),
  (5,  'offer',   'active',   pg_temp.sid(1, 13), NULL, 'priya', 6.0),
  (6,  'offer',   'active',   pg_temp.sid(1, 45), NULL, 'kyle',  29.6),
  (7,  'offer',   'active',   pg_temp.sid(1, 38), NULL, 'walt',  5.4),
  -- Offers the owner made
  (8,  'offer',   'active',   'b0000014-0000-4000-8000-000000000014', NULL,         'me', 0.125),
  (9,  'offer',   'active',   'b0000013-0000-4000-8000-000000000013', NULL,         'me', 0.42),
  (10, 'offer',   'active',   'b0000037-0000-4000-8000-000000000037', 'northshore', 'me', 0.21),
  (11, 'offer',   'active',   'b0000047-0000-4000-8000-000000000047', NULL,         'me', 4.0),
  (12, 'offer',   'active',   'b0000051-0000-4000-8000-000000000051', NULL,         'me', 8.0),
  -- Questions about the owner's listings
  (13, 'inquiry', 'active',   pg_temp.sid(1, 15), NULL, 'hank',  1.3),
  (14, 'inquiry', 'active',   pg_temp.sid(1, 16), NULL, 'ben',   0.3),
  (15, 'inquiry', 'active',   pg_temp.sid(1, 3),  NULL, 'lucia', 4.5),
  -- Questions the owner asked
  (16, 'inquiry', 'active',   'b0000055-0000-4000-8000-000000000055', NULL,    'me', 2.2),
  (17, 'inquiry', 'active',   'b0000049-0000-4000-8000-000000000049', 'ozark', 'me', 0.9),
  -- People: a shop, a buyer about their order, a seller about the owner's order, a member
  (18, 'direct',  'active',   NULL,               'osprey', 'me',  12.0),
  (19, 'direct',  'active',   pg_temp.sid(1, 38), NULL,     'sam', 4.6),
  (20, 'direct',  'active',   pg_temp.sid(2, 9),  NULL,     'me',  8.8),
  (22, 'direct',  'active',   NULL,               NULL,     'me',  20.0),
  -- Archived
  (21, 'inquiry', 'archived', pg_temp.sid(1, 61), NULL, 'walt', 174.0);

DELETE FROM _t t
WHERE t.listing_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.listings l WHERE l.id = t.listing_id);

INSERT INTO public.message_threads (id, type, status, listing_id, shop_id, created_by, created_at, updated_at)
SELECT pg_temp.sid(6, t.n), t.type::thread_type, t.status::thread_status, t.listing_id, sh.id, w.id,
       pg_temp.ago(t.d), pg_temp.ago(t.d)
FROM _t t
JOIN _who w ON w.k = t.created_by
LEFT JOIN _shop sh ON sh.k = t.shop
ON CONFLICT (id) DO NOTHING;

-- Participants. A shop takes part as the shop (context 'shop'), with its owner as the member on
-- the row. unread: what the member has not read once every message below is in; read_d: days
-- since they last opened it.
CREATE TEMP TABLE _tp (
  t int NOT NULL, i int NOT NULL, who text NOT NULL, role text NOT NULL, shop text,
  unread int NOT NULL, read_d numeric, PRIMARY KEY (t, i)
) ON COMMIT DROP;

INSERT INTO _tp VALUES
  (1, 1, 'dana', 'buyer', NULL, 0, 0.085),     (1, 2, 'me', 'seller', NULL, 1, NULL),
  (2, 1, 'kyle', 'buyer', NULL, 2, 0.375),     (2, 2, 'me', 'seller', NULL, 0, 0.2),
  (3, 1, 'tom', 'buyer', NULL, 1, 0.25),       (3, 2, 'me', 'seller', NULL, 0, 0.04),
  (4, 1, 'dev', 'buyer', NULL, 0, 2.5),        (4, 2, 'me', 'seller', NULL, 0, 2.75),
  (5, 1, 'priya', 'buyer', NULL, 0, 0.6),      (5, 2, 'me', 'seller', NULL, 1, 4.0),
  (6, 1, 'kyle', 'buyer', NULL, 0, 29.0),      (6, 2, 'me', 'seller', NULL, 0, 29.4),
  (7, 1, 'walt', 'buyer', NULL, 0, 5.4),       (7, 2, 'me', 'seller', NULL, 0, 5.2),
  (8, 1, 'me', 'buyer', NULL, 0, 0.125),       (8, 2, 'priya', 'seller', NULL, 1, NULL),
  (9, 1, 'me', 'buyer', NULL, 2, 0.42),        (9, 2, 'dev', 'seller', NULL, 0, 0.08),
  (10, 1, 'me', 'buyer', NULL, 1, 0.21),       (10, 2, 'maggie', 'seller', 'northshore', 0, 0.03),
  (11, 1, 'me', 'buyer', NULL, 0, 3.5),        (11, 2, 'kyle', 'seller', NULL, 0, 3.9),
  (12, 1, 'me', 'buyer', NULL, 0, 6.5),        (12, 2, 'tom', 'seller', NULL, 1, NULL),
  (13, 1, 'hank', 'buyer', NULL, 0, 0.15),     (13, 2, 'me', 'seller', NULL, 1, 1.2),
  (14, 1, 'ben', 'buyer', NULL, 0, 0.28),      (14, 2, 'me', 'seller', NULL, 2, NULL),
  (15, 1, 'lucia', 'buyer', NULL, 0, 4.3),     (15, 2, 'me', 'seller', NULL, 0, 4.2),
  (16, 1, 'me', 'buyer', NULL, 1, 2.2),        (16, 2, 'dev', 'seller', NULL, 0, 1.9),
  (17, 1, 'me', 'buyer', NULL, 0, 0.9),        (17, 2, 'hank', 'seller', 'ozark', 1, NULL),
  (18, 1, 'me', 'initiator', NULL, 0, 11.7),   (18, 2, 'mara', 'recipient', 'osprey', 1, 11.8),
  (19, 1, 'sam', 'initiator', NULL, 0, 3.1),   (19, 2, 'me', 'recipient', NULL, 1, 3.2),
  (20, 1, 'me', 'initiator', NULL, 0, 8.4),    (20, 2, 'kyle', 'recipient', NULL, 0, 8.5),
  (21, 1, 'walt', 'buyer', NULL, 0, 173.5),    (21, 2, 'me', 'seller', NULL, 0, 173.8),
  (22, 1, 'me', 'initiator', NULL, 0, 19.5),   (22, 2, 'maggie', 'recipient', NULL, 0, 19.6);

INSERT INTO public.message_thread_participants (id, thread_id, member_id, role, context_type, context_id, joined_at)
SELECT pg_temp.sid(7, p.t * 10 + p.i), pg_temp.sid(6, p.t), w.id, p.role::participant_role,
       (CASE WHEN p.shop IS NULL THEN 'member' ELSE 'shop' END)::participant_context_type,
       COALESCE(sh.id, w.id), pg_temp.ago(t.d)
FROM _tp p
JOIN _t t ON t.n = p.t
JOIN _who w ON w.k = p.who
LEFT JOIN _shop sh ON sh.k = p.shop
ON CONFLICT DO NOTHING;

-- Offers. buyer_id / seller_id are always the listing's buyer and seller; offered_by says who
-- made each one (a counter is the other side's). exp_h: hours from now until it runs out
-- (negative = it already has). used_d / ended_d: days since it was paid for at checkout, or
-- ended because the listing sold.
CREATE TEMP TABLE _o (
  n int PRIMARY KEY, t int NOT NULL, buyer text NOT NULL, seller text NOT NULL, by_who text NOT NULL,
  amount int NOT NULL, status text NOT NULL, d numeric NOT NULL, exp_h numeric NOT NULL,
  parent int, used_d numeric, used_order uuid, ended_d numeric, ended_reason text
) ON COMMIT DROP;

INSERT INTO _o VALUES
  (1,  1,  'dana',  'me',     'dana',   14000, 'pending',   0.085, 22,    NULL, NULL, NULL, NULL, NULL),
  (2,  2,  'kyle',  'me',     'kyle',   26000, 'countered', 0.375, 15,    NULL, NULL, NULL, NULL, NULL),
  (3,  2,  'kyle',  'me',     'me',     29500, 'pending',   0.21,  19,    2,    NULL, NULL, NULL, NULL),
  (4,  3,  'tom',   'me',     'tom',    11000, 'accepted',  0.25,  3,     NULL, NULL, NULL, NULL, NULL),
  (5,  4,  'dev',   'me',     'dev',    8200,  'declined',  3.0,   -48,   NULL, NULL, NULL, NULL, NULL),
  (6,  5,  'priya', 'me',     'priya',  23000, 'expired',   6.0,   -120,  NULL, NULL, NULL, NULL, NULL),
  (7,  6,  'kyle',  'me',     'kyle',   7000,  'accepted',  29.6,  -701,  NULL, 29.0, pg_temp.sid(3, 16), NULL, NULL),
  (8,  7,  'walt',  'me',     'walt',   25000, 'pending',   5.4,   -105,  NULL, NULL, NULL, 5.0, 'sold'),
  (9,  8,  'me',    'priya',  'me',     18000, 'pending',   0.125, 21,    NULL, NULL, NULL, NULL, NULL),
  (10, 9,  'me',    'dev',    'me',     22500, 'countered', 0.42,  14,    NULL, NULL, NULL, NULL, NULL),
  (11, 9,  'me',    'dev',    'dev',    25500, 'pending',   0.085, 22,    10,   NULL, NULL, NULL, NULL),
  (12, 10, 'me',    'maggie', 'me',     5500,  'accepted',  0.21,  3.3,   NULL, NULL, NULL, NULL, NULL),
  (13, 11, 'me',    'kyle',   'me',     4500,  'declined',  4.0,   -72,   NULL, NULL, NULL, NULL, NULL),
  (14, 12, 'me',    'tom',    'me',     6000,  'expired',   8.0,   -168,  NULL, NULL, NULL, NULL, NULL);

INSERT INTO public.offers (
  id, thread_id, listing_id, buyer_id, seller_id, offered_by, amount_cents, status, expires_at,
  parent_offer_id, consumed_at, consumed_order_id, ended_at, ended_reason, created_at, updated_at
)
SELECT pg_temp.sid(8, o.n), pg_temp.sid(6, o.t), t.listing_id, b.id, s.id, f.id, o.amount,
       o.status::offer_status, now() + o.exp_h * interval '1 hour',
       CASE WHEN o.parent IS NOT NULL THEN pg_temp.sid(8, o.parent) END,
       pg_temp.ago(o.used_d), o.used_order, pg_temp.ago(o.ended_d), o.ended_reason,
       pg_temp.ago(o.d), pg_temp.ago(o.d)
FROM _o o
JOIN _t t ON t.n = o.t
JOIN _who b ON b.k = o.buyer
JOIN _who s ON s.k = o.seller
JOIN _who f ON f.k = o.by_who
ORDER BY o.n
ON CONFLICT (id) DO NOTHING;

-- Messages, oldest first: their insert triggers set each thread's preview and unread counts.
-- An offer bubble (`offer` set) carries the snapshot the app writes; its content and metadata
-- are built from the offer row below.
CREATE TEMP TABLE _m (
  t int NOT NULL, i int NOT NULL, sender text NOT NULL, type text NOT NULL, content text,
  offer int, d numeric NOT NULL, PRIMARY KEY (t, i)
) ON COMMIT DROP;

INSERT INTO _m VALUES
  (1, 1, 'dana', 'offer_node', NULL, 1, 0.085),
  (2, 1, 'kyle', 'offer_node', NULL, 2, 0.375),
  (2, 2, 'kyle', 'text', 'Would you take $260? I can pay today.', NULL, 0.374),
  (2, 3, 'me', 'offer_node', NULL, 3, 0.21),
  (2, 4, 'me', 'text', 'Meet me at $295 and it ships tomorrow morning in the original tube.', NULL, 0.209),
  (3, 1, 'tom', 'offer_node', NULL, 4, 0.25),
  (3, 2, 'me', 'system', 'Offer of $110.00 accepted. This price is good for 4 hours. The item stays for sale until someone checks out.', NULL, 0.042),
  (4, 1, 'dev', 'offer_node', NULL, 5, 3.0),
  (4, 2, 'me', 'system', 'Offer of $82.00 declined', NULL, 2.8),
  (4, 3, 'me', 'text', 'Thanks for the offer. I’m staying close to asking on this one, since it has barely been wet.', NULL, 2.79),
  (5, 1, 'priya', 'offer_node', NULL, 6, 6.0),
  (5, 2, 'priya', 'system', 'This offer has expired.', NULL, 5.0),
  (5, 3, 'priya', 'text', 'Sorry, I missed the window. Would you still take $230?', NULL, 0.6),
  (6, 1, 'kyle', 'offer_node', NULL, 7, 29.6),
  (6, 2, 'me', 'system', 'Offer of $70.00 accepted. This price is good for 4 hours. The item stays for sale until someone checks out.', NULL, 29.4),
  (7, 1, 'walt', 'offer_node', NULL, 8, 5.4),
  (8, 1, 'me', 'offer_node', NULL, 9, 0.125),
  (9, 1, 'me', 'offer_node', NULL, 10, 0.42),
  (9, 2, 'dev', 'offer_node', NULL, 11, 0.085),
  (9, 3, 'dev', 'text', 'Can’t go lower than $255. It comes with the box and the spare handle knobs.', NULL, 0.084),
  (10, 1, 'me', 'offer_node', NULL, 12, 0.21),
  (10, 2, 'maggie', 'system', 'Offer of $55.00 accepted. This price is good for 4 hours. The item stays for sale until someone checks out.', NULL, 0.03),
  (11, 1, 'me', 'offer_node', NULL, 13, 4.0),
  (11, 2, 'kyle', 'system', 'Offer of $45.00 declined', NULL, 3.9),
  (12, 1, 'me', 'offer_node', NULL, 14, 8.0),
  (12, 2, 'me', 'system', 'This offer has expired.', NULL, 7.0),
  (13, 1, 'hank', 'text', 'Does this come with the power cable and the gimbal bracket?', NULL, 1.3),
  (13, 2, 'me', 'text', 'Yes to both. The transducer and its mounting hardware are in the box too.', NULL, 1.2),
  (13, 3, 'hank', 'text', 'Great. Would you ship to Arkansas, and is the screen free of scratches?', NULL, 0.15),
  (14, 1, 'ben', 'text', 'Is the seat the framed one or the molded one?', NULL, 0.3),
  (14, 2, 'ben', 'text', 'Also, could you meet in San Marcos on Saturday?', NULL, 0.28),
  (15, 1, 'lucia', 'text', 'Any nicks in the blank or wear on the cork?', NULL, 4.5),
  (15, 2, 'me', 'text', 'None in the blank. The cork has light soiling near the reel seat, which the third photo shows.', NULL, 4.4),
  (15, 3, 'lucia', 'text', 'Thanks. Thinking it over.', NULL, 4.3),
  (16, 1, 'me', 'text', 'Is the pedal drive included, and has it been serviced?', NULL, 2.2),
  (16, 2, 'dev', 'text', 'The drive is included. I greased it this spring and it has maybe 40 hours on it.', NULL, 1.9),
  (17, 1, 'me', 'text', 'Which transducer ships with this, the GT54 or the GT56?', NULL, 0.9),
  (18, 1, 'me', 'text', 'Do you take custom streamer orders? I’m after a dozen olive and white articulated patterns.', NULL, 12.0),
  (18, 2, 'mara', 'text', 'We do. A dozen takes about two weeks. Send hook sizes and I’ll put a listing up for you.', NULL, 11.8),
  (18, 3, 'me', 'text', 'Size 2 and size 4, six of each. Thank you.', NULL, 11.7),
  (19, 1, 'sam', 'text', 'Any chance this ships before the weekend?', NULL, 4.6),
  (19, 2, 'me', 'text', 'Dropped it at the post office this morning. Tracking is on the order.', NULL, 3.2),
  (19, 3, 'sam', 'text', 'Got it, thank you. I’ll confirm when it lands.', NULL, 3.1),
  (20, 1, 'me', 'text', 'The tip section arrived snapped about four inches down. I’ve reported it on the order.', NULL, 8.8),
  (20, 2, 'kyle', 'text', 'Sorry about that. It was whole when I packed it. I’ll work with Nessi on the report.', NULL, 8.5),
  (21, 1, 'walt', 'text', 'Do these run true to size?', NULL, 174.0),
  (21, 2, 'me', 'text', 'They do. I’m 5ft11 and the large fits with room for layers.', NULL, 173.8),
  (22, 1, 'me', 'text', 'Do you rebuild older glass rods? I have a Fenwick that needs new guides.', NULL, 20.0),
  (22, 2, 'maggie', 'text', 'I do. Send a few photos of the wraps and I can quote it.', NULL, 19.6);

-- Which conversations get messages in this run: only those are given their unread counts below.
CREATE TEMP TABLE _new_threads (thread_id uuid PRIMARY KEY) ON COMMIT DROP;

WITH inserted AS (
  INSERT INTO public.messages (id, thread_id, sender_id, content, type, metadata, created_at)
  SELECT pg_temp.sid(9, m.t * 100 + m.i), pg_temp.sid(6, m.t), w.id,
         CASE WHEN m.offer IS NULL THEN m.content ELSE 'Offer: ' || pg_temp.usd(o.amount_cents) END,
         m.type::message_type,
         CASE WHEN m.offer IS NOT NULL THEN
           jsonb_build_object(
             'offer_id', o.id, 'amount_cents', o.amount_cents, 'original_price_cents', l.price_cents,
             'status', o.status, 'expires_at', o.created_at + interval '24 hours')
           || CASE WHEN o.parent_offer_id IS NOT NULL
                   THEN jsonb_build_object('parent_offer_id', o.parent_offer_id) ELSE '{}'::jsonb END
         END,
         pg_temp.ago(m.d)
  FROM _m m
  JOIN _t t ON t.n = m.t
  JOIN _who w ON w.k = m.sender
  LEFT JOIN public.offers o ON o.id = pg_temp.sid(8, m.offer)
  LEFT JOIN public.listings l ON l.id = o.listing_id
  ORDER BY m.d DESC, m.t, m.i
  ON CONFLICT (id) DO NOTHING
  RETURNING thread_id
)
INSERT INTO _new_threads SELECT DISTINCT thread_id FROM inserted;

UPDATE public.message_thread_participants p
SET unread_count = tp.unread,
    last_read_at = pg_temp.ago(tp.read_d)
FROM _tp tp
WHERE p.id = pg_temp.sid(7, tp.t * 10 + tp.i)
  AND p.thread_id IN (SELECT thread_id FROM _new_threads);

-- ------------------------------------------------------------
-- 10. Saves, follows, addresses, cart, recently viewed, a block, a report, a hold, an invitation
-- ------------------------------------------------------------

-- Members who saved the owner's listings: `watchers` each, chosen the same way every run. The
-- trigger keeps listings.watcher_count.
INSERT INTO public.watchers (id, listing_id, user_id, watched_at)
SELECT ('a1e80011-' || substr(pick.h, 1, 4) || '-4000-8000-' || substr(pick.h, 5, 12))::uuid,
       pg_temp.sid(1, l.n), pick.id,
       pg_temp.ago(l.d_pub * pick.rn / (l.watchers + 1.0))
FROM _l l
CROSS JOIN LATERAL (
  SELECT w.id, md5(w.id::text || ':' || l.n) AS h,
         row_number() OVER (ORDER BY md5(w.id::text || ':' || l.n)) AS rn
  FROM _who w WHERE w.k NOT IN ('me', 'rex')
) pick
WHERE l.watchers > 0 AND pick.rn <= l.watchers
ON CONFLICT DO NOTHING;

-- What the owner saved: three with a price drop (journey-states.sql), one that has since sold.
INSERT INTO public.watchers (id, listing_id, user_id, watched_at)
SELECT pg_temp.sid(11, v.n), l.id, me.id, pg_temp.ago(v.d)
FROM (VALUES
  (1,  'b0000016-0000-4000-8000-000000000016', 0.4),
  (2,  'b0000001-0000-4000-8000-000000000001', 1.5),
  (3,  'b0000050-0000-4000-8000-000000000050', 2.0),
  (4,  'b0000003-0000-4000-8000-000000000003', 3.5),
  (5,  'b0000055-0000-4000-8000-000000000055', 5.0),
  (6,  'b0000011-0000-4000-8000-000000000011', 6.5),
  (7,  'a0000001-0000-4000-8000-000000000001', 9.0),
  (8,  'b0000018-0000-4000-8000-000000000018', 12.0),
  (9,  'b0000043-0000-4000-8000-000000000043', 16.0),
  (10, 'b0000028-0000-4000-8000-000000000028', 23.0),
  (11, 'b0000061-0000-4000-8000-000000000061', 31.0)
) AS v(n, listing_id, d)
JOIN public.listings l ON l.id = v.listing_id::uuid
CROSS JOIN (SELECT id FROM _who WHERE k = 'me') me
ON CONFLICT DO NOTHING;

-- Follows, both ways. The trigger keeps follower_count.
INSERT INTO public.follows (id, follower_id, target_type, target_id, created_at)
SELECT pg_temp.sid(12, v.n), f.id, v.target_type, COALESCE(sh.id, t.id), pg_temp.ago(v.d)
FROM (VALUES
  -- Followers of the owner
  (1, 'dana',   'member', 'me', 140.0), (2, 'kyle', 'member', 'me', 96.0),
  (3, 'priya',  'member', 'me', 71.0),  (4, 'dev',  'member', 'me', 55.0),
  (5, 'sam',    'member', 'me', 38.0),  (6, 'maggie', 'member', 'me', 24.0),
  (7, 'nora',   'member', 'me', 15.0),  (8, 'ben',  'member', 'me', 6.0),
  (9, 'walt',   'member', 'me', 1.5),
  -- Who the owner follows
  (21, 'me', 'shop', 'osprey', 160.0),  (22, 'me', 'shop', 'ozark', 88.0),
  (23, 'me', 'shop', 'northshore', 36.0), (24, 'me', 'member', 'priya', 62.0),
  (25, 'me', 'member', 'dana', 29.0),   (26, 'me', 'member', 'tom', 4.0)
) AS v(n, follower, target_type, target, d)
JOIN _who f ON f.k = v.follower
LEFT JOIN _who t ON v.target_type = 'member' AND t.k = v.target
LEFT JOIN _shop sh ON v.target_type = 'shop' AND sh.k = v.target
ON CONFLICT DO NOTHING;

-- Saved addresses (fictional; 555 numbers are reserved for fiction). At most five are allowed
-- per member, so only as many as still fit are added, and Home becomes the default only when the
-- owner has not chosen one.
INSERT INTO public.addresses (id, user_id, label, recipient_name, line1, line2, city, state, zip, phone, is_default, created_at)
SELECT pg_temp.sid(13, v.n), me.id, v.label, 'Alex Holloway', v.line1, v.line2, v.city, v.state, v.zip, v.phone,
       v.n = 1 AND NOT EXISTS (SELECT 1 FROM public.addresses a WHERE a.user_id = me.id AND a.is_default),
       pg_temp.ago(v.d)
FROM (VALUES
  (1, 'Home',       '1904 Heron Creek Dr', NULL,        'Austin',       'TX', '78704', '512-555-0134', 190.0),
  (2, 'Work',       '600 Lakeshore Blvd',  'Suite 210', 'Austin',       'TX', '78701', '512-555-0178', 150.0),
  (3, 'Lake House', '88 Cypress Cove Rd',  NULL,        'Burnet',       'TX', '78611', '512-555-0156', 95.0),
  (4, 'Deer Lease', '4127 Ranch Road 12',  NULL,        'Dripping Springs', 'TX', '78620', NULL,       40.0)
) AS v(n, label, line1, line2, city, state, zip, phone, d)
CROSS JOIN (SELECT id FROM _who WHERE k = 'me') me
WHERE NOT EXISTS (SELECT 1 FROM public.addresses a WHERE a.id = pg_temp.sid(13, v.n))
  AND NOT EXISTS (SELECT 1 FROM public.addresses a WHERE a.user_id = me.id AND a.label = v.label)
  AND v.n <= 5 - (SELECT count(*) FROM public.addresses a WHERE a.user_id = me.id);

-- Cart: three listings still for sale, at today's price.
INSERT INTO public.cart_items (id, user_id, listing_id, price_at_add, added_at, added_from, quantity)
SELECT pg_temp.sid(14, v.n), me.id, l.id, l.price_cents, pg_temp.ago(v.d), 'listing_detail', 1
FROM (VALUES
  (1, 'b0000029-0000-4000-8000-000000000029', 0.2),
  (2, 'b0000040-0000-4000-8000-000000000040', 1.1),
  (3, 'b0000045-0000-4000-8000-000000000045', 2.6)
) AS v(n, listing_id, d)
JOIN public.listings l ON l.id = v.listing_id::uuid AND l.status = 'active' AND l.deleted_at IS NULL
CROSS JOIN (SELECT id FROM _who WHERE k = 'me') me
ON CONFLICT DO NOTHING;

INSERT INTO public.recently_viewed (id, user_id, listing_id, viewed_at)
SELECT pg_temp.sid(15, v.n), me.id, l.id, pg_temp.ago(v.d)
FROM (VALUES
  (1,  'b0000016-0000-4000-8000-000000000016', 0.02),
  (2,  'b0000018-0000-4000-8000-000000000018', 0.05),
  (3,  'b0000050-0000-4000-8000-000000000050', 0.3),
  (4,  'b0000055-0000-4000-8000-000000000055', 0.9),
  (5,  'a0000001-0000-4000-8000-000000000001', 1.4),
  (6,  'b0000043-0000-4000-8000-000000000043', 2.0),
  (7,  'b0000003-0000-4000-8000-000000000003', 2.8),
  (8,  'b0000021-0000-4000-8000-000000000021', 3.6),
  (9,  'b0000033-0000-4000-8000-000000000033', 4.9),
  (10, 'b0000008-0000-4000-8000-000000000008', 6.2)
) AS v(n, listing_id, d)
JOIN public.listings l ON l.id = v.listing_id::uuid
CROSS JOIN (SELECT id FROM _who WHERE k = 'me') me
ON CONFLICT DO NOTHING;

-- One blocked member, and the report the owner filed about them.
INSERT INTO public.member_blocks (id, blocker_id, blocked_id, created_at)
SELECT pg_temp.sid(17, 1), me.id, rex.id, pg_temp.ago(21)
FROM (SELECT id FROM _who WHERE k = 'me') me, (SELECT id FROM _who WHERE k = 'rex') rex
ON CONFLICT DO NOTHING;

INSERT INTO public.flags (id, reporter_id, target_type, target_id, reason, description, status, created_at)
SELECT pg_temp.sid(21, 1), me.id, 'member', rex.id, 'harassment',
       'Kept messaging lowball offers after being declined, then turned to insults.', 'pending', pg_temp.ago(21)
FROM (SELECT id FROM _who WHERE k = 'me') me, (SELECT id FROM _who WHERE k = 'rex') rex
ON CONFLICT DO NOTHING;

-- The buyer at checkout on the Penn Battle III (listing 18, status 'reserved'). The app holds for
-- ten minutes; six hours here, so the "On Hold" row can be seen. When it runs out the listing
-- reads as Active again, as a lapsed hold does.
INSERT INTO public.reservations (id, listing_id, reserved_by, reserved_until, created_at)
SELECT pg_temp.sid(22, 1), pg_temp.sid(1, 18), nora.id, now() + interval '6 hours', now()
FROM (SELECT id FROM _who WHERE k = 'nora') nora
WHERE EXISTS (SELECT 1 FROM public.listings l WHERE l.id = pg_temp.sid(1, 18) AND l.status = 'reserved')
ON CONFLICT DO NOTHING;

-- An open invitation to join Gulfside Salt Co. as a Contributor (the notification is in section 11).
INSERT INTO public.shop_invites (id, shop_id, email, role_id, token, status, invited_by, created_at, expires_at)
SELECT pg_temp.sid(23, 1), sh.id, u.email, '11111111-1111-1111-1111-111111111103', pg_temp.sid(23, 2),
       'pending', lucia.id, pg_temp.ago(2), pg_temp.ago(2) + interval '7 days'
FROM (SELECT id FROM _shop WHERE k = 'gulfside') sh,
     (SELECT id FROM _who WHERE k = 'lucia') lucia,
     auth.users u
WHERE u.id = '55555555-5555-5555-5555-555555555555'
  AND NOT EXISTS (SELECT 1 FROM public.shop_invites i
                  WHERE i.shop_id = sh.id AND i.email = u.email AND i.status = 'pending')
ON CONFLICT DO NOTHING;

-- Price drops on four of the owner's listings. Each listing above is inserted at its reduced
-- price, so the row is written directly; marked processed, so the cron emails nobody.
INSERT INTO public.price_drop_notifications (id, listing_id, old_price_cents, new_price_cents, processed, created_at)
SELECT pg_temp.sid(16, v.l), l.id, v.old_price, l.price_cents, true, pg_temp.ago(v.d)
FROM (VALUES (1, 18500, 3.0), (6, 3800, 6.0), (15, 70000, 4.0), (7, 2800, 16.0)) AS v(l, old_price, d)
JOIN public.listings l ON l.id = pg_temp.sid(1, v.l) AND l.price_cents < v.old_price
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 11. Notifications, as the app writes them: same types, titles, bodies, data and links
--     (src/features/notifications/CLAUDE.md lists every writer). Order notifications cover the
--     last 45 days; anything older than a week is read, like a notification whose offer was
--     answered.
-- ------------------------------------------------------------

-- The owner's sales: sold, arrived, released, reviewed.
INSERT INTO public.notifications (id, user_id, type, title, body, data, link, is_read, created_at)
SELECT e.id, o.seller_id, e.type, e.title, e.body, e.data, e.link, e.at < now() - interval '7 days', e.at
FROM public.orders o
JOIN public.listings l ON l.id = o.listing_id
JOIN _s s ON pg_temp.sid(3, s.n) = o.id
CROSS JOIN LATERAL (VALUES
  (pg_temp.sid(10, 1000 + s.n), 'item_sold', 'You Made a Sale',
   l.title || ' sold for ' || pg_temp.usd(o.amount_cents - o.shipping_cost_cents) || '. '
     || CASE WHEN o.fulfillment_method = 'pickup' THEN 'Arrange the pickup.' ELSE 'Ship it.' END,
   jsonb_build_object('order_id', o.id, 'listing_id', o.listing_id),
   '/dashboard/sales?orderId=' || o.id, o.created_at),
  (pg_temp.sid(10, 2000 + s.n), 'order_delivered', 'The Buyer Confirmed It Arrived',
   l.title || ': payment releases when they accept, or after the 3-day check.',
   jsonb_build_object('order_id', o.id),
   '/dashboard/sales?orderId=' || o.id,
   CASE WHEN o.fulfillment_method = 'shipping' THEN o.delivered_at END),
  (pg_temp.sid(10, 3000 + s.n), 'order_released', 'Payment Released',
   l.title || ': released from the hold. Sales shows when it’s paid out.',
   jsonb_build_object('order_id', o.id),
   '/dashboard/sales?orderId=' || o.id, o.released_at)
) AS e(id, type, title, body, data, link, at)
WHERE e.at IS NOT NULL AND o.created_at > now() - interval '45 days'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.notifications (id, user_id, type, title, body, data, link, is_read, created_at)
SELECT pg_temp.sid(10, 4000 + s.n), o.seller_id, 'review_received',
       'New ' || r.rating || '-star Review', r.listing_title,
       jsonb_build_object('order_id', o.id), '/member/' || m.slug || '#reviews',
       r.created_at < now() - interval '7 days', r.created_at
FROM public.reviews r
JOIN public.orders o ON o.id = r.order_id
JOIN _s s ON pg_temp.sid(3, s.n) = o.id
JOIN public.members m ON m.id = o.seller_id
WHERE r.id::text LIKE 'a1e8%' AND o.created_at > now() - interval '45 days'
ON CONFLICT (id) DO NOTHING;

-- The owner's purchases: shipped, complete.
INSERT INTO public.notifications (id, user_id, type, title, body, data, link, is_read, created_at)
SELECT e.id, o.buyer_id, e.type, e.title, e.body, jsonb_build_object('order_id', o.id),
       '/dashboard/orders?orderId=' || o.id, e.at < now() - interval '7 days', e.at
FROM public.orders o
JOIN public.listings l ON l.id = o.listing_id
JOIN _b b ON pg_temp.sid(4, b.n) = o.id
CROSS JOIN LATERAL (VALUES
  (pg_temp.sid(10, 5000 + b.n), 'order_shipped', 'Your Order Shipped',
   l.title || ' is on its way (' || o.carrier || ').', o.shipped_at),
  (pg_temp.sid(10, 6000 + b.n), 'order_released', 'Order Complete',
   l.title || ': the seller has been paid. You can leave a review.', o.released_at)
) AS e(id, type, title, body, at)
WHERE e.at IS NOT NULL AND o.created_at > now() - interval '45 days'
ON CONFLICT (id) DO NOTHING;

-- Price drops on what the owner saved, from the drops already recorded for those listings.
INSERT INTO public.notifications (id, user_id, type, title, body, data, link, is_read, created_at)
SELECT pg_temp.sid(10, 7000 + row_number() OVER (ORDER BY d.listing_id)), w.user_id, 'price_drop',
       'Price Drop: ' || pg_temp.usd(d.new_price_cents),
       l.title || ' was ' || pg_temp.usd(d.old_price_cents) || '.',
       jsonb_build_object('listing_id', d.listing_id), '/listing/' || d.listing_id,
       d.created_at < now() - interval '7 days', GREATEST(d.created_at, w.watched_at)
FROM public.watchers w
JOIN public.listings l ON l.id = w.listing_id
JOIN LATERAL (
  SELECT p.* FROM public.price_drop_notifications p
  WHERE p.listing_id = w.listing_id ORDER BY p.created_at DESC LIMIT 1
) d ON true
WHERE w.id::text LIKE 'a1e80011-0000-%'
  AND w.user_id = '55555555-5555-5555-5555-555555555555'
ON CONFLICT (id) DO NOTHING;

-- Offers, messages, problem reports, a pickup and the shop invitation. `t` is the conversation a
-- row links to; a row whose conversation was skipped in section 9 is skipped too.
CREATE TEMP TABLE _n (
  n int PRIMARY KEY, type text NOT NULL, title text NOT NULL, body text, t int, offer int,
  order_id uuid, extra jsonb, link text, d numeric NOT NULL, is_read boolean NOT NULL
) ON COMMIT DROP;

INSERT INTO _n VALUES
  -- Offers on the owner's listings (an answered one is read and says how it ended)
  (1,  'offer_received',  'Dana Rivers Offered $140.00',    '{listing}', 1, 1, NULL, NULL, NULL, 0.085, false),
  (2,  'offer_received',  'Kyle Holloway Offered $260.00',  '{listing}. Countered at $295.00.', 2, 2, NULL, NULL, NULL, 0.375, true),
  (3,  'offer_received',  'Tom Wysocki Offered $110.00',    '{listing}. Accepted at $110.00.', 3, 4, NULL, NULL, NULL, 0.25, true),
  (4,  'offer_received',  'Dev Okafor Offered $82.00',      '{listing}. Declined.', 4, 5, NULL, NULL, NULL, 3.0, true),
  (5,  'offer_received',  'Priya Nair Offered $230.00',     '{listing}. It expired unanswered.', 5, 6, NULL, NULL, NULL, 6.0, true),
  (6,  'offer_received',  'Kyle Holloway Offered $70.00',   '{listing}. Accepted at $70.00.', 6, 7, NULL, NULL, NULL, 29.6, true),
  (7,  'offer_received',  'Walt Greer Offered $250.00',     '{listing}. Sold to another buyer.', 7, 8, NULL, NULL, NULL, 5.4, true),
  -- Offers the owner made
  (8,  'offer_countered', 'Dev Okafor Countered at $255.00', '{listing}', 9, 11, NULL, NULL, NULL, 0.085, false),
  (9,  'offer_accepted',  'North Shore Rod Works Accepted $55.00',
       '{listing}. This price is good for 4 hours. The item is not held: if someone else buys it first, the offer ends.',
       10, 12, NULL, NULL, NULL, 0.03, false),
  (10, 'offer_declined',  'Kyle Holloway Declined $45.00',  '{listing}', 11, 13, NULL, NULL, NULL, 3.9, false),
  (11, 'offer_expired',   'Your Offer of $60.00 Expired',   '{listing}. It was not answered in time.', 12, 14, NULL, NULL, NULL, 7.0, true),
  -- New messages
  (12, 'new_message', 'Hank Brewer',    'Great. Would you ship to Arkansas, and is the screen free of scratches?', 13, NULL, NULL, NULL, NULL, 0.15, false),
  (13, 'new_message', 'Ben Tran',       'Is the seat the framed one or the molded one?', 14, NULL, NULL, NULL, NULL, 0.3, false),
  (14, 'new_message', 'Ben Tran',       'Also, could you meet in San Marcos on Saturday?', 14, NULL, NULL, NULL, NULL, 0.28, false),
  (15, 'new_message', 'Dev Okafor',     'The drive is included. I greased it this spring and it has maybe 40 hours on it.', 16, NULL, NULL, NULL, NULL, 1.9, false),
  (16, 'new_message', 'Sam Whitehorse', 'Got it, thank you. I’ll confirm when it lands.', 19, NULL, NULL, NULL, NULL, 3.1, false),
  (17, 'new_message', 'Priya Nair',     'Sorry, I missed the window. Would you still take $230?', 5, NULL, NULL, NULL, NULL, 0.6, false),
  (18, 'new_message', 'Kyle Holloway',  'Sorry about that. It was whole when I packed it. I’ll work with Nessi on the report.', 20, NULL, NULL, NULL, NULL, 8.5, true),
  (19, 'new_message', 'Mara Vance',     'We do. A dozen takes about two weeks. Send hook sizes and I’ll put a listing up for you.', 18, NULL, NULL, NULL, NULL, 11.8, true),
  -- Problem reports: one on a sale, one the owner filed
  (20, 'order_problem_reported', 'A Buyer Reported a Problem',
       'Not as Described: Zebco Omega Pro Spincast Reel. Your payment is on hold while we review it.',
       NULL, NULL, pg_temp.sid(3, 13), jsonb_build_object('dispute_id', pg_temp.sid(18, 1)),
       '/dashboard/sales?orderId=' || pg_temp.sid(3, 13), 5.5, false),
  (21, 'order_problem_received', 'We Got Your Report',
       'Ugly Stik GX2 7ft Medium Heavy Casting Rod: the seller''s payment is on hold while we look into it.',
       NULL, NULL, pg_temp.sid(4, 9), jsonb_build_object('dispute_id', pg_temp.sid(18, 2)),
       '/dashboard/orders?orderId=' || pg_temp.sid(4, 9), 8.9, true),
  -- The seller marked the owner's pickup order as picked up
  (22, 'order_picked_up', 'Marked as Picked Up',
       'Frabill Conservation Landing Net: you have 3 days to report a problem.',
       NULL, NULL, pg_temp.sid(4, 12), NULL, '/dashboard/orders?orderId=' || pg_temp.sid(4, 12), 1.2, false),
  -- An invitation to join a shop
  (23, 'shop_invite', 'Lucia Ortega Invited You to Join Gulfside Salt Co.', 'As Contributor.',
       NULL, NULL, NULL, NULL, '/invite/' || pg_temp.sid(23, 2), 2.0, false);

INSERT INTO public.notifications (id, user_id, type, title, body, data, link, is_read, created_at)
SELECT pg_temp.sid(10, v.n), '55555555-5555-5555-5555-555555555555', v.type, v.title,
       replace(v.body, '{listing}', COALESCE(l.title, 'a listing')),
       CASE
         WHEN v.offer IS NOT NULL THEN jsonb_build_object(
           'thread_id', pg_temp.sid(6, v.t), 'offer_id', pg_temp.sid(8, v.offer), 'listing_id', t.listing_id)
         WHEN v.t IS NOT NULL THEN jsonb_build_object('thread_id', pg_temp.sid(6, v.t))
         WHEN v.order_id IS NOT NULL THEN jsonb_build_object('order_id', v.order_id) || COALESCE(v.extra, '{}'::jsonb)
       END,
       COALESCE(v.link, '/dashboard/messages/' || pg_temp.sid(6, v.t)),
       v.is_read, pg_temp.ago(v.d)
FROM _n v
LEFT JOIN _t t ON t.n = v.t
LEFT JOIN public.listings l ON l.id = t.listing_id
WHERE v.t IS NULL OR t.n IS NOT NULL
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- 12. Put back each new listing's "last changed" date, then check the derived numbers against
--     the rows before committing
-- ------------------------------------------------------------

-- The dashboard lists a seller's listings newest change first. Triggers are paused for this one
-- statement (and only inside this transaction), because the updated_at trigger would stamp now().
SET LOCAL session_replication_role = replica;

UPDATE public.listings l
SET updated_at = n.updated_at
FROM _new_listings n
WHERE l.id = n.id;

SET LOCAL session_replication_role = origin;

DO $$
DECLARE
  owner uuid := '55555555-5555-5555-5555-555555555555';
  bad text;
BEGIN
  SELECT string_agg(l.title, '; ') INTO bad
  FROM public.listings l
  WHERE l.id::text LIKE 'a1e8%'
    AND l.watcher_count <> (SELECT count(*) FROM public.watchers w WHERE w.listing_id = l.id);
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'owner-dashboard.sql: watcher_count does not match the saves on: %', bad;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.members m
    WHERE m.id = owner
      AND (m.review_count <> (SELECT count(*) FROM public.reviews r
                              WHERE r.subject_type = 'member' AND r.subject_id = owner AND NOT r.is_hidden)
        OR m.average_rating IS DISTINCT FROM (SELECT round(avg(r.rating)::numeric, 2) FROM public.reviews r
                              WHERE r.subject_type = 'member' AND r.subject_id = owner AND NOT r.is_hidden))
  ) THEN
    RAISE EXCEPTION 'owner-dashboard.sql: the owner''s review count or average does not match the reviews';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id::text LIKE 'a1e8%' AND o.status = 'released' AND o.sale_counted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'owner-dashboard.sql: a released order was not counted as a sale';
  END IF;

  SELECT string_agg(l.title, '; ') INTO bad
  FROM public.listings l
  WHERE l.id::text LIKE 'a1e80001%' AND l.status IN ('active', 'reserved')
    AND ((SELECT count(*) FROM public.listing_photos p WHERE p.listing_id = l.id) < 2
      OR char_length(COALESCE(l.description, '')) < 20
      OR (l.shipping_paid_by IS NOT NULL AND COALESCE(l.weight_oz, 0) <= 0)
      OR (l.shipping_paid_by = 'buyer' AND COALESCE(l.shipping_price_cents, 0) < 1)
      OR (l.shipping_paid_by IS NULL AND NOT l.local_pickup));
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'owner-dashboard.sql: a live listing breaks the publishing rules: %', bad;
  END IF;
END
$$;

COMMIT;
