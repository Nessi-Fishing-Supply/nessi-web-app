-- A buyer and a seller can always read the listing their own order points to.
--
-- The orders list (`order-server.ts`) embeds `listing:listings(title, cover_photo_url)`. Once a
-- seller archived a listing that had already sold, or soft-deleted it, the listings SELECT policy
-- stopped returning the row to the buyer, the embed came back null, and the order rendered as a
-- bare "Item" with an empty thumbnail -- the buyer could no longer see what they had bought.
--
-- This adds a second permissive SELECT policy (Postgres ORs permissive policies) rather than
-- widening the public one: it exposes nothing to anyone who is not a party to an order for that
-- exact listing, and a party already saw every column of the row when they bought it.
--
-- The subquery reads `orders` under that table's own RLS (`orders_buyer_select`,
-- `orders_seller_select`), which never reference `listings`, so there is no policy recursion.
-- `idx_orders_listing_id` serves the lookup.

DROP POLICY IF EXISTS "Order parties can read the ordered listing" ON public.listings;

CREATE POLICY "Order parties can read the ordered listing"
  ON public.listings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.listing_id = listings.id
        AND (o.buyer_id = (SELECT auth.uid()) OR o.seller_id = (SELECT auth.uid()))
    )
  );

-- Photos follow their listing, as in 20260909000000_sold_listings_publicly_readable.sql.

DROP POLICY IF EXISTS "Order parties can read the ordered listing photos" ON public.listing_photos;

CREATE POLICY "Order parties can read the ordered listing photos"
  ON public.listing_photos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.listing_id = listing_photos.listing_id
        AND (o.buyer_id = (SELECT auth.uid()) OR o.seller_id = (SELECT auth.uid()))
    )
  );
