-- Sold listings become publicly readable.
--
-- The application layer has always intended this: `GET /api/listings/[id]` allows
-- `status === 'sold'` past its owner check, and `/listing/[id]/page.tsx` renders a sold listing
-- rather than calling notFound(). Both branches were dead code, because the SELECT policy stopped
-- at 'active' and 'reserved' and the row never came back at all.
--
-- What this newly exposes, precisely: THAT a listing sold, and WHEN. Nothing else. Every other
-- column on the row -- title, description, photos, condition, location, asking price, view and
-- watcher counts -- was already public for the whole time the listing was active.
--
-- What it does NOT expose: who bought it, and what they actually paid. The sale price lives on
-- `orders`, which has its own policies and is untouched here; `listings.price_cents` is the
-- ASKING price, which an accepted offer may have undercut. Any surface built on this can honestly
-- say "listed at $X, sold" and must never say "sold for $X".
--
-- Browse is not affected. Every listing query in the app sets its own `status = 'active'` filter
-- (`api/listings/route.ts`, `api/listings/search/route.ts`, `listing-server.ts`,
-- `recommendation-server.ts`), so RLS is the ceiling here and not the floor. Widening it does not
-- put sold gear in the grid; a query has to ask for it.
--
-- Soft-deleted listings stay hidden: `deleted_at IS NULL` still guards the public branch.

DROP POLICY IF EXISTS "Listings are viewable when active or by owner" ON public.listings;

CREATE POLICY "Listings are viewable when active, sold, or by owner"
  ON public.listings FOR SELECT
  TO authenticated, anon
  USING (
    (
      status IN ('active', 'reserved', 'sold')
      AND deleted_at IS NULL
    )
    OR seller_id = (SELECT auth.uid())
    OR member_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shop_members sm
      WHERE sm.shop_id = listings.shop_id
        AND sm.member_id = (SELECT auth.uid())
    )
  );

-- Photos follow their listing. Leaving this one behind would render every sold listing's page
-- with an empty gallery -- the listing readable, its pictures not.

DROP POLICY IF EXISTS "Listing photos are viewable with their listing" ON public.listing_photos;

CREATE POLICY "Listing photos are viewable with their listing"
  ON public.listing_photos FOR SELECT
  TO authenticated, anon
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_photos.listing_id
        AND (
          (l.status IN ('active', 'reserved', 'sold') AND l.deleted_at IS NULL)
          OR l.seller_id = (SELECT auth.uid())
          OR l.member_id = (SELECT auth.uid())
          OR EXISTS (
            SELECT 1 FROM public.shop_members sm
            WHERE sm.shop_id = l.shop_id
              AND sm.member_id = (SELECT auth.uid())
          )
        )
    )
  );
