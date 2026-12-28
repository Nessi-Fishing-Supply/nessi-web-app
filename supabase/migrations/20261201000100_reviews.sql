-- ============================================================
-- Migration: reviews
-- Created: 2026-12-01
--
-- Seller reviews. One review per order, written by the order's buyer once
-- the order is released (the buyer accepted delivery, or the verification
-- window lapsed and funds moved), attributed to whichever identity sold the
-- item: the shop when the listing carries a shop_id, otherwise the member.
--
-- `members.average_rating` / `review_count` and the same pair on `shops`
-- already existed, read by both profile pages and the listing detail seller
-- block, and nothing wrote them: the seeded shops claimed 132 reviews with
-- no table behind the number. From here on a trigger recomputes them from
-- the rows, and the backfill at the bottom resets every counter to what the
-- (empty) table actually holds.
--
-- Design: docs/superpowers/specs/2026-09-04-seller-reviews-design.md
-- Feature docs: src/features/reviews/CLAUDE.md
-- ============================================================

-- ============================================================
-- 1. Table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.reviews (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The transaction the review describes. A review cannot outlive its order.
  order_id      UUID        NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  -- Snapshot of what was bought, filled by the BEFORE INSERT trigger. The
  -- title is copied because the listing may later be archived or deleted and
  -- stop being publicly readable, and "what did they buy" is part of the review.
  listing_id    UUID        REFERENCES public.listings(id) ON DELETE SET NULL,
  listing_title TEXT        NOT NULL,
  -- SET NULL, not CASCADE: a buyer deleting their account must not delete
  -- what they said about a seller. The row survives and renders as
  -- "Former member", and its rating still counts.
  reviewer_id   UUID        REFERENCES public.members(id) ON DELETE SET NULL,
  reviewer_role TEXT        NOT NULL DEFAULT 'buyer' CHECK (reviewer_role IN ('buyer')),
  subject_type  TEXT        NOT NULL CHECK (subject_type IN ('member', 'shop')),
  subject_id    UUID        NOT NULL,
  rating        SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body          TEXT        CHECK (body IS NULL OR char_length(body) BETWEEN 1 AND 1000),
  -- Moderation hides rather than deletes, so a hidden review stops counting
  -- without destroying the record.
  is_hidden     BOOLEAN     NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reviews_one_per_order UNIQUE (order_id)
);

-- ============================================================
-- 2. Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS reviews_subject_created_idx
  ON public.reviews (subject_type, subject_id, created_at DESC)
  WHERE NOT is_hidden;
CREATE INDEX IF NOT EXISTS reviews_reviewer_id_idx ON public.reviews (reviewer_id);
CREATE INDEX IF NOT EXISTS reviews_listing_id_idx ON public.reviews (listing_id);

-- ============================================================
-- 3. RLS
-- ============================================================

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT INSERT ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

-- Reputation is public.
DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON public.reviews;
CREATE POLICY "Reviews are viewable by everyone"
  ON public.reviews FOR SELECT
  TO anon, authenticated
  USING (NOT is_hidden);

-- Only the order's buyer, only once the order is released. "Only once" is the
-- reviews_one_per_order constraint. No UPDATE or DELETE policy: reviews are
-- not editable in v1, and moderation goes through the service role.
DROP POLICY IF EXISTS "Buyers can review their released orders" ON public.reviews;
CREATE POLICY "Buyers can review their released orders"
  ON public.reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.buyer_id = (SELECT auth.uid())
        AND o.status = 'released'
    )
  );

-- ============================================================
-- 4. BEFORE INSERT: resolve subject and snapshot from the order
--
-- The client never chooses who a review is about. Whatever it sends for
-- subject / listing fields is overwritten here from the order's listing.
-- ============================================================

CREATE OR REPLACE FUNCTION public.reviews_resolve_subject()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _seller_id  UUID;
  _listing_id UUID;
  _shop_id    UUID;
  _title      TEXT;
BEGIN
  SELECT o.seller_id, o.listing_id, l.shop_id, l.title
    INTO _seller_id, _listing_id, _shop_id, _title
    FROM public.orders o
    JOIN public.listings l ON l.id = o.listing_id
   WHERE o.id = NEW.order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', NEW.order_id USING ERRCODE = 'foreign_key_violation';
  END IF;

  NEW.listing_id    := _listing_id;
  NEW.listing_title := _title;
  NEW.reviewer_role := 'buyer';

  IF _shop_id IS NOT NULL THEN
    NEW.subject_type := 'shop';
    NEW.subject_id   := _shop_id;
  ELSE
    NEW.subject_type := 'member';
    NEW.subject_id   := _seller_id;
  END IF;

  -- A request from a signed-in user cannot backdate or pre-hide a review.
  -- Seed files run with no JWT and may set created_at.
  IF (SELECT auth.uid()) IS NOT NULL THEN
    NEW.created_at := now();
    NEW.updated_at := now();
    NEW.is_hidden  := false;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_reviews_resolve_subject ON public.reviews;
CREATE TRIGGER on_reviews_resolve_subject
  BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reviews_resolve_subject();

