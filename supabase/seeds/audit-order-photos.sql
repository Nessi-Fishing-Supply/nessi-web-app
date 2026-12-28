-- ============================================================
-- Photos for the archived listings behind older orders. LOCAL ONLY, APPLIED BY HAND, after
-- audit-reviews.sql.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/audit-order-photos.sql
--
-- Why: the buyer's order list showed a photo placeholder on every older order. The order rows
-- and the code were right — the embed reads the ordered listing's `cover_photo_url`, and RLS lets
-- an order's parties read an archived listing (20261201000700) — but audit-reviews.sql created
-- the archived sales (c0000000-…) without a single photo, so there was nothing to show. A real
-- seller does not sell gear with no photo. This gives each one a photo that shows the kind of
-- item its title names (the `chosen` table below, picked by hand; a same-category seeded cover
-- for any listing the table does not name), as both `cover_photo_url` and one `listing_photos`
-- row, so the order list, the order page and the archived listing agree.
--
-- A listing that truly has no photo keeps the placeholder; this touches only the c0000000-…
-- seed listings, and only while they still have no photo at all.
--
-- Safe to apply twice. One transaction.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'dana@nessi.test')
     OR NOT EXISTS (SELECT 1 FROM public.listings WHERE id = 'c0000000-0000-4000-8000-000000000013') THEN
    RAISE EXCEPTION 'audit-order-photos.sql is local only: apply audit-density.sql and audit-reviews.sql first';
  END IF;
END
$$;

