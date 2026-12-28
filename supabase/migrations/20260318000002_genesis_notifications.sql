-- ============================================================
-- Migration: genesis_notifications
-- Created: 2026-09-08 (backdated to sort with the other genesis repair)
--
-- WHY THIS FILE EXISTS
--
-- Another object that exists on the hosted project but that no migration
-- ever created, found by rebuilding the database from this repository and
-- watching `pnpm typecheck` fail:
--
--   notifications — the whole notifications feature reads and writes it;
--                   nothing ever created it.
--
-- The companion gap, `message_type` missing its 'image' value, is fixed in
-- 20260908000002 instead: message_type is not created until the messaging
-- migration, so an ALTER TYPE here would run before the type exists.
--
-- The notifications shape below is taken from that feature's own
-- documentation, src/features/notifications/CLAUDE.md.
--
-- Safe on the hosted project: IF NOT EXISTS throughout, and the enum value
-- is added conditionally.
-- ============================================================

-- ============================================================
-- 1. Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type       TEXT        NOT NULL,
  title      TEXT,
  body       TEXT,
  data       JSONB,
  link       TEXT,
  is_read    BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.notifications IS
  'In-app activity feed. Capped at 100 rows per user in createNotificationServer, not by a constraint here.';

-- ============================================================
-- 2. Indexes
-- ============================================================

-- Serves both the unread badge count and the paginated feed.
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON public.notifications (user_id, is_read, created_at DESC);

-- ============================================================
-- 3. Row Level Security
-- ============================================================

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Read and mark-as-read are the owner's. There is deliberately no INSERT
-- policy: notifications are created for OTHER people by server code using
-- the admin client, so an insert policy would only let a user forge
-- notifications for themselves.
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;

CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