DROP TRIGGER IF EXISTS on_reviews_updated_at ON public.reviews;
CREATE TRIGGER on_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- 5. Aggregates: recompute, never increment
--
-- An average changes shape when a review is hidden or edited, and a drifted
-- average is invisible until someone notices a profile is wrong, so the pair
-- is recomputed from the rows on every change.
--
-- `handle_members_system_fields()` silently reverts any write to
-- average_rating / review_count on members, which is right for a member
-- editing their own row and would also swallow this trigger's write. The
-- guard now steps aside only while `nessi.review_aggregates` is 'on', which
-- is set transaction-locally by this function alone. Shops had no guard at
-- all (an owner could PATCH their own review_count); they get the same one.
-- ============================================================

CREATE OR REPLACE FUNCTION public.refresh_review_aggregates(p_subject_type TEXT, p_subject_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _count   INTEGER;
  _average NUMERIC;
BEGIN
  SELECT count(*), round(avg(rating)::numeric, 2)
    INTO _count, _average
    FROM public.reviews
   WHERE subject_type = p_subject_type
     AND subject_id = p_subject_id
     AND NOT is_hidden;

  PERFORM set_config('nessi.review_aggregates', 'on', true);

  IF p_subject_type = 'member' THEN
    UPDATE public.members
       SET review_count = _count, average_rating = _average
     WHERE id = p_subject_id;
  ELSIF p_subject_type = 'shop' THEN
    UPDATE public.shops
       SET review_count = _count, average_rating = _average
     WHERE id = p_subject_id;
  END IF;

  PERFORM set_config('nessi.review_aggregates', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_review_aggregates(TEXT, UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reviews_after_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM public.refresh_review_aggregates(OLD.subject_type, OLD.subject_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF TG_OP = 'INSERT'
       OR NEW.subject_type IS DISTINCT FROM OLD.subject_type
       OR NEW.subject_id IS DISTINCT FROM OLD.subject_id
       OR NEW.rating IS DISTINCT FROM OLD.rating
       OR NEW.is_hidden IS DISTINCT FROM OLD.is_hidden THEN
      PERFORM public.refresh_review_aggregates(NEW.subject_type, NEW.subject_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_reviews_change ON public.reviews;
CREATE TRIGGER on_reviews_change
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reviews_after_change();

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
  NEW.total_transactions       := OLD.total_transactions;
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
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_shops_review_fields ON public.shops;
CREATE TRIGGER on_shops_review_fields
  BEFORE UPDATE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.handle_shops_review_fields();

-- ============================================================
-- 6. Subject deletion
--
-- subject_id is polymorphic and carries no FK. When the member or shop a
-- review is about is hard-deleted, its reviews go with it: there is no
-- profile left to show them on. (A member with orders cannot be deleted
-- today — orders.seller_id is ON DELETE RESTRICT — so this mostly covers shops.)
-- ============================================================

CREATE OR REPLACE FUNCTION public.reviews_delete_for_subject()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.reviews
   WHERE subject_type = TG_ARGV[0]
     AND subject_id = OLD.id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_member_delete_reviews ON public.members;
CREATE TRIGGER on_member_delete_reviews
  BEFORE DELETE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.reviews_delete_for_subject('member');

DROP TRIGGER IF EXISTS on_shop_delete_reviews ON public.shops;
CREATE TRIGGER on_shop_delete_reviews
  BEFORE DELETE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.reviews_delete_for_subject('shop');

-- ============================================================
-- 7. Moderation context
--
-- Review text goes through src/libs/moderation like every other piece of
-- user text, and its flags are logged with context 'review'.
-- ============================================================

ALTER TABLE public.moderation_flags DROP CONSTRAINT IF EXISTS moderation_flags_context_check;
ALTER TABLE public.moderation_flags
  ADD CONSTRAINT moderation_flags_context_check
  CHECK (context IN ('listing', 'member', 'shop', 'message', 'review'));

-- ============================================================
-- 8. Backfill: make every counter match the rows
-- ============================================================

DO $$
BEGIN
  PERFORM set_config('nessi.review_aggregates', 'on', true);

  UPDATE public.members m
     SET review_count   = COALESCE(r.cnt, 0),
         average_rating = r.avg_rating
    FROM (
      SELECT mm.id,
             (SELECT count(*) FROM public.reviews x
               WHERE x.subject_type = 'member' AND x.subject_id = mm.id AND NOT x.is_hidden) AS cnt,
             (SELECT round(avg(x.rating)::numeric, 2) FROM public.reviews x
               WHERE x.subject_type = 'member' AND x.subject_id = mm.id AND NOT x.is_hidden) AS avg_rating
        FROM public.members mm
    ) r
   WHERE r.id = m.id;

  UPDATE public.shops s
     SET review_count   = COALESCE(r.cnt, 0),
         average_rating = r.avg_rating
    FROM (
      SELECT ss.id,
             (SELECT count(*) FROM public.reviews x
               WHERE x.subject_type = 'shop' AND x.subject_id = ss.id AND NOT x.is_hidden) AS cnt,
             (SELECT round(avg(x.rating)::numeric, 2) FROM public.reviews x
               WHERE x.subject_type = 'shop' AND x.subject_id = ss.id AND NOT x.is_hidden) AS avg_rating
        FROM public.shops ss
    ) r
   WHERE r.id = s.id;

  PERFORM set_config('nessi.review_aggregates', 'off', true);
END
$$;
