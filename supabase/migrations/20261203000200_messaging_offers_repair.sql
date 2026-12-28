-- ============================================================
-- Migration: messaging_offers_repair
-- Audit: SB-B1, SB-B2, SB-B3, SB-S15, SB-S17 (2026-12-02 signed-in audit)
--
-- 1. Co-participants become readable. `message_thread_participants` was readable only row by row
--    by its own member, so the other side of every conversation came back empty ("Unknown"), and
--    the read that chose who to notify of a new message found nobody. Access to a thread is now
--    one definition, `can_access_thread()`: you are a participant, or the thread's shop participant
--    is a shop you belong to (the shared shop inbox). Threads, participants and messages are all
--    readable through it, and never for a thread the reader is not in.
--
-- 2. Writes go through the server. Threads, participants, messages and offers are written by the
--    API routes with the service role after the route has authorized the caller, as the original
--    messaging migration intended (no INSERT policy on threads or participants). The user-facing
--    INSERT/UPDATE policies on offers are dropped: the old "seller updates" policy is what made a
--    counter-offer unanswerable by the buyer it was sent to.
--
-- 3. Offers keep real roles. `buyer_id` / `seller_id` now always name the buyer and the seller of
--    the listing; `offered_by` names who made this offer, so the party it is addressed to is the
--    other one. Counter-offers used to swap buyer and seller; existing rows are put back.
--
-- 4. One live offer per thread: a partial unique index on pending offers.
--
-- 5. Inbox previews of offers read "Offer: $125.00", not "Offer: 125.00".
--
-- 6. Message photos (storage) follow the same access rule as the thread.
--
-- 7. Redacted originals are no longer kept on `messages` (Realtime would deliver them to the
--    recipient); `moderation_flags` holds the audit trail.
-- ============================================================

-- 1. Thread access --------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.can_access_thread(p_thread_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.message_thread_participants p
    WHERE p.thread_id = p_thread_id
      AND (
        p.member_id = (SELECT auth.uid())
        OR (
          p.context_type = 'shop'
          AND EXISTS (
            SELECT 1 FROM public.shop_members sm
            WHERE sm.shop_id = p.context_id AND sm.member_id = (SELECT auth.uid())
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_access_thread(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_thread(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "message_thread_participants_select_own" ON public.message_thread_participants;
DROP POLICY IF EXISTS "message_thread_participants_select_thread" ON public.message_thread_participants;
CREATE POLICY "message_thread_participants_select_thread"
  ON public.message_thread_participants FOR SELECT
  TO authenticated
  USING (public.can_access_thread(thread_id));

DROP POLICY IF EXISTS "message_threads_select_participants" ON public.message_threads;
CREATE POLICY "message_threads_select_participants"
  ON public.message_threads FOR SELECT
  TO authenticated
  USING (public.can_access_thread(id));

DROP POLICY IF EXISTS "messages_select_participants" ON public.messages;
CREATE POLICY "messages_select_participants"
  ON public.messages FOR SELECT
  TO authenticated
  USING (public.can_access_thread(thread_id));

-- 2. Offers are written by the server -------------------------------------------------------------

DROP POLICY IF EXISTS "offers_insert_buyer" ON public.offers;
DROP POLICY IF EXISTS "offers_update_seller" ON public.offers;

-- 3. Real roles plus who made the offer -----------------------------------------------------------

ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS offered_by uuid REFERENCES public.members(id) ON DELETE CASCADE;

-- A swapped counter has the listing's seller in `buyer_id`: that member made it.
UPDATE public.offers o
SET offered_by = o.buyer_id,
    buyer_id = o.seller_id,
    seller_id = o.buyer_id
FROM public.listings l
WHERE l.id = o.listing_id
  AND o.offered_by IS NULL
  AND o.buyer_id = l.seller_id;

UPDATE public.offers SET offered_by = buyer_id WHERE offered_by IS NULL;

ALTER TABLE public.offers ALTER COLUMN offered_by SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_offers_offered_by ON public.offers (offered_by);

COMMENT ON COLUMN public.offers.offered_by IS
  'The member who made this offer (the buyer, or the seller for a counter). The offer is addressed to the other party.';

-- 4. One live offer per thread --------------------------------------------------------------------

-- Older duplicates (possible while every counter left the original pending) give way to the newest.
UPDATE public.offers o
SET status = 'countered'
WHERE o.status = 'pending'
  AND EXISTS (
    SELECT 1 FROM public.offers newer
    WHERE newer.thread_id = o.thread_id
      AND newer.status = 'pending'
      AND newer.created_at > o.created_at
  );

CREATE UNIQUE INDEX IF NOT EXISTS offers_one_live_per_thread
  ON public.offers (thread_id)
  WHERE status = 'pending';

-- Offer bubbles carry a status snapshot in their message; bring every snapshot up to date.
UPDATE public.messages m
SET metadata = jsonb_set(m.metadata, '{status}', to_jsonb(o.status::text))
FROM public.offers o
WHERE m.type = 'offer_node'
  AND m.metadata ? 'offer_id'
  AND (m.metadata ->> 'offer_id')::uuid = o.id
  AND m.metadata ->> 'status' IS DISTINCT FROM o.status::text;

-- 5. Dollar signs in offer previews ---------------------------------------------------------------

UPDATE public.messages
SET content = regexp_replace(content, '^Offer: (\d)', 'Offer: $\1')
WHERE type = 'offer_node' AND content ~ '^Offer: \d';

UPDATE public.message_threads
SET last_message_preview = regexp_replace(last_message_preview, '^Offer: (\d)', 'Offer: $\1')
WHERE last_message_preview ~ '^Offer: \d';

-- 6. Message photos follow the same access rule ------------------------------------------------
-- Shop staff answering from the shared inbox can send and see photos too.

CREATE OR REPLACE FUNCTION public.can_access_thread_folder(p_folder text)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
AS $$
BEGIN
  RETURN public.can_access_thread(p_folder::uuid);
EXCEPTION WHEN invalid_text_representation THEN
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.can_access_thread_folder(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_thread_folder(text) TO authenticated, service_role;

DROP POLICY IF EXISTS "message_images_participant_insert" ON storage.objects;
CREATE POLICY "message_images_participant_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'message-images'
    AND (storage.foldername(name))[1] = 'threads'
    AND public.can_access_thread_folder((storage.foldername(name))[2])
  );

DROP POLICY IF EXISTS "message_images_participant_select" ON storage.objects;
CREATE POLICY "message_images_participant_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'message-images'
    AND (storage.foldername(name))[1] = 'threads'
    AND public.can_access_thread_folder((storage.foldername(name))[2])
  );

-- 7. Redacted originals leave the message row ---------------------------------------------------
-- Realtime sends whole rows to every participant, so an original kept on `messages` reached the
-- recipient. The audit trail is `moderation_flags` (written on every redaction); the API no longer
-- writes `original_content`.

UPDATE public.messages SET original_content = NULL WHERE original_content IS NOT NULL;
