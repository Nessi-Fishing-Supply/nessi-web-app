-- ============================================================
-- Migration: genesis_webhook_events
-- Created: 2026-09-08 (backdated to sort with the other genesis repair)
--
-- WHY THIS FILE EXISTS
--
-- `webhook_events` exists on the hosted project and the code depends on
-- it — it is how Stripe webhook deduplication works — but no migration
-- ever created it. It was made outside the migration history, like
-- `products` before it, so a database rebuilt from this repository had no
-- such table and `pnpm typecheck` failed on src/types/webhook.ts.
--
-- The shape below is taken from the feature's own documentation,
-- src/features/webhooks/CLAUDE.md, which describes every column.
--
-- RLS is enabled with NO policies, which is deliberate and matches that
-- document: webhook events are system-level, written only by the admin
-- client, and the service role bypasses RLS. No policy means no anon or
-- authenticated access at all.
--
-- Safe on the hosted project: IF NOT EXISTS throughout, so it creates
-- nothing there.
-- ============================================================

-- ============================================================
-- 1. Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      TEXT        NOT NULL UNIQUE,
  event_type    TEXT        NOT NULL,
  source        TEXT        NOT NULL,
  status        TEXT        NOT NULL DEFAULT 'received',
  payload       JSONB,
  error_message TEXT,
  processed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.webhook_events IS
  'Stripe webhook ingestion log and deduplication key. Written only by the admin client; RLS is on with no policies so nothing else can reach it.';

-- ============================================================
-- 2. Indexes
-- ============================================================

-- The dedupe check filters on event_id and status together.
CREATE INDEX IF NOT EXISTS idx_webhook_events_event_id_status
  ON public.webhook_events (event_id, status);

CREATE INDEX IF NOT EXISTS idx_webhook_events_created_at
  ON public.webhook_events (created_at DESC);

-- ============================================================
-- 3. Row Level Security
-- ============================================================

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
