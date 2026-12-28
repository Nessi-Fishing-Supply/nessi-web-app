-- ============================================================
-- Migration: order disputes and a true sales count
-- Created: 2026-12-03
--
-- 1. `order_disputes` and `open_order_dispute()`: the buyer's in-app
--    "Report a problem". `/buying`, `/help` and the buyer-protection block
--    promise 3 days after delivery to say the gear is not as described; until
--    now the order panel offered only an email link. A report freezes the
--    order (`status` and `escrow_status` both `disputed`) in the same
--    transaction that records it, conditional on the money still being held
--    and no release having claimed it: the escrow claim's mirror image, so a
--    report and a release can never both win. Resolution (refund or release)
--    is manual; there is no admin UI.
--
-- 2. `members.total_transactions` / `shops.total_transactions` (shown as
--    "210 sales") were never written by the app. A trigger now counts each
--    order once, on its transition to `released`, for the identity that sold
--    it: the shop when the listing carries a shop_id, otherwise the member.
--    `orders.sale_counted_at` makes "once" hold even if an order ever
--    re-enters `released`. The backfill recomputes both columns from the
--    released orders that exist.
--
-- Feature docs: src/features/orders/CLAUDE.md
-- ============================================================

-- ============================================================
-- 1. order_disputes
-- ============================================================

CREATE TABLE IF NOT EXISTS public.order_disputes (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID        NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  -- SET NULL, not CASCADE: the seller and the team still need the report if
  -- the buyer deletes their account mid-review.
  opened_by   UUID        REFERENCES public.members(id) ON DELETE SET NULL,
  -- Mirrors PROBLEM_REASONS in src/features/orders/utils/lifecycle.ts.
  reason      TEXT        NOT NULL CHECK (
                reason IN ('not_as_described', 'damaged', 'wrong_item', 'never_arrived', 'other')
              ),
  -- Mirrors PROBLEM_DESCRIPTION_MIN / _MAX.
  description TEXT        NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000),
  -- `resolved` is written by hand (SQL or the dashboard) when the team refunds
  -- or releases the order; nothing in the app resolves a dispute.
  status      TEXT        NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- One open dispute per order.
CREATE UNIQUE INDEX IF NOT EXISTS order_disputes_one_open_per_order
  ON public.order_disputes (order_id)
  WHERE status = 'open';
CREATE INDEX IF NOT EXISTS order_disputes_opened_by_idx ON public.order_disputes (opened_by);

ALTER TABLE public.order_disputes ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.order_disputes TO authenticated;
GRANT ALL ON public.order_disputes TO service_role;

-- The buyer and the seller of the order can read it.
DROP POLICY IF EXISTS "Order parties can read disputes" ON public.order_disputes;
CREATE POLICY "Order parties can read disputes"
  ON public.order_disputes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_disputes.order_id
        AND (o.buyer_id = (SELECT auth.uid()) OR o.seller_id = (SELECT auth.uid()))
    )
  );

-- No INSERT, UPDATE or DELETE policy. A dispute row is created only by
-- open_order_dispute(), which checks that the caller is the order's buyer and
-- freezes the order in the same transaction; a row written any other way would
-- say "under review" about an order whose money could still be released.

-- ============================================================
-- 2. open_order_dispute()
-- ============================================================

