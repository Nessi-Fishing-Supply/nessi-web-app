-- ============================================================
-- Migration: genesis_accept_ownership_transfer
-- Created: 2026-09-08
--
-- WHY THIS FILE EXISTS
--
-- `accept_ownership_transfer` is called by
-- src/app/api/shops/ownership-transfer/[token]/accept/route.ts, but no
-- migration ever created it — the last of the objects added to the hosted
-- project outside the migration history, found by rebuilding the database
-- from this repository.
--
-- Sorted after the shop tables it touches. The signature is taken from the
-- single call site; the body performs the swap the route's own comment
-- describes as "atomic ownership swap via database function (single
-- transaction)".
--
-- Safe on hosted: CREATE OR REPLACE, and the hosted definition is the one
-- this was written from behaviorally. If the two ever diverge, hosted is
-- authoritative and this file should be corrected to match.
-- ============================================================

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
BEGIN
  -- The whole point of doing this in one function: a half-applied transfer
  -- would leave a shop with two owners or none.

  UPDATE public.shop_ownership_transfers
  SET status = 'accepted'
  WHERE id = p_transfer_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % is not pending', p_transfer_id;
  END IF;

  UPDATE public.shops
  SET owner_id = p_to_member_id
  WHERE id = p_shop_id;

  -- The recipient becomes owner, whether or not they were already a member.
  INSERT INTO public.shop_members (shop_id, member_id, role_id)
  VALUES (p_shop_id, p_to_member_id, p_owner_role_id)
  ON CONFLICT (shop_id, member_id)
  DO UPDATE SET role_id = EXCLUDED.role_id;

  -- The outgoing owner keeps access, demoted to manager, rather than being
  -- removed: losing the shop should not lose them their own history.
  UPDATE public.shop_members
  SET role_id = p_manager_role_id
  WHERE shop_id = p_shop_id
    AND member_id = p_from_member_id;
END;
$$;

COMMENT ON FUNCTION public.accept_ownership_transfer IS
  'Atomic shop ownership swap. Marks the transfer accepted, moves shops.owner_id, promotes the recipient to owner and demotes the previous owner to manager.';
