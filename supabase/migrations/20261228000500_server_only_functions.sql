-- ============================================================
-- Migration: server_only_functions
-- Created: 2026-12-28
--
-- Supabase grants EXECUTE on every new function to `anon` and `authenticated` by name, so
-- `REVOKE ... FROM PUBLIC` alone leaves them callable through /rest/v1/rpc. These run with the
-- owner's rights and are for the server (service role) or for triggers only:
--
--   accept_ownership_transfer     the accept route, after it has checked who is accepting
--   assert_shop_owner_membership  the shop owner triggers
--   release_expired_reservations  the reservation services and the scheduled job
--
-- A new server-only function needs all three: REVOKE ALL ... FROM PUBLIC, anon, authenticated.
--
-- is_thread_creator and is_thread_participant backed hand-made rules that
-- 20261228000400_remove_hand_made_access_rules.sql dropped. Only the hosted project had them.
-- ============================================================

REVOKE ALL ON FUNCTION public.accept_ownership_transfer(uuid, uuid, uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assert_shop_owner_membership(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.accept_ownership_transfer(uuid, uuid, uuid, uuid, uuid, uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.assert_shop_owner_membership(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO service_role;

DROP FUNCTION IF EXISTS public.is_thread_creator(uuid);
DROP FUNCTION IF EXISTS public.is_thread_participant(uuid);
