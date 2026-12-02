-- ============================================================
-- Migration: account_lifecycle_and_recipients
-- Created: 2026-12-03
--
-- 1. Account deletion works for a member who has sold something, and is all-or-nothing.
--    - orders.seller_id was ON DELETE RESTRICT, so any member with a sale could never be deleted
--      (and the API route had already taken their listings down before the delete failed).
--      It is now nullable and ON DELETE SET NULL, matching orders.buyer_id: the order keeps its
--      amounts, listing and shipping snapshot for the other party and shows "Former member".
--    - listings.seller_id was ON DELETE SET NULL on a NOT NULL column, which can never succeed.
--      It is now nullable.
--    - listings.member_id carried two foreign keys, one CASCADE (products_member_id_fkey, a
--      leftover of the products → listings rename) and one SET NULL. The cascade deleted a sold
--      listing, which the order's listing_id (NO ACTION) then refused. The cascade is dropped.
--    - listings.shop_id was CASCADE from shops, and a member's (soft-deleted) shops are
--      hard-deleted with the member, so a shop's sold listing blocked deletion the same way.
--      It is now SET NULL.
--    - The member's listings are taken down inside the same transaction as the delete, by the
--      BEFORE DELETE trigger, instead of by the API route before it calls deleteUser(). If the
--      delete fails, nothing has changed.
-- 2. Terms acceptance is recorded on the member row (terms_accepted_at, terms_version).
-- 3. Saved addresses carry a recipient name and an optional phone; the label is optional.
-- ============================================================

-- ── 1. Deletion ───────────────────────────────────────────────────────────────────────────

ALTER TABLE public.orders ALTER COLUMN seller_id DROP NOT NULL;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_seller_id_fkey;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_seller_id_fkey
  FOREIGN KEY (seller_id) REFERENCES public.members(id) ON DELETE SET NULL;

ALTER TABLE public.listings ALTER COLUMN seller_id DROP NOT NULL;
ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS products_member_id_fkey;

ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS products_shop_id_fkey;
ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS listings_shop_id_fkey;
ALTER TABLE public.listings
  ADD CONSTRAINT listings_shop_id_fkey
  FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.handle_member_deletion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Take down every listing the member sells, personally or through a shop they own, before
  -- the foreign keys clear seller_id / shop_id. A sold listing keeps its status (an order
  -- points at it); everything else becomes 'deleted', which also empties it from carts.
  UPDATE public.listings
  SET deleted_at = now(),
      status = CASE WHEN status = 'sold' THEN status ELSE 'deleted'::listing_status END
  WHERE deleted_at IS NULL
    AND (
      seller_id = OLD.id
      OR shop_id IN (SELECT id FROM public.shops WHERE owner_id = OLD.id)
    );

  -- Release the member's slug from the shared slugs table
  DELETE FROM public.slugs
  WHERE entity_type = 'member' AND entity_id = OLD.id;

  -- Release slugs for any shops owned by this member
  -- (shops will be cascade-deleted, but slugs won't auto-clean)
  DELETE FROM public.slugs
  WHERE entity_type = 'shop' AND entity_id IN (
    SELECT id FROM public.shops WHERE owner_id = OLD.id
  );

  RETURN OLD;
END;
$function$;

-- ── 2. Terms acceptance ───────────────────────────────────────────────────────────────────

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_version text;

COMMENT ON COLUMN public.members.terms_accepted_at IS
  'When the member ticked "I agree to the terms" at sign-up. Null for members created before it was recorded.';
COMMENT ON COLUMN public.members.terms_version IS
  'Which terms they accepted: TERMS_VERSION in src/features/auth/constants.ts at the time.';

-- Members may not write these themselves: the registration route sets them with the service role.
CREATE OR REPLACE FUNCTION public.protect_member_terms_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF (SELECT auth.role()) = 'authenticated' THEN
    NEW.terms_accepted_at := OLD.terms_accepted_at;
    NEW.terms_version := OLD.terms_version;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_members_terms_fields ON public.members;
CREATE TRIGGER on_members_terms_fields
  BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.protect_member_terms_fields();

-- ── 3. Address recipient ──────────────────────────────────────────────────────────────────

ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS recipient_name text,
  ADD COLUMN IF NOT EXISTS phone text;

ALTER TABLE public.addresses ALTER COLUMN label DROP NOT NULL;

ALTER TABLE public.addresses DROP CONSTRAINT IF EXISTS addresses_recipient_name_length;
ALTER TABLE public.addresses
  ADD CONSTRAINT addresses_recipient_name_length
  CHECK (recipient_name IS NULL OR char_length(recipient_name) <= 100);

ALTER TABLE public.addresses DROP CONSTRAINT IF EXISTS addresses_phone_length;
ALTER TABLE public.addresses
  ADD CONSTRAINT addresses_phone_length
  CHECK (phone IS NULL OR char_length(phone) <= 25);

COMMENT ON COLUMN public.addresses.recipient_name IS
  'Who the parcel is for. Null on rows saved before 2026-12-03: those ship to the account holder.';
COMMENT ON COLUMN public.addresses.phone IS 'Optional phone for the carrier.';
