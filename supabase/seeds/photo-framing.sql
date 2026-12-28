-- ============================================================
-- Photo framing for the seeded listings. LOCAL ONLY, after every other seed.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/photo-framing.sql
--
-- `pnpm demo:reset` applies it last. A listing photo is shown in frames of several shapes: a square
-- card and thumbnail everywhere, a 5:4 gallery stage on a desktop, 4:3 storefront tiles, and a
-- strip as wide as 2.7:1 on a storefront with no banner. Wherever the frame is a different shape
-- from the photograph, part of it is cut off, around the photo's focal point
-- (`listing_photos.focal_x` / `focal_y`, migration 20261228000200; percent from the left and the
-- top, default 50 / 50, the center). The seeded photographs are stock photos with the gear
-- wherever the photographer put it, so a centered cut halved a trolling reel and lost the hooks
-- of a lure. This file sets the focal point of each seeded photograph whose subject is not in
-- the middle. Every value was chosen by looking at the photo in each frame shape, not computed.
--
-- A focal point belongs to the photograph, so the table is keyed by image URL and applies to
-- every listing that shows that photo. A photo the table does not name keeps 50 / 50, which is
-- right for it: its subject is centered, or it is already a square crop (`h=1200` in its URL).
-- The trigger from the migration copies each first photo's point to its listing
-- (`cover_focal_x` / `cover_focal_y`); the last statement does the same for the seeded listings
-- that have a cover and no photo rows (the sold listings in journey-states.sql).
--
-- Adding a seeded photo? Look at it in a square, in 4:3 and in a 2.7:1 strip. If the subject is
-- cut in any of them, add its URL here with the point at the middle of the subject. Rules for
-- seeded images: the "Cropping and positioning" section of the root AGENTS.md.
--
-- Safe to apply twice: plain UPDATEs that only write a value that differs. One transaction. It
-- touches nothing but focal points, and only on rows whose URL is one of the seed set's.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test') THEN
    RAISE EXCEPTION 'photo-framing.sql is local only: supabase/seed.sql has not been applied to this database';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'listing_photos' AND column_name = 'focal_x'
  ) THEN
    RAISE EXCEPTION 'photo-framing.sql needs migration 20261228000200_listing_photo_focal_point.sql';
  END IF;
END
$$;

CREATE TEMP TABLE seed_photo_framing (image_url text PRIMARY KEY, focal_x smallint, focal_y smallint)
  ON COMMIT DROP;

