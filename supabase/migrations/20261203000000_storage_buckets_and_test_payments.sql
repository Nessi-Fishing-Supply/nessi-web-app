-- ============================================================
-- Migration: storage_buckets_and_test_payments
-- Created: 2026-12-03
--
-- 1. STORAGE BUCKETS AND THEIR POLICIES
--
-- The three buckets the upload routes write to — `listing-images`, `profile-assets`,
-- `message-images` — were created by hand in the hosted dashboard and never captured in a
-- migration (the 2026-03 checkpoint audit already flagged their policies as "cannot verify").
-- A stack rebuilt from this repository therefore had no buckets at all, and publishing a listing
-- from the sell wizard failed at the photo upload.
--
-- This creates them, public, with the policies each route relies on. It is idempotent and safe on
-- the hosted project: an existing bucket is left as it is apart from being made public (every
-- route hands out getPublicUrl() links, so it must be), and each policy is dropped by its own name
-- before being created. Policies the dashboard created under other names are not touched;
-- permissive policies combine with OR, so these can only add the access below, never remove any.
--
-- Who writes what (see the root CLAUDE.md, File Storage):
--
--   listing-images  {user_id}/{listing_id}/{uuid}.webp and .../thumbs/{uuid}.webp
--                   written and removed with the member's JWT (upload, upload/delete, listing
--                   delete). Scoped to the first folder = auth.uid().
--   profile-assets  members/{user_id}/avatar.webp, upsert, with the member's JWT. Scoped to
--                   members/<auth.uid()>/. Shop avatars and banners (shops/{shop_id}/...) are
--                   written by the service role after an ownership check, which bypasses RLS.
--   message-images  threads/{thread_id}/{message_id}/{uuid}.webp with the member's JWT, by a
--                   participant of that thread (the same check the route makes).
--
-- Reads need no policy: the buckets are public, so /object/public/ URLs are served to anyone.
-- The SELECT policies below exist because the Storage API reads the row it removes or upserts.
-- Account deletion lists and removes with the service role.
--
-- 2. TEST PAYMENTS LEDGER
--
-- `public.test_payments` holds the PaymentIntents, refunds and transfers of the local test
-- payment provider (src/libs/stripe/test-payments.ts), used only while the server runs with
-- NESSI_TEST_PAYMENTS=1 — which the server refuses on Vercel production and beside a live Stripe
-- key. Every id starts with `test_`. On a hosted project the table stays empty. RLS is on with no
-- policies: only the service role reads or writes it.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Buckets
-- ------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('listing-images', 'listing-images', true),
  ('profile-assets', 'profile-assets', true),
  ('message-images', 'message-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- ------------------------------------------------------------
-- listing-images: {auth.uid()}/...
-- ------------------------------------------------------------

DROP POLICY IF EXISTS "listing_images_owner_insert" ON storage.objects;
CREATE POLICY "listing_images_owner_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "listing_images_owner_select" ON storage.objects;
CREATE POLICY "listing_images_owner_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "listing_images_owner_delete" ON storage.objects;
CREATE POLICY "listing_images_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- ------------------------------------------------------------
-- profile-assets: members/{auth.uid()}/... (upsert needs INSERT, SELECT and UPDATE)
-- ------------------------------------------------------------

DROP POLICY IF EXISTS "profile_assets_member_insert" ON storage.objects;
CREATE POLICY "profile_assets_member_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'profile-assets'
    AND (storage.foldername(name))[1] = 'members'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "profile_assets_member_select" ON storage.objects;
CREATE POLICY "profile_assets_member_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'profile-assets'
    AND (storage.foldername(name))[1] = 'members'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "profile_assets_member_update" ON storage.objects;
CREATE POLICY "profile_assets_member_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'profile-assets'
    AND (storage.foldername(name))[1] = 'members'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'profile-assets'
    AND (storage.foldername(name))[1] = 'members'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "profile_assets_member_delete" ON storage.objects;
CREATE POLICY "profile_assets_member_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'profile-assets'
    AND (storage.foldername(name))[1] = 'members'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );

-- ------------------------------------------------------------
-- message-images: threads/{thread_id}/... by a participant of that thread
-- ------------------------------------------------------------

DROP POLICY IF EXISTS "message_images_participant_insert" ON storage.objects;
CREATE POLICY "message_images_participant_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'message-images'
    AND (storage.foldername(name))[1] = 'threads'
    AND EXISTS (
      SELECT 1 FROM public.message_thread_participants p
      WHERE p.thread_id::text = (storage.foldername(name))[2]
        AND p.member_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "message_images_participant_select" ON storage.objects;
CREATE POLICY "message_images_participant_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'message-images'
    AND (storage.foldername(name))[1] = 'threads'
    AND EXISTS (
      SELECT 1 FROM public.message_thread_participants p
      WHERE p.thread_id::text = (storage.foldername(name))[2]
        AND p.member_id = (SELECT auth.uid())
    )
  );

-- The upload route removes only what it just wrote (moderation failure or a failed insert).
DROP POLICY IF EXISTS "message_images_owner_delete" ON storage.objects;
CREATE POLICY "message_images_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'message-images'
    AND owner_id = (SELECT auth.uid())::text
  );

-- ------------------------------------------------------------
-- 2. Test payments ledger
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.test_payments (
  id                text PRIMARY KEY CHECK (id LIKE 'test\_%'),
  kind              text NOT NULL CHECK (kind IN ('payment_intent', 'refund', 'transfer')),
  status            text NOT NULL,
  amount_cents      integer NOT NULL CHECK (amount_cents >= 0),
  idempotency_key   text NOT NULL UNIQUE,
  payment_intent_id text,
  metadata          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS test_payments_payment_intent_id_idx
  ON public.test_payments (payment_intent_id);

ALTER TABLE public.test_payments ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.test_payments IS
  'Local test payment provider ledger (NESSI_TEST_PAYMENTS=1). Never real money. Service role only.';

REVOKE ALL ON public.test_payments FROM anon, authenticated;
GRANT ALL ON public.test_payments TO service_role;
