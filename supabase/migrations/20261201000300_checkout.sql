-- ============================================================
-- Migration: checkout
-- Created: 2026-12-01
--
-- Everything between the cart and the `payment_intent.succeeded` webhook.
--
-- 1. `checkouts` — the server's snapshot of one checkout attempt: the buyer, the
--    shipping address, every line with its price, quantity, shipping and fee, and
--    the totals. The PaymentIntent carries only `checkout_id` in its metadata
--    (Stripe caps metadata at 50 keys of 500 characters, and a cart holds up to
--    25 listings), and the webhook reads the lines from here to create one order
--    per listing.
-- 2. `orders` — one payment can now pay for several listings, so the
--    `stripe_payment_intent_id` UNIQUE becomes UNIQUE (payment intent, listing).
--    That pair is also what makes order creation idempotent on a webhook replay.
--    Adds `quantity` (a line can be several units) and `checkout_id`.
-- 3. `create_checkout_order()` — inserts one order and settles the listing
--    (sold, or quantity decremented) in a single transaction, so a crash between
--    the two can never leave a paid order beside a listing that is still for sale.
-- 4. `handle_listing_status_change()` — stops emptying carts when a listing is
--    merely *reserved*. Checkout reserves the buyer's own listings, and the old
--    trigger deleted the very cart rows the buyer was checking out. Carts are
--    still emptied when a listing sells, is archived or is deleted.
-- ============================================================

-- ============================================================
-- 1. checkouts
-- ============================================================

CREATE TABLE IF NOT EXISTS public.checkouts (
  id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id            UUID         NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  buyer_email         TEXT         NOT NULL,
  address_id          UUID         REFERENCES public.addresses(id) ON DELETE SET NULL,
  shipping_address    JSONB        NOT NULL,
  fulfillment_method  TEXT         NOT NULL DEFAULT 'shipping',
  lines               JSONB        NOT NULL,
  subtotal_cents      INTEGER      NOT NULL CHECK (subtotal_cents >= 0),
  shipping_cents      INTEGER      NOT NULL CHECK (shipping_cents >= 0),
  total_cents         INTEGER      NOT NULL CHECK (total_cents >= 0),
  status              TEXT         NOT NULL DEFAULT 'open',
  payment_intent_id   TEXT         UNIQUE,
  expires_at          TIMESTAMPTZ  NOT NULL,
  refunded_lines      JSONB        NOT NULL DEFAULT '[]'::jsonb,
  completed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT checkouts_status_check
    CHECK (status IN ('open', 'completed', 'expired', 'canceled')),
  CONSTRAINT checkouts_fulfillment_method_check
    CHECK (fulfillment_method IN ('shipping'))
);

CREATE INDEX IF NOT EXISTS idx_checkouts_buyer_status
  ON public.checkouts (buyer_id, status, created_at DESC);

ALTER TABLE public.checkouts ENABLE ROW LEVEL SECURITY;

-- Buyers can read their own checkouts. Every write goes through the API routes and
-- the webhook with the service role, so there is no INSERT/UPDATE/DELETE policy.
DROP POLICY IF EXISTS "checkouts_buyer_select" ON public.checkouts;
CREATE POLICY "checkouts_buyer_select"
  ON public.checkouts FOR SELECT
  TO authenticated
  USING (buyer_id = (SELECT auth.uid()));

GRANT SELECT ON public.checkouts TO authenticated;
GRANT ALL ON public.checkouts TO service_role;

DROP TRIGGER IF EXISTS on_checkouts_updated_at ON public.checkouts;
CREATE TRIGGER on_checkouts_updated_at
  BEFORE UPDATE ON public.checkouts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- 2. orders: several orders per payment
-- ============================================================

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_stripe_payment_intent_id_key;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_intent_listing_unique;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_intent_listing_unique
  UNIQUE (stripe_payment_intent_id, listing_id);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_quantity_at_least_one;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_quantity_at_least_one CHECK (quantity >= 1);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS checkout_id UUID REFERENCES public.checkouts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_checkout_id
  ON public.orders (checkout_id);

-- ============================================================
-- 3. create_checkout_order(): insert one order + settle its listing, atomically
-- ============================================================

-- Returns the new order id, or NULL when an order for this (payment intent, listing)
-- pair already exists — a webhook replay. On NULL nothing else is touched, so a
-- replay can never decrement a listing twice.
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
  p_shipping_address         JSONB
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
    amount_cents, nessi_fee_cents, shipping_cost_cents, quantity, shipping_address
  )
  VALUES (
    p_checkout_id, p_listing_id, p_buyer_id, p_buyer_email, p_seller_id,
    p_stripe_payment_intent_id, p_amount_cents, p_nessi_fee_cents, p_shipping_cost_cents,
    p_quantity, p_shipping_address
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

  -- And the line leaves the buyer's cart. (Selling also empties every other cart
  -- through handle_listing_status_change; a partial sale does not, so do it here.)
  DELETE FROM public.cart_items
  WHERE listing_id = p_listing_id AND user_id = p_buyer_id;

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB
) TO service_role;

-- ============================================================
-- 4. Carts survive a reservation
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_listing_status_change()
RETURNS trigger AS $$
BEGIN
  -- A listing that leaves sale for good (sold, archived, deleted, back to draft) is
  -- removed from every cart. `reserved` is a 10-minute checkout hold, not a departure:
  -- emptying carts on it deleted the checking-out buyer's own rows.
  IF OLD.status IS DISTINCT FROM NEW.status
     AND NEW.status NOT IN ('active', 'reserved') THEN
    DELETE FROM public.cart_items
    WHERE listing_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;