INSERT INTO seed_photo_framing (image_url, focal_x, focal_y) VALUES
  ('https://images.unsplash.com/photo-1764549045790-f40e61a8edc4?w=1200&q=75&fm=jpg&fit=crop', 20, 55), -- Okuma Celilo 8ft6 salmon/steelhead: the reel and hands are at the left edge
  ('https://images.unsplash.com/photo-1636404052981-a107622e09e0?w=1200&q=75&fm=jpg&fit=crop', 42, 70), -- Orvis Clearwater 9ft 5wt
  ('https://images.unsplash.com/photo-1676396096916-4d1849f66e45?w=1200&q=75&fm=jpg&fit=crop', 45, 50), -- G. Loomis NRX+ 852C jig and worm rod
  ('https://images.unsplash.com/photo-1529230117010-b6c436154f25?w=1200&q=75&fm=jpg&fit=crop', 60, 52), -- St. Croix Avid 7ft MF spinning rod: the reel, for the wide storefront tile
  ('https://images.unsplash.com/photo-1763047254772-d84e8c3fa346?w=1200&q=75&fm=jpg&fit=crop', 45, 55), -- Custom 10ft6 steelhead float rod, rebuilt: the reel, for the wide storefront tile
  ('https://images.unsplash.com/photo-1537872384762-e785271d14f8?w=1200&q=75&fm=jpg&fit=crop', 15, 48), -- Six-rod offshore trolling set with holders: the gold trolling reel sits in the left third; a centered square cut it in half
  ('https://images.unsplash.com/photo-1541742425281-c1d3fc8aff96?w=1200&q=75&fm=jpg&fit=crop', 45, 55), -- G. Loomis NRX+ 852C jig and worm rod
  ('https://images.unsplash.com/photo-1761303506065-872086753a0c?w=1200&q=75&fm=jpg&fit=crop', 50, 60), -- Six-rod offshore trolling set with holders
  ('https://images.unsplash.com/photo-1771056511594-05e25e299812?w=1200&q=75&fm=jpg&fit=crop', 40, 55), -- Fenwick Eagle 7ft, tip guide replaced
  ('https://images.unsplash.com/photo-1613742518061-7b65f85ec418?w=1200&q=75&fm=jpg&fit=crop', 75, 35), -- Custom 10ft6 steelhead float rod, rebuilt: the hands and reel are top right
  ('https://images.unsplash.com/photo-1759259639638-0202c16b9458?w=1200&q=75&fm=jpg&fit=crop', 50, 62), -- St. Croix Avid 7ft MF spinning rod
  ('https://images.unsplash.com/photo-1624218656926-da680b8127c9?w=1200&q=75&fm=jpg&fit=crop', 55, 75), -- Zebco 33 combo, needs a new tip: the reel sits low in a tall photo
  ('https://images.unsplash.com/photo-1657071825728-390f4dad9b31?w=1200&q=75&fm=jpg&fit=crop', 30, 60), -- Orvis Clearwater 9ft 5wt: the reel is in the lower left
  ('https://images.unsplash.com/photo-1601776945824-880c978dd931?w=1200&q=75&fm=jpg&fit=crop', 65, 60), -- Temple Fork Outfitters Pro II 9ft 5wt: the lure hangs right of center
  ('https://images.unsplash.com/photo-1687143011322-67bcdb248d65?w=1200&q=75&fm=jpg&fit=crop', 57, 55), -- Penn Battle III 3000
  ('https://images.unsplash.com/photo-1716984313065-977c85f8cdb2?w=1200&q=75&fm=jpg&fit=crop', 42, 58), -- Penn International 30 two-speed
  ('https://images.unsplash.com/photo-1729362337858-49794cc5aa22?w=1200&q=75&fm=jpg&fit=crop', 32, 48), -- Vintage Garcia Mitchell 300 spinning reel,: the reel and hand are at the left
  ('https://images.unsplash.com/photo-1588623421822-cfe216893703?w=1200&q=75&fm=jpg&fit=crop', 45, 58), -- Pflueger President 30
  ('https://images.unsplash.com/photo-1452109436269-d410ed332571?w=1200&q=75&fm=jpg&fit=crop', 70, 58), -- Orvis Battenkill III click-pawl: the reel is right of center
  ('https://images.unsplash.com/photo-1650081484358-b338642813c0?w=1200&q=75&fm=jpg&fit=crop', 57, 50), -- Penn Battle III 3000
  ('https://images.unsplash.com/photo-1505850557988-b858c0aec076?w=1200&q=75&fm=jpg&fit=crop', 48, 45), -- Penn International 30 two-speed
  ('https://images.unsplash.com/photo-1656331590861-af0568640836?w=1200&q=75&fm=jpg&fit=crop', 52, 55), -- Box of three parts reels
  ('https://images.unsplash.com/photo-1684495598276-453d74f4d96f?w=1200&q=75&fm=jpg&fit=crop', 56, 52), -- Vintage Garcia Mitchell 300 spinning reel,
  ('https://images.unsplash.com/photo-1583249598754-b7a2f59651fb?w=1200&q=75&fm=jpg&fit=crop', 50, 48), -- Abu Garcia Revo SX, spare spool
  ('https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop', 43, 55), -- Redington Behemoth 5/6
  ('https://images.unsplash.com/photo-1532985686121-69cd16c17471?w=1200&q=75&fm=jpg&fit=crop', 50, 47), -- Penn International 30 two-speed
  ('https://images.unsplash.com/photo-1566014727723-20aa739a7b11?w=1200&q=75&fm=jpg&fit=crop', 30, 55), -- Orvis Battenkill III click-pawl: the reel is left of center
  ('https://images.unsplash.com/photo-1605064931297-f1ea6b59b654?w=1200&q=75&fm=jpg&fit=crop', 48, 45), -- Shimano Stradic CI4+ 2500
  ('https://images.unsplash.com/photo-1535036997436-f088d7774803?w=1200&q=75&fm=jpg&fit=crop', 45, 58), -- Penn International 30 two-speed
  ('https://images.unsplash.com/photo-1593442998882-7cb49031174b?w=1200&q=75&fm=jpg&fit=crop', 52, 50), -- Shimano Stradic CI4+ 2500
  ('https://images.unsplash.com/photo-1604417429445-2ef33ea36574?w=1200&q=75&fm=jpg&fit=crop', 62, 50), -- Topwater plug collection (6): the lure runs right of center; the hooks were cut off (Topwater plug collection
  ('https://images.unsplash.com/photo-1695189545827-43ca5dc1629f?w=1200&q=75&fm=jpg&fit=crop', 58, 55), -- Megabass Vision 110 jerkbait, two colors
  ('https://images.unsplash.com/photo-1762110745505-68a0a9a10d68?w=1200&q=75&fm=jpg&fit=crop', 40, 50), -- Crankbait with teeth marks
  ('https://images.unsplash.com/photo-1762110749192-8d936cf59911?w=1200&q=75&fm=jpg&fit=crop', 50, 65), -- Soft swimbaits, perch pattern (4): keeps the tail of a long bait
  ('https://images.unsplash.com/photo-1762110751033-882a1ecc63ea?w=1200&q=75&fm=jpg&fit=crop', 55, 45), -- Soft swimbaits, perch pattern (4)
  ('https://images.unsplash.com/photo-1570353825353-5daea21cdc4d?w=1200&q=75&fm=jpg&fit=crop', 45, 50), -- Mepps Aglia #2, silver
  ('https://images.unsplash.com/photo-1707059833911-8a3ab7b396ec?w=1200&q=75&fm=jpg&fit=crop', 48, 52), -- Megabass Vision 110 jerkbait, two colors
  ('https://images.unsplash.com/photo-1600544141525-047f56e42f79?w=1200&q=75&fm=jpg&fit=crop', 50, 48), -- Loaded fly box, 80 nymphs and dries
  ('https://images.unsplash.com/photo-1687873560542-c89c0605ef44?w=1200&q=75&fm=jpg&fit=crop', 50, 60), -- Stimulators, half dozen, fished once
  ('https://images.unsplash.com/photo-1750944730385-c99159c4baee?w=1200&q=75&fm=jpg&fit=crop', 55, 50), -- Box of hand-tied streamers (12): (Box of hand-tied streamers
  ('https://images.unsplash.com/photo-1590003789453-9bec53d5d499?w=1200&q=75&fm=jpg&fit=crop', 45, 50), -- Stimulators, half dozen, fished once
  ('https://images.unsplash.com/photo-1611954838324-90796cec6278?w=1200&q=75&fm=jpg&fit=crop', 55, 45), -- Hand-tied articulated streamers, big water
  ('https://images.unsplash.com/photo-1618323915383-3512a81165e9?w=1200&q=75&fm=jpg&fit=crop', 60, 55), -- Box of hand-tied streamers (12): (Box of hand-tied streamers
  ('https://images.unsplash.com/photo-1689709112699-779cbf0eb1f5?w=1200&q=75&fm=jpg&fit=crop', 50, 55), -- Fishpond Nomad mid-length net
  ('https://images.unsplash.com/photo-1611110176776-ea2a9ba5d376?w=1200&q=75&fm=jpg&fit=crop', 58, 55), -- Vintage steel tackle box, loaded
  ('https://images.unsplash.com/photo-1612456534843-0f299dd61684?w=1200&q=75&fm=jpg&fit=crop', 35, 50), -- Wooden landing net, hand laced: the net is at the left
  ('https://images.unsplash.com/photo-1783464553837-c6829805772d?w=1200&q=75&fm=jpg&fit=crop', 48, 45), -- Plano 3700 boxes, set of four with terminal
  ('https://images.unsplash.com/photo-1527906006592-285d9a58ef10?w=1200&q=75&fm=jpg&fit=crop', 53, 58), -- Simms Freestone waders, size L
  ('https://images.unsplash.com/photo-1695187101014-d34735a4a951?w=1200&q=75&fm=jpg&fit=crop', 40, 30), -- Sun hoodie, UPF 50, size L: keeps the hood and face in a tall photo
  ('https://images.unsplash.com/photo-1646316147205-621c91bfae62?w=1200&q=75&fm=jpg&fit=crop', 22, 45), -- Chest waders with boots attached, size 10: the wader is standing at the left
  ('https://images.unsplash.com/photo-1611954268683-6a7fab18afdf?w=1200&q=75&fm=jpg&fit=crop', 50, 52), -- Simms G3 Guide waders, size MK
  ('https://images.unsplash.com/photo-1634540391897-f7929a7674ba?w=1200&q=75&fm=jpg&fit=crop', 50, 40), -- Fishing vest, loaded pockets: keeps the cap in a tall photo
  ('https://images.unsplash.com/photo-1695189465737-8823832b0f97?w=1200&q=75&fm=jpg&fit=crop', 47, 50), -- Trucker hat, gray and black
  ('https://images.unsplash.com/photo-1661348581998-8def028c2509?w=1200&q=75&fm=jpg&fit=crop', 45, 52), -- Korkers wading boots, size 11
  ('https://images.unsplash.com/photo-1597957722301-dc702c4e91ec?w=1200&q=75&fm=jpg&fit=crop', 40, 58), -- Simms Freestone waders, size L
  ('https://images.unsplash.com/photo-1505852959938-8193566b2f8e?w=1200&q=75&fm=jpg&fit=crop', 40, 50), -- Patagonia wading jacket, size M
  ('https://images.unsplash.com/photo-1516894039413-0ee3187dbd9d?w=1200&q=75&fm=jpg&fit=crop', 40, 62), -- Humminbird Helix 10 MEGA SI+ G4N
  ('https://images.unsplash.com/photo-1764182160030-f274751838a3?w=1200&q=75&fm=jpg&fit=crop', 62, 75), -- Portable flasher for ice fishing
  ('https://images.unsplash.com/photo-1695035279245-db61bd599d0b?w=1200&q=75&fm=jpg&fit=crop', 50, 45), -- Lowrance Hook Reveal 5
  ('https://images.unsplash.com/photo-1761197379839-b5759e0146a0?w=1200&q=75&fm=jpg&fit=crop', 35, 55), -- Lowrance Hook Reveal 5
  ('https://images.unsplash.com/photo-1783459221893-716af41484ff?w=1200&q=75&fm=jpg&fit=crop', 50, 72), -- 17ft aluminum bass boat, 60hp four-stroke,: the boat sits low in the frame
  ('https://images.unsplash.com/photo-1595951294141-329602bb14fd?w=1200&q=75&fm=jpg&fit=crop', 55, 65), -- Old Town Sportsman 120 PDL pedal kayak
  ('https://images.unsplash.com/photo-1762654514822-74b2d444814a?w=1200&q=75&fm=jpg&fit=crop', 52, 55), -- Float tube with fins and pump
  ('https://images.unsplash.com/photo-1763653731663-f18a228ca9c6?w=1200&q=75&fm=jpg&fit=crop', 65, 50), -- 17ft aluminum bass boat, 60hp four-stroke,: the kayak sits right of center
  ('https://images.unsplash.com/photo-1762655889164-a8c60705d314?w=1200&q=75&fm=jpg&fit=crop', 48, 62), -- Sit-on-top fishing kayak, 10ft, with paddle
  ('https://images.unsplash.com/photo-1606370889351-6ee4e339312d?w=1200&q=75&fm=jpg&fit=crop', 45, 75), -- Old Town Sportsman 120 PDL pedal kayak: the kayak sits low in the frame
  ('https://images.unsplash.com/photo-1632862316541-0b75b0126544?w=1200&q=75&fm=jpg&fit=crop', 48, 60), -- Fishing books, lot of five
  ('https://images.unsplash.com/photo-1503145854865-b4fb2ab87e1b?w=1200&q=75&fm=jpg&fit=crop', 48, 50), -- Minnow trap and bait bucket set
  ('https://images.unsplash.com/photo-1576725198547-2ce386c431fd?w=1200&q=75&fm=jpg&fit=crop', 48, 35); -- Garmin Echomap UHD 93sv with transducer: the two head units are in the upper half

UPDATE public.listing_photos p
SET focal_x = f.focal_x, focal_y = f.focal_y
FROM seed_photo_framing f
WHERE p.image_url = f.image_url
  AND (p.focal_x, p.focal_y) IS DISTINCT FROM (f.focal_x, f.focal_y);

-- Seeded listings with a cover and no photo rows: nothing for the trigger to copy from.
UPDATE public.listings l
SET cover_focal_x = f.focal_x, cover_focal_y = f.focal_y
FROM seed_photo_framing f
WHERE l.cover_photo_url = f.image_url
  AND NOT EXISTS (SELECT 1 FROM public.listing_photos p WHERE p.listing_id = l.id)
  AND (l.cover_focal_x, l.cover_focal_y) IS DISTINCT FROM (f.focal_x, f.focal_y);

COMMIT;
