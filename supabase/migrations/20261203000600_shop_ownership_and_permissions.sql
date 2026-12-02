-- ============================================================
-- Migration: shop_ownership_and_permissions
-- Created: 2026-12-03
--
-- Fixes from the signed-in seller audit (docs/audits/2026-12-02-signed-in-audit-seller.md).
--
-- 1. "A shop's owner always has an owner membership row." The seeded shops had none, so their
--    owners failed every permission check (requireShopPermission reads shop_members, never
--    shops.owner_id). Now:
--      - backfill: every live shop's owner gets the Owner role; anyone else holding it is demoted
--      - AFTER INSERT on shops creates the owner's membership, whoever inserted the shop
--      - a DEFERRED constraint trigger checks the invariant at commit for every write to shops
--        or shop_members, so a half-finished transfer or a removed owner row cannot commit
--
-- 2. accept_ownership_transfer (SS-B7). It promoted the recipient before demoting the old owner,
--    so the partial unique index `shop_members_one_owner_per_shop` refused it every time. It now
--    locks the request, re-checks it is pending, in date and for a live shop, demotes every
--    current owner row to Manager first, then promotes (or adds) the recipient. Errors carry a
--    fixed message prefix the route maps to words a person can read.
--
-- 3. Transfer requests can be declined, and an expired request is marked `expired` before a new
--    one is created (a stale `pending` row used to block every new request through the partial
--    unique index on pending transfers).
--
-- 4. shop_member_has_permission(shop, feature, level): the database's reading of the same
--    permission matrix the Roles page shows and requireShopPermission enforces. The shops UPDATE
--    policy used to let a Manager write shop settings directly through the browser client while
--    the matrix says Manager has view-only settings; it now asks the function.
--
-- 5. orders.shop_id: an order for a shop listing belongs to the shop. Set from the listing on
--    insert (so every caller of create_checkout_order gets it without a signature change) and
--    backfilled. Sales in shop context lists by it; in member context it lists only orders with no
--    shop. The member who listed the item stays in orders.seller_id. Payout destination is
--    unchanged (see docs/launch-checklist.md).
--
-- 6. A soft-deleted shop is also marked status = 'deleted' (SS-P9), backfilled.
--
-- 7. Shop staff whose role grants Pricing can read offers on the shop's listings, so they can
--    answer them as the shop.
-- ============================================================

-- 1. Owner membership invariant ---------------------------------------------------------------

-- Backfill. Demote stray owners first so the one-owner-per-shop index never sees two.
UPDATE public.shop_members sm
SET role_id = '11111111-1111-1111-1111-111111111102'
FROM public.shops s
WHERE sm.shop_id = s.id
  AND sm.role_id = '11111111-1111-1111-1111-111111111101'
  AND sm.member_id <> s.owner_id;

INSERT INTO public.shop_members (shop_id, member_id, role_id)
SELECT s.id, s.owner_id, '11111111-1111-1111-1111-111111111101'
FROM public.shops s
ON CONFLICT (shop_id, member_id)
DO UPDATE SET role_id = EXCLUDED.role_id;

CREATE OR REPLACE FUNCTION public.shops_add_owner_membership()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
AS $$
BEGIN
  INSERT INTO public.shop_members (shop_id, member_id, role_id)
  VALUES (NEW.id, NEW.owner_id, '11111111-1111-1111-1111-111111111101')
  ON CONFLICT (shop_id, member_id) DO UPDATE SET role_id = EXCLUDED.role_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_shop_created_add_owner ON public.shops;
CREATE TRIGGER on_shop_created_add_owner
  AFTER INSERT ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.shops_add_owner_membership();

