-- ============================================================
-- "Seller hasn't shipped": the buyer's way out of a stalled order
-- ============================================================
--
-- A paid order whose seller never ships was a dead end: the buyer could
-- report a problem only from shipment onward, and the auto-deliver cron
-- counts from shipment, so the order sat `paid` with the money held forever.
--
-- 1. `order_disputes.reason` accepts 'not_shipped' (mirrors PROBLEM_REASONS
--    in src/features/orders/utils/lifecycle.ts).
-- 2. `open_order_dispute()` enforces the wait for that reason itself, so a
--    buyer calling the RPC directly cannot skip it: the order must still be
--    `paid` and paid at least 5 days ago (7 for a pickup order), matching
--    NOT_SHIPPED_REPORT_AFTER_DAYS. Every other reason behaves as before.
--
-- Feature docs: src/features/orders/CLAUDE.md (Problem reports)
-- ============================================================

ALTER TABLE public.order_disputes DROP CONSTRAINT IF EXISTS order_disputes_reason_check;
ALTER TABLE public.order_disputes ADD CONSTRAINT order_disputes_reason_check CHECK (
  reason IN ('not_as_described', 'damaged', 'wrong_item', 'never_arrived', 'not_shipped', 'other')
);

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
     AND (verification_deadline IS NULL OR verification_deadline > now())
     -- "Seller hasn't shipped": still paid, and the wait is over.
     AND (
       p_reason <> 'not_shipped'
       OR (
         status = 'paid'
         AND created_at <= now() - CASE
           WHEN fulfillment_method = 'pickup' THEN interval '7 days'
           ELSE interval '5 days'
         END
       )
     );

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
