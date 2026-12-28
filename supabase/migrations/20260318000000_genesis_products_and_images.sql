-- ============================================================
-- Migration: genesis_products_and_images
-- Created: 2026-09-08 (backdated to sort first)
--
-- WHY THIS FILE EXISTS
--
-- The migration history had no beginning. `products` and `product_images`
-- were created by Drizzle before the Supabase migration (see
-- docs/superpowers/specs/2026-03-18-drizzle-to-supabase-migration-design.md),
-- so no file ever created them — yet three migrations reference them:
--
--   20260319000000_create_profiles_table.sql   adds RLS to products
--   20260320000004_modify_products_dual_fk.sql alters them
--   20260321100000_listings_schema.sql         renames them to
--                                              listings / listing_photos
--
-- The consequence was that `supabase start` failed on the first migration
-- with `relation "products" does not exist`, so the database could not be
-- stood up from the repository at all — no local development, no fresh
-- environment, no recovery from the migration history.
--
-- This file supplies only the pre-rename shape those three migrations
-- need. Everything else about the modern schema is added by the
-- migrations that follow, which already use ADD COLUMN IF NOT EXISTS.
--
-- On a database that already has `listings` these tables were renamed long ago, and
-- IF NOT EXISTS would not see that: it would create both again, empty. So the whole
-- file is skipped there.
-- ============================================================

DO $$
BEGIN
  IF to_regclass('public.listings') IS NOT NULL THEN
    RETURN;
  END IF;

  CREATE TABLE IF NOT EXISTS public.products (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        REFERENCES auth.users(id) ON DELETE CASCADE,
    title       TEXT        NOT NULL,
    description TEXT,
    price       NUMERIC,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS public.product_images (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID        NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    image_url  TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS idx_products_user_id
    ON public.products (user_id);

  CREATE INDEX IF NOT EXISTS idx_product_images_product_id
    ON public.product_images (product_id);
END $$;
