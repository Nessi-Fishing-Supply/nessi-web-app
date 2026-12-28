-- ============================================================
-- Listing photos: a focal point per photo
-- ============================================================
--
-- A listing photo is shown in frames of several shapes: a square card, a
-- wide storefront tile, a small row thumbnail. Wherever a frame is a
-- different shape from the photograph, part of the photograph is cut off,
-- and until now the cut was always around the center, which is wrong for a
-- rod photographed along one edge or a reel sitting low in the picture.
--
-- `focal_x` / `focal_y` are the point of the photograph that must stay in
-- view wherever it is cropped to fill a frame: percent from the left and
-- percent from the top, 0 to 100. The default, 50 / 50, is the center, so
-- every existing photo keeps exactly the framing it has today.
--
-- The application reads them in two places that must agree:
--   * `Photo` renders `object-position: <focal_x>% <focal_y>%`;
--   * the 512px `thumbs/` object is cut around the same point with the same
--     arithmetic (`src/features/listings/utils/focal-crop.ts`).
--
-- The cover's focal point is also kept on the listing, beside
-- `cover_photo_url`: `listings.cover_focal_x` / `cover_focal_y`. Carts,
-- orders, checkout and message threads read a listing's cover from the
-- listing row alone, without its photos, and would otherwise have no way to
-- frame it. A trigger on `listing_photos` copies the first photo's focal
-- point (lowest `position`) to its listing whenever a photo is added,
-- removed, reordered or re-framed, so nothing that writes photos (the API,
-- a seed file, a script) has to remember to.
--
-- Additive only: two columns and two check constraints on `listing_photos`,
-- two columns and two check constraints on `listings`, one trigger. No
-- existing row changes value (every photo is 50 / 50 until someone frames
-- it), and no policy changes: the existing UPDATE policy on `listing_photos`
-- ("Users can update photos for own listings", through `can_manage_listing`)
-- already limits the write to the listing's owner or a shop member with
-- listing permission.
--
-- Idempotent: safe to run again.

ALTER TABLE public.listing_photos
  ADD COLUMN IF NOT EXISTS focal_x smallint NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS focal_y smallint NOT NULL DEFAULT 50;

ALTER TABLE public.listing_photos
  DROP CONSTRAINT IF EXISTS listing_photos_focal_x_range;
ALTER TABLE public.listing_photos
  ADD CONSTRAINT listing_photos_focal_x_range CHECK (focal_x BETWEEN 0 AND 100);

ALTER TABLE public.listing_photos
  DROP CONSTRAINT IF EXISTS listing_photos_focal_y_range;
ALTER TABLE public.listing_photos
  ADD CONSTRAINT listing_photos_focal_y_range CHECK (focal_y BETWEEN 0 AND 100);

COMMENT ON COLUMN public.listing_photos.focal_x IS
  'Focal point, percent from the left (0-100). Kept in view wherever the photo is cropped to fill a frame. 50 = center.';
COMMENT ON COLUMN public.listing_photos.focal_y IS
  'Focal point, percent from the top (0-100). Kept in view wherever the photo is cropped to fill a frame. 50 = center.';

-- ------------------------------------------------------------
-- The cover's focal point, on the listing
-- ------------------------------------------------------------

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS cover_focal_x smallint NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS cover_focal_y smallint NOT NULL DEFAULT 50;

ALTER TABLE public.listings
  DROP CONSTRAINT IF EXISTS listings_cover_focal_x_range;
ALTER TABLE public.listings
  ADD CONSTRAINT listings_cover_focal_x_range CHECK (cover_focal_x BETWEEN 0 AND 100);

ALTER TABLE public.listings
  DROP CONSTRAINT IF EXISTS listings_cover_focal_y_range;
ALTER TABLE public.listings
  ADD CONSTRAINT listings_cover_focal_y_range CHECK (cover_focal_y BETWEEN 0 AND 100);

COMMENT ON COLUMN public.listings.cover_focal_x IS
  'The cover photo''s focal_x, copied from the first listing_photos row by trigger. Read it with cover_photo_url.';
COMMENT ON COLUMN public.listings.cover_focal_y IS
  'The cover photo''s focal_y, copied from the first listing_photos row by trigger. Read it with cover_photo_url.';

-- SECURITY DEFINER: the copy is the platform's own write, made on behalf of
-- whoever was allowed (by RLS) to change the photo row. It writes nothing
-- but the two cover_focal columns, and only when they would change.
CREATE OR REPLACE FUNCTION public.sync_listing_cover_focal()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
AS $$
DECLARE
  v_listing_id uuid;
  v_x smallint;
  v_y smallint;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_listing_id := OLD.listing_id;
  ELSE
    v_listing_id := NEW.listing_id;
  END IF;

  SELECT p.focal_x, p.focal_y
    INTO v_x, v_y
    FROM public.listing_photos p
   WHERE p.listing_id = v_listing_id
   ORDER BY p.position, p.created_at, p.id
   LIMIT 1;

  UPDATE public.listings l
     SET cover_focal_x = COALESCE(v_x, 50),
         cover_focal_y = COALESCE(v_y, 50)
   WHERE l.id = v_listing_id
     AND (l.cover_focal_x, l.cover_focal_y) IS DISTINCT FROM (COALESCE(v_x, 50), COALESCE(v_y, 50));

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_listing_cover_focal() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS listing_photos_sync_cover_focal ON public.listing_photos;
CREATE TRIGGER listing_photos_sync_cover_focal
  AFTER INSERT OR DELETE OR UPDATE OF position, focal_x, focal_y, listing_id
  ON public.listing_photos
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_listing_cover_focal();

-- Bring listings whose photos were framed before this trigger existed into step.
UPDATE public.listings l
   SET cover_focal_x = c.focal_x,
       cover_focal_y = c.focal_y
  FROM (
    SELECT DISTINCT ON (p.listing_id) p.listing_id, p.focal_x, p.focal_y
      FROM public.listing_photos p
     ORDER BY p.listing_id, p.position, p.created_at, p.id
  ) c
 WHERE c.listing_id = l.id
   AND (l.cover_focal_x, l.cover_focal_y) IS DISTINCT FROM (c.focal_x, c.focal_y);
