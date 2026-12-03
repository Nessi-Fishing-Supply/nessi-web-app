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
-- seller does not sell gear with no photo. This gives each one the cover photo of a seeded active
-- listing in the same category (picked deterministically), as both `cover_photo_url` and one
-- `listing_photos` row, so the order list, the order page and the archived listing agree.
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
picked AS (
  SELECT b.id, d.cover_photo_url
  FROM bare b
  JOIN donors d
    ON d.category = b.category
   AND d.n = ((b.n - 1) % d.total) + 1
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