-- Returns the new dispute's id, or NULL when the order is not the caller's to
-- report or can no longer be reported (released, refunded, already disputed,
-- a release in flight, or the check window closed). `p_from_statuses` is
-- problemReportStatuses(method) from lifecycle.ts, as the escrow claim takes
-- its statuses from the caller.
CREATE OR REPLACE FUNCTION public.open_order_dispute(
  p_order_id      UUID,
  p_reason        TEXT,
  p_description   TEXT,
  p_from_statuses TEXT[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_buyer      UUID := auth.uid();
  v_dispute_id UUID;
BEGIN
  IF v_buyer IS NULL THEN
    RETURN NULL;
  END IF;

  -- The claim discipline of release-escrow-store.ts, inverted: only a held,
  -- unclaimed order in a reportable status moves. A release that claimed the
  -- row first wins (release_claimed_at is set); one that comes after finds
  -- escrow_status no longer 'held' and claims nothing.
  UPDATE public.orders
     SET status = 'disputed', escrow_status = 'disputed'
   WHERE id = p_order_id
     AND buyer_id = v_buyer
     AND escrow_status = 'held'
     AND release_claimed_at IS NULL
     AND status = ANY (p_from_statuses)
     AND (verification_deadline IS NULL OR verification_deadline > now());

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.order_disputes (order_id, opened_by, reason, description)
  VALUES (p_order_id, v_buyer, p_reason, btrim(p_description))
  RETURNING id INTO v_dispute_id;

  RETURN v_dispute_id;
END;
$$;

REVOKE ALL ON FUNCTION public.open_order_dispute(UUID, TEXT, TEXT, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_order_dispute(UUID, TEXT, TEXT, TEXT[]) TO authenticated;

-- ============================================================
-- 3. total_transactions, counted on release
-- ============================================================

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS sale_counted_at TIMESTAMPTZ;

-- `handle_members_system_fields()` silently reverts any write to
-- members.total_transactions (right for a member editing their own row, and
-- it would swallow this count too), and shops had no guard at all: an owner
-- could PATCH their own sales count. Both guards now step aside only while
-- `nessi.sales_count` is 'on', set transaction-locally by the counting
-- function and the backfill below, as `nessi.review_aggregates` is for the
-- review pair (migration 20261201000100).
CREATE OR REPLACE FUNCTION public.handle_members_system_fields()
RETURNS trigger AS $$
BEGIN
  NEW.stripe_account_id        := OLD.stripe_account_id;
  NEW.is_stripe_connected      := OLD.is_stripe_connected;
  NEW.stripe_onboarding_status := OLD.stripe_onboarding_status;
  IF COALESCE(current_setting('nessi.review_aggregates', true), 'off') <> 'on' THEN
    NEW.average_rating := OLD.average_rating;
    NEW.review_count   := OLD.review_count;
  END IF;
  IF COALESCE(current_setting('nessi.sales_count', true), 'off') <> 'on' THEN
    NEW.total_transactions := OLD.total_transactions;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.handle_shops_review_fields()
RETURNS trigger AS $$
BEGIN
  IF COALESCE(current_setting('nessi.review_aggregates', true), 'off') <> 'on' THEN
    NEW.average_rating := OLD.average_rating;
    NEW.review_count   := OLD.review_count;
  END IF;
  IF COALESCE(current_setting('nessi.sales_count', true), 'off') <> 'on' THEN
    NEW.total_transactions := OLD.total_transactions;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.count_released_sale()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shop_id UUID;
BEGIN
  IF NEW.status <> 'released' OR NEW.sale_counted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT l.shop_id INTO v_shop_id FROM public.listings l WHERE l.id = NEW.listing_id;

  PERFORM set_config('nessi.sales_count', 'on', true);
  IF v_shop_id IS NOT NULL THEN
    UPDATE public.shops SET total_transactions = total_transactions + 1 WHERE id = v_shop_id;
  ELSE
    UPDATE public.members SET total_transactions = total_transactions + 1 WHERE id = NEW.seller_id;
  END IF;
  PERFORM set_config('nessi.sales_count', 'off', true);

  NEW.sale_counted_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.count_released_sale() FROM PUBLIC, anon, authenticated;

-- BEFORE, so the marker lands in the same row write as the release. Every
-- release path (buyer accept, auto-release cron, stale-claim recovery, a
-- hand-run SQL update) goes through this.
DROP TRIGGER IF EXISTS on_order_released_count_sale ON public.orders;
CREATE TRIGGER on_order_released_count_sale
  BEFORE INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.count_released_sale();

-- ============================================================
-- 4. Backfill: counters match rows
-- ============================================================

UPDATE public.orders
   SET sale_counted_at = COALESCE(released_at, updated_at)
 WHERE status = 'released' AND sale_counted_at IS NULL;

SELECT set_config('nessi.sales_count', 'on', true);

UPDATE public.shops s
   SET total_transactions = (
     SELECT count(*) FROM public.orders o
       JOIN public.listings l ON l.id = o.listing_id
      WHERE o.sale_counted_at IS NOT NULL AND l.shop_id = s.id
   );

UPDATE public.members m
   SET total_transactions = (
     SELECT count(*) FROM public.orders o
       JOIN public.listings l ON l.id = o.listing_id
      WHERE o.sale_counted_at IS NOT NULL AND l.shop_id IS NULL AND o.seller_id = m.id
   );

SELECT set_config('nessi.sales_count', 'off', true);
