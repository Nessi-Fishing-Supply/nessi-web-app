-- ============================================================
-- Migration: grant_table_privileges
-- Created: 2026-09-08
--
-- WHY THIS FILE EXISTS
--
-- The migration history never granted table privileges to the API roles.
-- On the hosted project those grants came from the pre-migration Drizzle
-- setup, so nobody noticed. Replayed into a fresh database, every table
-- ended up with only REFERENCES/TRIGGER/TRUNCATE for `anon` and
-- `authenticated` — no SELECT, no INSERT — and PostgREST answered every
-- request with:
--
--   42501  permission denied for table listings
--
-- So the stack would start and the app could read nothing. This is the
-- second half of the same defect the genesis migration fixes: the
-- repository could not rebuild its own database.
--
-- SAFETY
--
-- Broad grants plus RLS is Supabase's own model — privileges make a table
-- reachable, policies decide which rows. Verified before writing this:
-- all 27 tables in `public` have RLS enabled, so nothing is exposed by
-- the grant itself. A table added later without RLS would be, which is
-- why that check belongs in review for any new table.
--
-- Idempotent, and a no-op on the hosted project, which already has these.
-- ============================================================

-- ============================================================
-- 1. Schema usage
-- ============================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- ============================================================
-- 2. Existing objects
-- ============================================================

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- ============================================================
-- 3. Future objects
-- ============================================================

-- So a table created by a later migration is reachable without anyone
-- having to remember this file exists.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
