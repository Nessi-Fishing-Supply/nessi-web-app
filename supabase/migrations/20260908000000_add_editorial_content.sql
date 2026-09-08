-- ============================================================
-- Migration: add_editorial_content
-- Phase: UI Overhaul SP2 (Home + Browse)
-- Created: 2026-09-08
--
-- Backs the Home front door's editorial blocks with real data
-- instead of repo constants: featured flags on listings and
-- shops, seller-authored highlight copy, and a maker_stories
-- table for the one genuinely authored block.
--
-- There is no platform-admin role in this schema, so writes here
-- are service-role only. Nothing gets a public write policy.
-- ============================================================

-- ============================================================
-- 1. Columns
-- ============================================================

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.listings.is_featured IS
  'Hand-picked for the Home hero. Never assume exactly one row is flagged: the reader falls back to the most-watched active listing, so a sold or deleted feature degrades instead of emptying the page.';

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;

-- The shop's own words, not editorial copy written about it. ShopHighlight renders this as its
-- quote, which keeps the text maintained by the people it describes.
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS tagline TEXT;

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS identity_tags TEXT[] NOT NULL DEFAULT '{}';

-- ============================================================
-- 2. Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS public.maker_stories (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id       UUID        NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  quote         TEXT        NOT NULL,
  narrative     TEXT        NOT NULL,
  author        TEXT        NOT NULL,
  image_url     TEXT        NOT NULL,
  image_caption TEXT,
  is_published  BOOLEAN     NOT NULL DEFAULT false,
  sort_order    INTEGER     NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.maker_stories IS
  'Long-form editorial for the Home page. shop_id cascades: a deleted shop takes its story with it. image_url currently references existing storage objects — if these ever become their own upload, DELETE /api/auth/delete-account must gain cleanup for them, because database triggers cannot reach the Storage API.';

-- ============================================================
-- 3. Indexes
-- ============================================================

-- Partial: the reader only ever asks for a flagged row that is still purchasable, so the index is
-- the size of the answer rather than the size of the table.
CREATE INDEX IF NOT EXISTS idx_listings_featured_active
  ON public.listings (is_featured)
  WHERE is_featured AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_shops_featured_active
  ON public.shops (is_featured)
  WHERE is_featured AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_maker_stories_published
  ON public.maker_stories (is_published, sort_order);

-- The fallback path orders active listings by watcher_count.
CREATE INDEX IF NOT EXISTS idx_listings_active_watchers
  ON public.listings (watcher_count DESC)
  WHERE status = 'active';

-- ============================================================
-- 4. Row Level Security
-- ============================================================

ALTER TABLE public.maker_stories ENABLE ROW LEVEL SECURITY;

-- Read is public and limited to published rows. There is deliberately NO insert, update or delete
-- policy: with RLS enabled and no permissive policy, every non-service-role write is denied. That
-- is what "edited in the Supabase dashboard" means in practice, and it means a leaked publishable
-- key cannot author the front page.
DROP POLICY IF EXISTS "maker_stories_public_select" ON public.maker_stories;

CREATE POLICY "maker_stories_public_select"
  ON public.maker_stories FOR SELECT
  TO anon, authenticated
  USING (is_published);

-- ============================================================
-- 5. Triggers
-- ============================================================

-- Reuses the generic handle_updated_at() function from the profiles migration.
DROP TRIGGER IF EXISTS on_maker_stories_updated_at ON public.maker_stories;

CREATE TRIGGER on_maker_stories_updated_at
  BEFORE UPDATE ON public.maker_stories
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
