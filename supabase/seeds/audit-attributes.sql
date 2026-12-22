-- ============================================================
-- Gear attributes and local pickup for the audit seed. LOCAL ONLY, APPLIED BY HAND.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/audit-attributes.sql
--
-- Companion to supabase/seeds/audit-density.sql (apply that first) for audit findings M3 and M4,
-- after migration 20261201000500_listing_attributes_pickup.sql. It fills believable per-category
-- attributes (`listings.attributes`, schema in src/features/listings/config/attributes.ts) on the
-- seeded listings, and makes every seeded watercraft listing offer local pickup at its
-- city and state. The 17ft bass boat on its trailer and the two hard-shell kayaks become pickup
-- only.
--
-- Every value here is valid against the config: a listing page renders only what validates, and
-- the sell wizard would refuse anything else on the seller's next edit. Listings not named here
-- keep `{}` — sparse attributes are what a real marketplace looks like.
--
-- Safe to apply twice: plain UPDATEs by fixed id. One transaction, so a failure leaves nothing.
-- It refuses to run anywhere but a database already holding the audit density seed.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test')
     OR NOT EXISTS (SELECT 1 FROM public.listings WHERE id = 'b0000055-0000-4000-8000-000000000055') THEN
    RAISE EXCEPTION 'audit-attributes.sql is local only: apply supabase/seed.sql and supabase/seeds/audit-density.sql first';
  END IF;
END
$$;

