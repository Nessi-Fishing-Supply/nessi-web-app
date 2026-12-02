-- ============================================================
-- Migration: escrow_holds_review_fixes
-- Created: 2026-12-02
--
-- Fixes from the independent review of checkout, the order lifecycle and reviews.
--
-- 1. `orders.release_claimed_at` (C1) — escrow release is claimed atomically
--    before any Stripe Transfer. The claim is a conditional UPDATE that sets this
--    column only while `escrow_status = 'held'` and the column is NULL, so two
--    accepts, or an accept racing the auto-release cron, cannot both transfer.
--    `escrow_status` stays `held` while the transfer is in flight (balances and
--    the dispute handler keep treating the money as held); a failed transfer
--    clears the claim. A claim older than an hour (a crash between transfer and
--    update) is retried by the cron with the same Stripe idempotency key.
-- 2. `checkouts.status = 'refunded'` (I1) — a paid checkout whose fulfillment
--    failed permanently (the charged amount did not match the server's total, or
--    the checkout row is gone) is refunded in full and closed here, where the
--    shopper can see it and start again.
-- 3. Holds that lapse are released wherever availability is decided (C2):
--    - `try_reserve_listing()` reserves atomically and treats an expired hold as
--      no hold, so a lapsed checkout never blocks the next buyer;
--    - `release_expired_reservations()` also repairs a listing left `reserved`
--      with no hold row behind it;
--    - pg_cron runs that sweep every minute where the extension is available, and
--      `/api/cron/reservations-release` (vercel.json) and checkout start run it too.
-- 4. `create_checkout_order()` (I4) refuses a listing that is sold, archived,
--    deleted, short of stock, or held by somebody else's live hold, raising
--    `listing_unavailable`; the webhook refunds that line.
-- 5. Reviews subject deletion (I2) — the BEFORE DELETE triggers deleted reviews
--    whose AFTER trigger then updated the row being deleted ("tuple to be
--    deleted was already modified by an operation triggered by the current
--    command"). They run AFTER DELETE now, when the subject row is gone and the
--    aggregate refresh updates nothing.
-- 6. Direct writes through the Supabase API (review fixes):
--    - reservations: authenticated users could INSERT or DELETE their own hold
--      rows directly, holding any listing with no checkout. Every hold is now
--      written by the service role (checkout start).
--    - reviews: authenticated users could INSERT a review directly, skipping the
--      API's moderation. `POST /api/reviews` checks eligibility and moderation
--      and then inserts with the service role.
-- ============================================================

-- ============================================================
-- 1. Escrow release claim
-- ============================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS release_claimed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.orders.release_claimed_at IS
  'Set by the atomic escrow-release claim while a Stripe Transfer is in flight; cleared when the transfer fails. See src/features/orders/services/release-escrow.ts.';

CREATE INDEX IF NOT EXISTS idx_orders_release_claimed_at
  ON public.orders (release_claimed_at)
  WHERE release_claimed_at IS NOT NULL;

-- ============================================================
-- 2. Checkouts: a terminal "refunded" state
-- ============================================================

ALTER TABLE public.checkouts DROP CONSTRAINT IF EXISTS checkouts_status_check;
ALTER TABLE public.checkouts
  ADD CONSTRAINT checkouts_status_check
  CHECK (status IN ('open', 'completed', 'expired', 'canceled', 'refunded'));

-- ============================================================
-- 3. Holds
-- ============================================================

CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.reservations WHERE reserved_until < now();

  -- Any listing still `reserved` has no hold behind it any more: expired just now,
  -- or released without its status being reverted. Back on sale.
  UPDATE public.listings l
     SET status = 'active'
   WHERE l.status = 'reserved'
     AND NOT EXISTS (SELECT 1 FROM public.reservations r WHERE r.listing_id = l.id);
END;
$$;

-- Reserve one listing for one buyer, atomically. Returns the new expiry, or a
-- failure reason: 'sold', 'not_active' or 'already_reserved'.
CREATE OR REPLACE FUNCTION public.try_reserve_listing(
  p_listing_id UUID,
  p_buyer_id   UUID,
  p_minutes    INTEGER DEFAULT 10
)
RETURNS TABLE (reserved_until TIMESTAMPTZ, failure TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status  listing_status;
  v_deleted TIMESTAMPTZ;
  v_until   TIMESTAMPTZ := now() + make_interval(mins => p_minutes);
BEGIN
  SELECT l.status, l.deleted_at INTO v_status, v_deleted
    FROM public.listings l
   WHERE l.id = p_listing_id
   FOR UPDATE;

  IF NOT FOUND OR v_deleted IS NOT NULL THEN
    RETURN QUERY SELECT NULL::TIMESTAMPTZ, 'not_active'::TEXT;
    RETURN;
  END IF;

  -- A lapsed hold is no hold. The buyer's own live hold is replaced by a fresh one.
  DELETE FROM public.reservations r
   WHERE r.listing_id = p_listing_id
     AND (r.reserved_until < now() OR r.reserved_by = p_buyer_id);

  IF EXISTS (SELECT 1 FROM public.reservations r WHERE r.listing_id = p_listing_id) THEN
    RETURN QUERY SELECT NULL::TIMESTAMPTZ, 'already_reserved'::TEXT;
    RETURN;
  END IF;

  IF v_status = 'sold' THEN
    RETURN QUERY SELECT NULL::TIMESTAMPTZ, 'sold'::TEXT;
    RETURN;
  END IF;

  -- `reserved` with no hold row left behind it is on sale.
  IF v_status NOT IN ('active', 'reserved') THEN
    RETURN QUERY SELECT NULL::TIMESTAMPTZ, 'not_active'::TEXT;
    RETURN;
  END IF;

  INSERT INTO public.reservations (listing_id, reserved_by, reserved_until)
  VALUES (p_listing_id, p_buyer_id, v_until);

  UPDATE public.listings SET status = 'reserved' WHERE id = p_listing_id;

  RETURN QUERY SELECT v_until, NULL::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.try_reserve_listing(UUID, UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_reserve_listing(UUID, UUID, INTEGER) TO service_role;

-- Holds are written only by the service role (checkout start, the webhook).
DROP POLICY IF EXISTS reservations_insert_own ON public.reservations;
DROP POLICY IF EXISTS reservations_delete_own ON public.reservations;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.reservations FROM anon, authenticated;

-- Sweep every minute where pg_cron is available (Supabase hosted and local).
-- Best effort: the app also sweeps from /api/cron/reservations-release and when a
-- checkout starts, and every availability decision treats a lapsed hold as none.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'release-expired-reservations';
  PERFORM cron.schedule(
    'release-expired-reservations',
    '* * * * *',
    'SELECT public.release_expired_reservations();'
  );
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron not available (%); expired holds are swept by the app', SQLERRM;
END
$$;

-- ============================================================
-- 4. create_checkout_order(): refuse a listing that cannot be sold
-- ============================================================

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
  v_status   listing_status;
  v_quantity INTEGER;
  v_deleted  TIMESTAMPTZ;
BEGIN
  -- Serialize every sale of this listing.
  SELECT status, quantity, deleted_at INTO v_status, v_quantity, v_deleted
    FROM public.listings
   WHERE id = p_listing_id
   FOR UPDATE;

  -- A replay: the order exists, nothing else is touched.
  IF EXISTS (
    SELECT 1 FROM public.orders
     WHERE stripe_payment_intent_id = p_stripe_payment_intent_id
       AND listing_id = p_listing_id
  ) THEN
    RETURN NULL;
  END IF;

  -- Sellable: on sale (active, or reserved — by this buyer, or by a hold that has
  -- lapsed), not deleted, with the stock, and no one else's live hold on it.
  IF NOT FOUND
     OR v_deleted IS NOT NULL
     OR v_status NOT IN ('active', 'reserved')
     OR v_quantity < p_quantity
     OR EXISTS (
       SELECT 1 FROM public.reservations r
        WHERE r.listing_id = p_listing_id
          AND r.reserved_until >= now()
          AND r.reserved_by IS DISTINCT FROM p_buyer_id
     ) THEN
    RAISE EXCEPTION 'listing_unavailable: %', p_listing_id USING ERRCODE = 'P0001';
  END IF;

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

  -- The buyer's hold (and any lapsed one) has done its job.
  DELETE FROM public.reservations
   WHERE listing_id = p_listing_id
     AND (reserved_by = p_buyer_id OR reserved_until < now());

  -- Settle the listing: the last units sell it; fewer leave it on sale with less stock.
  UPDATE public.listings
  SET
    status   = CASE WHEN quantity <= p_quantity THEN 'sold'::listing_status
                    ELSE 'active'::listing_status END,
    sold_at  = CASE WHEN quantity <= p_quantity THEN now() ELSE sold_at END,
    quantity = CASE WHEN quantity <= p_quantity THEN quantity
                    ELSE quantity - p_quantity END
  WHERE id = p_listing_id;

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

-- ============================================================
-- 5. Reviews: delete a subject's reviews after the subject is gone
-- ============================================================

CREATE OR REPLACE FUNCTION public.reviews_delete_for_subject()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- AFTER DELETE: the subject row no longer exists, so the aggregate refresh that
  -- each deleted review fires updates nothing instead of the row being deleted.
  DELETE FROM public.reviews
   WHERE subject_type = TG_ARGV[0]
     AND subject_id = OLD.id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_member_delete_reviews ON public.members;
CREATE TRIGGER on_member_delete_reviews
  AFTER DELETE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.reviews_delete_for_subject('member');

DROP TRIGGER IF EXISTS on_shop_delete_reviews ON public.shops;
CREATE TRIGGER on_shop_delete_reviews
  AFTER DELETE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.reviews_delete_for_subject('shop');

-- ============================================================
-- 6. Reviews are inserted by the API only
-- ============================================================

DROP POLICY IF EXISTS "Buyers can review their released orders" ON public.reviews;
REVOKE INSERT ON public.reviews FROM authenticated;
