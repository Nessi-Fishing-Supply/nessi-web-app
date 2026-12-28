-- ============================================================
-- Migration: message_type_image
-- Created: 2026-09-08
--
-- `src/features/messaging/hooks/use-send-images.ts` sends messages with
-- type 'image', but the message_type enum never contained that value —
-- another object added to the hosted project outside the migration
-- history. Found by rebuilding the database from this repository, where
-- `pnpm typecheck` rejected the literal.
--
-- Sorted after 20260330000000_create_messaging.sql, which creates the
-- type. Adding the value is idempotent and a no-op on hosted.
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'message_type' AND e.enumlabel = 'image'
  ) THEN
    ALTER TYPE public.message_type ADD VALUE 'image';
  END IF;
END $$;