UPDATE public.listings AS l
SET attributes = v.attributes::jsonb
FROM (VALUES
  -- Rods
  ('b0000001-0000-4000-8000-000000000001', '{"rod_type":"Spinning","length_ft":7,"power":"Medium","action":"Fast","pieces":1}'),
  ('b0000002-0000-4000-8000-000000000002', '{"rod_type":"Spinning","length_ft":6.5,"power":"Medium","action":"Moderate","pieces":2}'),
  ('b0000003-0000-4000-8000-000000000003', '{"rod_type":"Casting","length_ft":7.08,"power":"Medium Heavy","action":"Fast","pieces":1}'),
  ('b0000004-0000-4000-8000-000000000004', '{"rod_type":"Spinning","length_ft":7,"power":"Medium Light","action":"Moderate Fast","pieces":2}'),
  ('b0000005-0000-4000-8000-000000000005', '{"rod_type":"Spinning","length_ft":10.5,"power":"Light","action":"Moderate Fast","pieces":2}'),
  ('b0000006-0000-4000-8000-000000000006', '{"rod_type":"Fly","length_ft":9,"power":"Medium","action":"Moderate Fast","pieces":4}'),
  ('b0000007-0000-4000-8000-000000000007', '{"rod_type":"Spinning","length_ft":5.5,"power":"Medium","action":"Moderate","pieces":2}'),
  ('b0000008-0000-4000-8000-000000000008', '{"rod_type":"Trolling","length_ft":6,"power":"Heavy","action":"Moderate","pieces":1}'),
  ('b0000009-0000-4000-8000-000000000009', '{"rod_type":"Casting","length_ft":8.5,"power":"Medium Heavy","action":"Moderate Fast","pieces":2}'),
  ('b0000062-0000-4000-8000-000000000062', '{"rod_type":"Fly","length_ft":9,"power":"Medium","action":"Fast","pieces":4}'),
  ('a0000002-0000-4000-8000-000000000002', '{"rod_type":"Fly","length_ft":9,"action":"Moderate Fast","pieces":4}'),
  ('a0000009-0000-4000-8000-000000000009', '{"rod_type":"Spinning","length_ft":6.5,"power":"Medium Light"}'),
  -- Reels
  ('b0000010-0000-4000-8000-000000000010', '{"reel_type":"Spinning","size":"3000","hand":"Switchable","gear_ratio":"6.2:1","max_drag_lb":15}'),
  ('b0000011-0000-4000-8000-000000000011', '{"reel_type":"Spinning","size":"2500","hand":"Switchable","gear_ratio":"5.3:1","max_drag_lb":11}'),
  ('b0000012-0000-4000-8000-000000000012', '{"reel_type":"Spinning","size":"300","hand":"Switchable","gear_ratio":"3.6:1"}'),
  ('b0000013-0000-4000-8000-000000000013', '{"reel_type":"Baitcasting","size":"150","hand":"Right hand","gear_ratio":"7.4:1","max_drag_lb":11}'),
  ('b0000014-0000-4000-8000-000000000014', '{"reel_type":"Fly","size":"4/5 wt","hand":"Switchable"}'),
  ('b0000016-0000-4000-8000-000000000016', '{"reel_type":"Fly","size":"5/6 wt","hand":"Left hand","max_drag_lb":9}'),
  ('b0000017-0000-4000-8000-000000000017', '{"reel_type":"Spinning","size":"30","hand":"Switchable","gear_ratio":"5.2:1"}'),
  ('b0000018-0000-4000-8000-000000000018', '{"reel_type":"Conventional","size":"30","hand":"Right hand","gear_ratio":"3.1:1","max_drag_lb":45}'),
  ('b0000061-0000-4000-8000-000000000061', '{"reel_type":"Spinning","size":"2500","hand":"Switchable","gear_ratio":"6.0:1","max_drag_lb":20}'),
  ('b0000070-0000-4000-8000-000000000070', '{"reel_type":"Baitcasting","size":"5000","hand":"Right hand","gear_ratio":"5.3:1"}'),
  ('a0000001-0000-4000-8000-000000000001', '{"reel_type":"Spinning","size":"2500","hand":"Switchable"}'),
  ('a0000006-0000-4000-8000-000000000006', '{"reel_type":"Baitcasting","hand":"Right hand","gear_ratio":"7.3:1"}'),
  ('a0000008-0000-4000-8000-000000000008', '{"reel_type":"Fly","size":"5/6 wt","hand":"Switchable"}'),
  -- Lures
  ('b0000019-0000-4000-8000-000000000019', '{"lure_type":"Inline spinner","weight_oz":0.14,"color":"Silver","count":1}'),
  ('b0000020-0000-4000-8000-000000000020', '{"lure_type":"Spoon","count":11}'),
  ('b0000021-0000-4000-8000-000000000021', '{"lure_type":"Jerkbait","length_in":4.33,"weight_oz":0.5,"color":"Ghost minnow / French pearl","count":2}'),
  ('b0000022-0000-4000-8000-000000000022', '{"lure_type":"Swimbait","length_in":5,"color":"Perch","count":4}'),
  ('b0000023-0000-4000-8000-000000000023', '{"lure_type":"Crankbait","length_in":2.75,"color":"Firetiger","count":1}'),
  ('b0000024-0000-4000-8000-000000000024', '{"lure_type":"Topwater","count":6}'),
  ('b0000025-0000-4000-8000-000000000025', '{"lure_type":"Crankbait","weight_oz":0.5,"color":"Chrome blue","count":1}'),
  ('b0000063-0000-4000-8000-000000000063', '{"lure_type":"Jig","weight_oz":0.5,"count":20}'),
  ('a0000005-0000-4000-8000-000000000005', '{"lure_type":"Crankbait","length_in":3.5,"count":8}'),
  -- Flies
  ('b0000027-0000-4000-8000-000000000027', '{"fly_type":"Dry","pattern":"Parachute Adams","hook_size":"#14","count":12}'),
  ('b0000028-0000-4000-8000-000000000028', '{"fly_type":"Nymph","count":80}'),
  ('b0000029-0000-4000-8000-000000000029', '{"fly_type":"Dry","pattern":"Stimulator","hook_size":"#12","count":6}'),
  ('b0000030-0000-4000-8000-000000000030', '{"fly_type":"Streamer","pattern":"Intruder","count":6}'),
  ('b0000031-0000-4000-8000-000000000031', '{"fly_type":"Dry","count":30}'),
  ('b0000032-0000-4000-8000-000000000032', '{"fly_type":"Streamer","pattern":"Articulated streamer","hook_size":"#2","count":8}'),
  ('b0000064-0000-4000-8000-000000000064', '{"fly_type":"Nymph","pattern":"Perdigon","hook_size":"#16","count":24}'),
  ('a0000003-0000-4000-8000-000000000003', '{"fly_type":"Streamer","count":12}'),
  -- Tackle
  ('b0000033-0000-4000-8000-000000000033', '{"tackle_type":"Tackle box or bag","size":"3700","count":4}'),
  ('b0000034-0000-4000-8000-000000000034', '{"tackle_type":"Tackle box or bag"}'),
  ('b0000035-0000-4000-8000-000000000035', '{"tackle_type":"Landing net","size":"Mid-length"}'),
  ('b0000036-0000-4000-8000-000000000036', '{"tackle_type":"Terminal tackle","count":60}'),
  ('b0000037-0000-4000-8000-000000000037', '{"tackle_type":"Landing net"}'),
  ('b0000038-0000-4000-8000-000000000038', '{"tackle_type":"Landing net","size":"6 ft cast net"}'),
  ('b0000067-0000-4000-8000-000000000067', '{"tackle_type":"Tackle box or bag","size":"3600","count":4}'),
  -- Line
  ('b0000039-0000-4000-8000-000000000039', '{"line_type":"Fly line","length_yd":90,"color":"Optic green"}'),
  ('b0000040-0000-4000-8000-000000000040', '{"line_type":"Braid","test_lb":30,"length_yd":300,"color":"Moss green"}'),
  ('b0000041-0000-4000-8000-000000000041', '{"line_type":"Fly line","length_yd":23}'),
  ('b0000042-0000-4000-8000-000000000042', '{"line_type":"Leader or tippet","test_lb":12,"length_yd":25,"color":"Clear"}'),
  ('b0000069-0000-4000-8000-000000000069', '{"line_type":"Fly line","length_yd":90,"color":"Melon"}'),
  -- Apparel
  ('b0000043-0000-4000-8000-000000000043', '{"apparel_type":"Waders","size":"MK","fit":"Men''s"}'),
  ('b0000044-0000-4000-8000-000000000044', '{"apparel_type":"Jacket","size":"M","fit":"Men''s","color":"Forge gray"}'),
  ('b0000045-0000-4000-8000-000000000045', '{"apparel_type":"Hat","size":"One size","fit":"Unisex","color":"Gray and black"}'),
  ('b0000046-0000-4000-8000-000000000046', '{"apparel_type":"Waders","size":"10","fit":"Men''s"}'),
  ('b0000047-0000-4000-8000-000000000047', '{"apparel_type":"Vest or pack","size":"L","fit":"Unisex"}'),
  ('b0000048-0000-4000-8000-000000000048', '{"apparel_type":"Shirt","size":"L","fit":"Unisex","color":"Sea glass"}'),
  ('b0000065-0000-4000-8000-000000000065', '{"apparel_type":"Wading boots","size":"11","fit":"Men''s"}'),
  ('a0000004-0000-4000-8000-000000000004', '{"apparel_type":"Waders","size":"L","fit":"Men''s"}'),
  -- Electronics
  ('b0000049-0000-4000-8000-000000000049', '{"device_type":"Chartplotter combo","screen_in":9,"transducer_included":"Yes","model_year":2022}'),
  ('b0000050-0000-4000-8000-000000000050', '{"device_type":"Chartplotter combo","screen_in":10.1,"transducer_included":"Yes","model_year":2021}'),
  ('b0000051-0000-4000-8000-000000000051', '{"device_type":"Fish finder","transducer_included":"Yes"}'),
  ('b0000053-0000-4000-8000-000000000053', '{"device_type":"Fish finder","screen_in":5,"transducer_included":"No"}'),
  ('b0000066-0000-4000-8000-000000000066', '{"device_type":"Chartplotter combo","screen_in":7,"transducer_included":"Yes","model_year":2023}'),
  ('a0000007-0000-4000-8000-000000000007', '{"device_type":"Fish finder","screen_in":5,"transducer_included":"Yes"}'),
  -- Watercraft
  ('b0000054-0000-4000-8000-000000000054', '{"watercraft_type":"Bass boat","length_ft":17,"propulsion":"Gas outboard","capacity_lb":1000,"trailer_included":"Yes"}'),
  ('b0000055-0000-4000-8000-000000000055', '{"watercraft_type":"Kayak","length_ft":12,"propulsion":"Pedal drive","capacity_lb":500,"trailer_included":"No"}'),
  ('b0000056-0000-4000-8000-000000000056', '{"watercraft_type":"Kayak","length_ft":10,"propulsion":"Paddle","capacity_lb":325,"trailer_included":"No"}'),
  ('b0000057-0000-4000-8000-000000000057', '{"watercraft_type":"Float tube","propulsion":"Paddle","capacity_lb":250}'),
  ('b0000068-0000-4000-8000-000000000068', '{"watercraft_type":"Jon boat","length_ft":12,"propulsion":"Oars","capacity_lb":470,"trailer_included":"No"}')
) AS v(id, attributes)
WHERE l.id = v.id::uuid;

-- Every seeded watercraft listing offers local pickup at its city and state (audit M4).
UPDATE public.listings
SET local_pickup = true
WHERE category = 'watercraft'
  AND (id::text LIKE 'b00000%' OR id::text LIKE 'a00000%');

-- A 17ft boat on its trailer does not ship: pickup only. Nor do the two hard-shell kayaks: the
-- density seed lists them as buyer-paid shipping with no price, which the app refuses to publish
-- ("Add what the buyer pays for shipping") and refuses at checkout. Pickup only is also what a
-- seller of a 10 or 12 foot kayak would choose.
UPDATE public.listings
SET shipping_paid_by = NULL,
    shipping_price_cents = NULL
WHERE id IN (
  'b0000054-0000-4000-8000-000000000054',
  'b0000055-0000-4000-8000-000000000055',
  'b0000056-0000-4000-8000-000000000056'
);

COMMIT;
