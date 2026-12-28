-- ============================================================
-- Search: index the category, weight the fields, rank by relevance
-- ============================================================
--
-- Audit finding B3: "reel" returned 5 of 11 reels and two rods, because the
-- category was not in `search_vector` and every field weighed the same. This
-- migration:
--
-- 1. Rebuilds the generated `search_vector` with the category's label in both
--    singular and plural form ("reel" and "reels" both reach the Reels
--    category), and weights it: title and category A, brand and model B,
--    description D. A rod whose description mentions a reel now ranks below
--    every reel. `other` contributes no words, so searching "other" does not
--    return the whole Other category.
--
--    The category is spelled out with a CASE over the enum rather than
--    `category::text`, because an enum-to-text cast is not immutable and a
--    generated column requires an immutable expression.
--
--    `SET EXPRESSION` (Postgres 17) rewrites the table, so every existing row
--    is backfilled and the GIN index rebuilt in this statement.
--
-- 2. Adds `search_listings(search_query)`, which takes a `to_tsquery` string
--    (the route builds one with a `:*` prefix on every word, so "ree" finds
--    reels) and returns matching listings ordered by rank. It is SECURITY
--    INVOKER, so the caller's RLS applies exactly as for a table read; the
--    route layers its status, deleted and facet filters on top.
-- ============================================================

ALTER TABLE public.listings
  ALTER COLUMN search_vector SET EXPRESSION AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(
      to_tsvector(
        'english',
        CASE category
          WHEN 'rods' THEN 'rod rods'
          WHEN 'reels' THEN 'reel reels'
          WHEN 'lures' THEN 'lure lures'
          WHEN 'flies' THEN 'fly flies'
          WHEN 'tackle' THEN 'tackle'
          WHEN 'line' THEN 'line'
          WHEN 'apparel' THEN 'apparel'
          WHEN 'electronics' THEN 'electronic electronics'
          WHEN 'watercraft' THEN 'watercraft'
          ELSE ''
        END
      ),
      'A'
    ) ||
    setweight(to_tsvector('english', coalesce(brand, '') || ' ' || coalesce(model, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'D')
  );

CREATE OR REPLACE FUNCTION public.search_listings(search_query text)
RETURNS SETOF public.listings
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT l.*
  FROM public.listings AS l,
       to_tsquery('english', search_query) AS q
  WHERE l.search_vector @@ q
  ORDER BY ts_rank(l.search_vector, q) DESC, l.published_at DESC NULLS LAST, l.id
$$;

COMMENT ON FUNCTION public.search_listings(text) IS
  'Listings matching a to_tsquery string, best match first. Callers add status and facet filters.';

GRANT EXECUTE ON FUNCTION public.search_listings(text) TO anon, authenticated, service_role;
