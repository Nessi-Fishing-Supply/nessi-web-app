-- ============================================================
-- Listing attributes and local pickup
-- Created: 2026-12-01
--
-- Audit findings M3 (structured gear attributes) and M4 (local pickup).
--
-- 1. `listings.attributes` — per-category gear specs (a rod's length, power and
--    action; a reel's type, size and gear ratio). The schema for each category
--    lives in `src/features/listings/config/attributes.ts`; the listing create
--    and update routes validate against it, so the column holds only known keys
--    with type-checked values. Every attribute is optional.
--
-- 2. `listings.local_pickup` — the seller will hand the item over in person.
--    Together with `shipping_paid_by` it expresses every fulfillment offer:
--
--      shipping_paid_by  local_pickup   meaning
--      ----------------  ------------   --------------------------
--      set               false          ships only
--      set               true           ships, or pickup
--      NULL              true           pickup only
--      NULL              false          neither (legacy rows; cannot be bought)
--
--    Before this column, the sell wizard's "Local pickup only" choice was stored
--    as `shipping_paid_by = NULL` and nothing else, so those rows are backfilled
--    to `local_pickup = true`. Pickup happens at `location_city, location_state`;
--    no street address is ever stored on a listing.
--
--    `listing_drafts` is not touched: it holds a generic JSON blob and nothing in
--    the app reads it. Drafts are `listings` rows with `status = 'draft'`, so
--    they get both columns from this migration.
--
-- 3. `search_vector` — adds the attribute *string* values at weight C, so
--    "medium heavy" or "baitcasting" finds listings whose seller filled them in.
--    `jsonb_to_tsvector(regconfig, jsonb, '["string"]')` is immutable, as a
--    generated column requires; numbers (length, gear ratio) are not indexed.
--    The rest of the expression is unchanged from
--    20261201000000_search_vector_category_prefix.sql.
--
-- 4. `cart_items.fulfillment_method` — the buyer's choice per cart line when a
--    listing offers both. NULL means "the default": shipping when the listing
--    ships, pickup when it only offers pickup.
--
-- 5. `checkouts` and `orders` — record the method. A pickup-only checkout has no
--    shipping address, and a pickup order stores none.
--    `create_checkout_order()` gains `p_fulfillment_method` (default 'shipping',
--    so the legacy single-listing webhook call is unchanged).
-- ============================================================

-- 1 + 2. listings
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS attributes JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.listings
  DROP CONSTRAINT IF EXISTS listings_attributes_is_object;
ALTER TABLE public.listings
  ADD CONSTRAINT listings_attributes_is_object CHECK (jsonb_typeof(attributes) = 'object');

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS local_pickup BOOLEAN NOT NULL DEFAULT false;

UPDATE public.listings
SET local_pickup = true
WHERE shipping_paid_by IS NULL
  AND local_pickup = false;

-- 3. search_vector
ALTER TABLE public.listings
  ALTER COLUMN search_vector SET EXPRESSION AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(
      to_tsvector(
        'english',
        CASE category
          WHEN 'rods' THEN 'rod rods'
          WHEN 'reels' THEN 'reel reels'
          WHEN 'lures' THEN 'lure lures'
          WHEN 'flies' THEN 'fly flies'
          WHEN 'tackle' THEN 'tackle'
          WHEN 'line' THEN 'line'
          WHEN 'apparel' THEN 'apparel'
          WHEN 'electronics' THEN 'electronic electronics'
          WHEN 'watercraft' THEN 'watercraft'
          ELSE ''
        END
      ),
      'A'
    ) ||
    setweight(to_tsvector('english', coalesce(brand, '') || ' ' || coalesce(model, '')), 'B') ||
    setweight(jsonb_to_tsvector('english'::regconfig, attributes, '["string"]'::jsonb), 'C') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'D')
  );

-- 4. cart_items
ALTER TABLE public.cart_items
  ADD COLUMN IF NOT EXISTS fulfillment_method TEXT;

ALTER TABLE public.cart_items
  DROP CONSTRAINT IF EXISTS cart_items_fulfillment_method_check;
ALTER TABLE public.cart_items
  ADD CONSTRAINT cart_items_fulfillment_method_check
  CHECK (fulfillment_method IS NULL OR fulfillment_method IN ('shipping', 'pickup'));

-- 5. checkouts
ALTER TABLE public.checkouts
  DROP CONSTRAINT IF EXISTS checkouts_fulfillment_method_check;
ALTER TABLE public.checkouts
  ADD CONSTRAINT checkouts_fulfillment_method_check
  CHECK (fulfillment_method IN ('shipping', 'pickup', 'mixed'));

ALTER TABLE public.checkouts
  ALTER COLUMN shipping_address DROP NOT NULL;

-- 5. orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS fulfillment_method TEXT NOT NULL DEFAULT 'shipping';

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_fulfillment_method_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_fulfillment_method_check
  CHECK (fulfillment_method IN ('shipping', 'pickup'));

ALTER TABLE public.orders
  ALTER COLUMN shipping_address DROP NOT NULL;

-- 5. create_checkout_order(): same body, plus the fulfillment method
DROP FUNCTION IF EXISTS public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB
);

CREATE OR REPLACE FUNCTION public.create_checkout_order(
  p_checkout_id              UUID,
  p_listing_id               UUID,
  p_buyer_id                 UUID,
  p_buyer_email              TEXT,
  p_seller_id                UUID,
  p_stripe_payment_intent_id TEXT,
  p_amount_cents             INTEGER,
  p_nessi_fee_cents          INTEGER,
  p_shipping_cost_cents      INTEGER,
  p_quantity                 INTEGER,
  p_shipping_address         JSONB,
  p_fulfillment_method       TEXT DEFAULT 'shipping'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID;
BEGIN
  INSERT INTO public.orders (
    checkout_id, listing_id, buyer_id, buyer_email, seller_id, stripe_payment_intent_id,
    amount_cents, nessi_fee_cents, shipping_cost_cents, quantity, shipping_address,
    fulfillment_method
  )
  VALUES (
    p_checkout_id, p_listing_id, p_buyer_id, p_buyer_email, p_seller_id,
    p_stripe_payment_intent_id, p_amount_cents, p_nessi_fee_cents, p_shipping_cost_cents,
    p_quantity, p_shipping_address, coalesce(p_fulfillment_method, 'shipping')
  )
  ON CONFLICT ON CONSTRAINT orders_payment_intent_listing_unique DO NOTHING
  RETURNING id INTO v_order_id;

  IF v_order_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Settle the listing: the last units sell it; fewer leave it on sale with less stock.
  UPDATE public.listings
  SET
    status   = CASE WHEN quantity <= p_quantity THEN 'sold'::listing_status
                    ELSE 'active'::listing_status END,
    sold_at  = CASE WHEN quantity <= p_quantity THEN now() ELSE sold_at END,
    quantity = CASE WHEN quantity <= p_quantity THEN quantity
                    ELSE quantity - p_quantity END
  WHERE id = p_listing_id;

  -- The buyer's hold on this listing has done its job.
  DELETE FROM public.reservations
  WHERE listing_id = p_listing_id AND reserved_by = p_buyer_id;

  -- And the line leaves the buyer's cart.
  DELETE FROM public.cart_items
  WHERE listing_id = p_listing_id AND user_id = p_buyer_id;

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB, TEXT
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB, TEXT
) TO service_role;