CREATE OR REPLACE FUNCTION public.assert_shop_owner_membership(p_shop_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
AS $$
DECLARE
  v_owner uuid;
BEGIN
  SELECT owner_id INTO v_owner FROM public.shops WHERE id = p_shop_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN; -- the shop is gone or soft-deleted: nothing to keep consistent
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.shop_members
    WHERE shop_id = p_shop_id
      AND member_id = v_owner
      AND role_id = '11111111-1111-1111-1111-111111111101'
  ) THEN
    RAISE EXCEPTION 'shop_owner_membership: shop % owner % has no owner membership',
      p_shop_id, v_owner USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_shop_owner_membership()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'shops' THEN
    PERFORM public.assert_shop_owner_membership(NEW.id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.assert_shop_owner_membership(OLD.shop_id);
  ELSE
    PERFORM public.assert_shop_owner_membership(NEW.shop_id);
    IF TG_OP = 'UPDATE' AND OLD.shop_id IS DISTINCT FROM NEW.shop_id THEN
      PERFORM public.assert_shop_owner_membership(OLD.shop_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS shops_owner_membership_check ON public.shops;
CREATE CONSTRAINT TRIGGER shops_owner_membership_check
  AFTER INSERT OR UPDATE OF owner_id, deleted_at ON public.shops
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.check_shop_owner_membership();

DROP TRIGGER IF EXISTS shop_members_owner_membership_check ON public.shop_members;
CREATE CONSTRAINT TRIGGER shop_members_owner_membership_check
  AFTER UPDATE OR DELETE ON public.shop_members
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.check_shop_owner_membership();

-- 2 & 3. Ownership transfers -------------------------------------------------------------------

ALTER TABLE public.shop_ownership_transfers
  DROP CONSTRAINT IF EXISTS shop_ownership_transfers_status_check;
ALTER TABLE public.shop_ownership_transfers
  ADD CONSTRAINT shop_ownership_transfers_status_check
  CHECK (status = ANY (ARRAY['pending', 'accepted', 'cancelled', 'declined', 'expired']));

-- Stale requests stop blocking new ones.
UPDATE public.shop_ownership_transfers
SET status = 'expired'
WHERE status = 'pending' AND expires_at <= now();

CREATE OR REPLACE FUNCTION public.accept_ownership_transfer(
  p_transfer_id     UUID,
  p_shop_id         UUID,
  p_from_member_id  UUID,
  p_to_member_id    UUID,
  p_owner_role_id   UUID,
  p_manager_role_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_transfer public.shop_ownership_transfers%ROWTYPE;
BEGIN
  SELECT * INTO v_transfer
  FROM public.shop_ownership_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_transfer.status <> 'pending'
     OR v_transfer.shop_id <> p_shop_id
     OR v_transfer.to_member_id <> p_to_member_id THEN
    RAISE EXCEPTION 'transfer_not_pending: %', p_transfer_id USING ERRCODE = 'P0001';
  END IF;

  IF v_transfer.expires_at <= now() THEN
    UPDATE public.shop_ownership_transfers SET status = 'expired' WHERE id = p_transfer_id;
    RAISE EXCEPTION 'transfer_expired: %', p_transfer_id USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1 FROM public.shops WHERE id = p_shop_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'transfer_shop_gone: %', p_shop_id USING ERRCODE = 'P0001';
  END IF;

  -- Demote first: the one-owner-per-shop index allows a single Owner row at every moment.
  -- Every current owner row (normally just p_from_member_id) becomes Manager, which is what the
  -- transfer dialog promises the outgoing owner.
  UPDATE public.shop_members
  SET role_id = p_manager_role_id
  WHERE shop_id = p_shop_id
    AND role_id = p_owner_role_id
    AND member_id <> p_to_member_id;

  -- Then promote: an existing member keeps their row, a non-member gains one.
  INSERT INTO public.shop_members (shop_id, member_id, role_id)
  VALUES (p_shop_id, p_to_member_id, p_owner_role_id)
  ON CONFLICT (shop_id, member_id)
  DO UPDATE SET role_id = EXCLUDED.role_id;

  UPDATE public.shops SET owner_id = p_to_member_id WHERE id = p_shop_id;

  UPDATE public.shop_ownership_transfers SET status = 'accepted' WHERE id = p_transfer_id;
END;
$$;

COMMENT ON FUNCTION public.accept_ownership_transfer IS
  'Atomic shop ownership swap: demotes every current owner row to Manager, then promotes or adds the recipient as Owner, moves shops.owner_id and marks the request accepted. Raises transfer_not_pending / transfer_expired / transfer_shop_gone.';

REVOKE ALL ON FUNCTION public.accept_ownership_transfer(UUID, UUID, UUID, UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_ownership_transfer(UUID, UUID, UUID, UUID, UUID, UUID) TO service_role;

-- 4. Permission matrix in SQL ------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.shop_member_has_permission(
  p_shop_id uuid,
  p_feature text,
  p_level   text
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_members sm
    JOIN public.shop_roles r ON r.id = sm.role_id
    WHERE sm.shop_id = p_shop_id
      AND sm.member_id = (SELECT auth.uid())
      AND (
        (r.is_system AND r.slug = 'owner')
        OR CASE coalesce(r.permissions ->> p_feature, 'none')
             WHEN 'full' THEN true
             WHEN 'view' THEN p_level = 'view'
             ELSE false
           END
      )
  );
$$;

REVOKE ALL ON FUNCTION public.shop_member_has_permission(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shop_member_has_permission(uuid, text, text)
  TO authenticated, service_role;

DROP POLICY IF EXISTS "Shop owner or manager can update shop" ON public.shops;
DROP POLICY IF EXISTS "Shop settings editors can update shop" ON public.shops;
CREATE POLICY "Shop settings editors can update shop"
  ON public.shops FOR UPDATE
  TO authenticated
  USING (public.shop_member_has_permission(id, 'shop_settings', 'full'))
  WITH CHECK (public.shop_member_has_permission(id, 'shop_settings', 'full'));

-- 5. Orders belong to the shop that listed them -------------------------------------------------

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shop_id uuid REFERENCES public.shops(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_shop_id ON public.orders (shop_id) WHERE shop_id IS NOT NULL;

COMMENT ON COLUMN public.orders.shop_id IS
  'The shop that sold this item (from listings.shop_id at sale time), or NULL for a member sale. seller_id is the member who listed it.';

UPDATE public.orders o
SET shop_id = l.shop_id
FROM public.listings l
WHERE l.id = o.listing_id
  AND l.shop_id IS NOT NULL
  AND o.shop_id IS NULL;

CREATE OR REPLACE FUNCTION public.orders_set_shop_from_listing()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
AS $$
BEGIN
  IF NEW.shop_id IS NULL THEN
    SELECT shop_id INTO NEW.shop_id FROM public.listings WHERE id = NEW.listing_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_set_shop ON public.orders;
CREATE TRIGGER on_order_set_shop
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_set_shop_from_listing();

-- Shop staff whose role grants Orders can read the shop's orders (Sales in shop context).
DROP POLICY IF EXISTS "orders_shop_staff_select" ON public.orders;
CREATE POLICY "orders_shop_staff_select"
  ON public.orders FOR SELECT
  TO authenticated
  USING (shop_id IS NOT NULL AND public.shop_member_has_permission(shop_id, 'orders', 'view'));

-- 6. A soft-deleted shop says so in its status ------------------------------------------------

UPDATE public.shops SET status = 'deleted' WHERE deleted_at IS NOT NULL AND status <> 'deleted';

-- 7. Shop staff read the shop's offers ------------------------------------------------------------
-- An offer on a shop listing is an offer to the shop. Staff whose role grants Pricing answer it
-- (offers-server.ts loadRespondable); they need to read it to see the Accept / Counter controls.
DROP POLICY IF EXISTS "offers_select_shop_staff" ON public.offers;
CREATE POLICY "offers_select_shop_staff"
  ON public.offers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = offers.listing_id
        AND l.shop_id IS NOT NULL
        AND public.shop_member_has_permission(l.shop_id, 'pricing', 'view')
    )
  );
