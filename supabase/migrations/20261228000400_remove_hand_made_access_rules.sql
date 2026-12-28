-- ============================================================
-- Migration: remove_hand_made_access_rules
-- Created: 2026-12-28
--
-- The hosted project had access rules made by hand, before the migrations covered these tables.
-- The migrations then created the correct rules under other names, and because Postgres allows
-- what ANY rule allows, the old ones kept applying beside them:
--
--   notifications    20260318000002  notifications_select_own, notifications_update_own.
--                    Only the server creates or deletes them, with the service role, which
--                    needs no rule.
--   storage.objects  20261203000000  listing_images_owner_*, profile_assets_member_*,
--                    message_images_participant_* and message_images_owner_delete.
--   conversations    Only the server writes threads and participants (messaging-server.ts), so
--                    they have no write rule at all.
--
-- Everything the app does is still allowed by the rules above or done by the server. A database built from these migrations never
-- had them, so there this changes nothing.
-- ============================================================

DROP POLICY IF EXISTS "Service role can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Service role can delete notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can read own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;

DROP POLICY IF EXISTS "Anyone can view listing images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload listing images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own listing images" ON storage.objects;

DROP POLICY IF EXISTS "Anyone can view profile assets" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own member assets" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own member assets" ON storage.objects;

DROP POLICY IF EXISTS "Thread participants can read images" ON storage.objects;
DROP POLICY IF EXISTS "Thread participants can upload images" ON storage.objects;
DROP POLICY IF EXISTS "Thread participants can delete images" ON storage.objects;

DROP POLICY IF EXISTS "message_threads_insert_creator" ON public.message_threads;
DROP POLICY IF EXISTS "message_threads_update_participants" ON public.message_threads;
DROP POLICY IF EXISTS "message_thread_participants_insert_creator" ON public.message_thread_participants;
DROP POLICY IF EXISTS "message_thread_participants_update_thread" ON public.message_thread_participants;