WITH bare AS (
  SELECT l.id, l.category,
         row_number() OVER (PARTITION BY l.category ORDER BY l.id) AS n
  FROM public.listings l
  WHERE l.id::text LIKE 'c0000000-%'
    AND l.cover_photo_url IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.listing_photos p WHERE p.listing_id = l.id)
),
donors AS (
  SELECT d.category, d.cover_photo_url,
         row_number() OVER (PARTITION BY d.category ORDER BY d.id) AS n,
         count(*) OVER (PARTITION BY d.category) AS total
  FROM public.listings d
  WHERE d.id::text LIKE 'b0000%'
    AND d.cover_photo_url IS NOT NULL
),
-- Chosen by hand on 2026-12-28, each one looked at: a photo already in the seed set that shows
-- the kind of item the title names. The rule above (a same-category donor by position) put a
-- landing net on a popping-cork listing and a Plano tray on a sling pack. It stays as the
-- fallback for an archived seed listing this table does not name.
chosen(listing_id, image_url) AS (VALUES
  ('c0000000-0000-4000-8000-000000000013', 'https://images.unsplash.com/photo-1611954268683-6a7fab18afdf?w=1200&q=75&fm=jpg&fit=crop'), -- an angler wading in a jacket
  ('c0000000-0000-4000-8000-000000000014', 'https://images.unsplash.com/photo-1600544141525-047f56e42f79?w=1200&q=75&fm=jpg&fit=crop'), -- a loaded fly box
  ('c0000000-0000-4000-8000-000000000015', 'https://images.unsplash.com/photo-1636404052981-a107622e09e0?w=1200&q=75&fm=jpg&fit=crop'), -- a fly rod and reel on a rock
  ('c0000000-0000-4000-8000-000000000016', 'https://images.unsplash.com/photo-1566014727723-20aa739a7b11?w=1200&q=75&fm=jpg&fit=crop'), -- a fly reel
  ('c0000000-0000-4000-8000-000000000017', 'https://images.unsplash.com/photo-1506098920664-bd27e1edfe6a?w=1200&q=75&fm=jpg&fit=crop'), -- an open fly box
  ('c0000000-0000-4000-8000-000000000018', 'https://images.unsplash.com/photo-1505852959938-8193566b2f8e?w=1200&q=75&fm=jpg&fit=crop'), -- an angler from behind, wearing a sling pack
  ('c0000000-0000-4000-8000-000000000019', 'https://images.unsplash.com/photo-1649260664200-d92b3ad50a49?w=1200&q=75&fm=jpg&fit=crop'), -- a fly reel spooled with line
  ('c0000000-0000-4000-8000-000000000020', 'https://images.unsplash.com/photo-1657071825728-390f4dad9b31?w=1200&q=75&fm=jpg&fit=crop'), -- a fly rod and reel by a stream
  ('c0000000-0000-4000-8000-000000000021', 'https://images.unsplash.com/photo-1762110749192-8d936cf59911?w=1200&q=75&fm=jpg&fit=crop'), -- a soft plastic bait
  ('c0000000-0000-4000-8000-000000000022', 'https://images.unsplash.com/photo-1684495598276-453d74f4d96f?w=1200&q=75&fm=jpg&fit=crop'), -- a baitcaster on its rod
  ('c0000000-0000-4000-8000-000000000023', 'https://images.unsplash.com/photo-1624218656926-da680b8127c9?w=1200&q=75&fm=jpg&fit=crop'), -- a spinning combo
  ('c0000000-0000-4000-8000-000000000024', 'https://images.unsplash.com/photo-1783464553837-c6829805772d?w=1200&q=75&fm=jpg&fit=crop'), -- a Plano tray
  ('c0000000-0000-4000-8000-000000000025', 'https://images.unsplash.com/photo-1695189545827-43ca5dc1629f?w=1200&q=75&fm=jpg&fit=crop'), -- crankbaits
  ('c0000000-0000-4000-8000-000000000026', 'https://images.unsplash.com/photo-1650081484358-b338642813c0?w=1200&q=75&fm=jpg&fit=crop'), -- a spinning reel
  ('c0000000-0000-4000-8000-000000000027', 'https://images.unsplash.com/photo-1783464553842-96bec1c4d8e7?w=1200&q=75&fm=jpg&fit=crop'), -- floats in a tray
  ('c0000000-0000-4000-8000-000000000028', 'https://images.unsplash.com/photo-1695187101014-d34735a4a951?w=1200&q=75&fm=jpg&fit=crop'), -- an angler with sunglasses on his cap: the closest photo in the seed set
  ('c0000000-0000-4000-8000-000000000029', 'https://images.unsplash.com/photo-1771056511594-05e25e299812?w=1200&q=75&fm=jpg&fit=crop'), -- a rod tip over the water
  ('c0000000-0000-4000-8000-000000000030', 'https://images.unsplash.com/photo-1586920917141-71ffe0798441?w=1200&q=75&fm=jpg&fit=crop'), -- bags of Gulp baits
  ('c0000000-0000-4000-8000-000000000031', 'https://images.unsplash.com/photo-1763047254772-d84e8c3fa346?w=1200&q=75&fm=jpg&fit=crop'), -- a spinning rod and reel beside a trout
  ('c0000000-0000-4000-8000-000000000032', 'https://images.unsplash.com/photo-1601776945824-880c978dd931?w=1200&q=75&fm=jpg&fit=crop'), -- a rod blank with a lure
  ('c0000000-0000-4000-8000-000000000033', 'https://images.unsplash.com/photo-1692617986895-383082fe0f84?w=1200&q=75&fm=jpg&fit=crop'), -- a wall of thread spools
  ('c0000000-0000-4000-8000-000000000034', 'https://images.unsplash.com/photo-1764549045790-f40e61a8edc4?w=1200&q=75&fm=jpg&fit=crop'), -- a long rod in hand on the river
  ('c0000000-0000-4000-8000-000000000035', 'https://images.unsplash.com/photo-1687143011322-67bcdb248d65?w=1200&q=75&fm=jpg&fit=crop'), -- a spinning reel on its rod
  ('c0000000-0000-4000-8000-000000000036', 'https://images.unsplash.com/photo-1592928230658-87ab4b4141a6?w=1200&q=75&fm=jpg&fit=crop'), -- a pile of lures
  ('c0000000-0000-4000-8000-000000000037', 'https://images.unsplash.com/photo-1689709112699-779cbf0eb1f5?w=1200&q=75&fm=jpg&fit=crop'), -- a landing net
  ('c0000000-0000-4000-8000-000000000038', 'https://images.unsplash.com/photo-1613742518061-7b65f85ec418?w=1200&q=75&fm=jpg&fit=crop'), -- a fly rod in hand
  ('c0000000-0000-4000-8000-000000000039', 'https://images.unsplash.com/photo-1611110176776-ea2a9ba5d376?w=1200&q=75&fm=jpg&fit=crop'), -- a stocked tackle box
  ('c0000000-0000-4000-8000-000000000040', 'https://images.unsplash.com/photo-1762110751033-882a1ecc63ea?w=1200&q=75&fm=jpg&fit=crop'), -- a soft plastic bait
  ('c0000000-0000-4000-8000-000000000041', 'https://images.unsplash.com/photo-1502312288937-ab7650a1ed41?w=1200&q=75&fm=jpg&fit=crop') -- a cast net
),
picked AS (
  SELECT b.id, coalesce(c.image_url, d.cover_photo_url) AS cover_photo_url
  FROM bare b
  LEFT JOIN chosen c ON c.listing_id::uuid = b.id
  LEFT JOIN donors d
    ON d.category = b.category
   AND d.n = ((b.n - 1) % d.total) + 1
  WHERE coalesce(c.image_url, d.cover_photo_url) IS NOT NULL
),
covered AS (
  UPDATE public.listings l
  SET cover_photo_url = p.cover_photo_url
  FROM picked p
  WHERE l.id = p.id
  RETURNING l.id, l.cover_photo_url
)
INSERT INTO public.listing_photos (listing_id, image_url, thumbnail_url, position)
SELECT c.id, c.cover_photo_url, c.cover_photo_url, 0
FROM covered c;

-- Anything left bare had no same-category donor: report it rather than guess.
DO $$
DECLARE
  v_left integer;
BEGIN
  SELECT count(*) INTO v_left
  FROM public.listings l
  WHERE l.id::text LIKE 'c0000000-%' AND l.cover_photo_url IS NULL;
  RAISE NOTICE 'audit-order-photos: % archived seed listing(s) still without a photo', v_left;
END
$$;

COMMIT;
