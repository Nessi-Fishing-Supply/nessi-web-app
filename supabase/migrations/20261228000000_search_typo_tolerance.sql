-- ============================================================
-- Search: tolerate misspellings ("reell" finds reels)
-- ============================================================
--
-- A search that matches nothing used to stop at "Nothing turned up for
-- 'reell'". This migration adds the database half of typo tolerance: one
-- function that takes what the shopper typed and returns, word by word, the
-- nearest term the marketplace actually has for sale. The search route calls
-- it only after the query as typed found nothing, then runs the normal search
-- with the corrected words, so filters, sorting, paging and ranking are the
-- ordinary ones.
--
-- Additive only: three functions and one index. No table, column, policy,
-- trigger or row is changed. `pg_trgm` is already enabled (in `public` on a
-- local stack, in `extensions` on hosted Supabase, which is why the functions
-- put both on their search_path).
--
-- 1. `search_edit_distance(a, b, max_distance)` — the number of single-letter
--    mistakes between two words: a letter added, dropped or replaced, or two
--    neighbors swapped (optimal string alignment, "Damerau-Levenshtein").
--    `fuzzystrmatch`'s `levenshtein` was not used because it counts a swap as
--    two mistakes, and swaps are the most common typo there is ("tackel",
--    "criox", "flourocarbon"). It stops early once `max_distance` is passed.
--
-- 2. `listing_search_text(title, brand, model, attributes)` — the text a
--    correction may come from, as one string: the title, brand, model and
--    the attribute values a seller picked ("Baitcasting", "Crankbait"), never
--    the attribute names. It exists so the index below and the function that
--    reads it are guaranteed to use the same expression.
--
-- 3. `listings_search_text_trgm_idx` — a trigram index over that text for
--    listings a shopper can see (active, not deleted). It answers "which
--    listings contain something most like this word" without reading every
--    listing, so the cost of a correction stops growing with the catalog:
--    the function reads the 1,000 nearest listings and no more. Up to 1,000
--    active listings that is every listing, and the vocabulary is complete.
--    Past that it is the nearest 1,000, measured at about 60 ms per
--    misspelled word on 100,000 listings; a rare word can then be crowded
--    out by a common one that shares its first letters, and the next step is
--    a maintained table of distinct terms.
--
-- 4. `suggest_search_terms(q)` — one row per word of the corrected query:
--
--    * A word that already matches a listing's title, brand, model,
--      attributes or category (as a prefix, exactly how the search matches)
--      is returned unchanged. So is a stop word, a word with a digit in it
--      (a "2500" must never become a "3000") and a word under four letters.
--    * Otherwise the nearest word in the vocabulary within the allowance:
--      one mistake for a 4-6 letter word, two for 7 letters or more, and the
--      second mistake only when the first letter is right. Tested against
--      the seed catalog, two mistakes in a 6-letter word turned real words
--      into other real words ("marlin" -> "garmin", "sinker" -> "finder").
--      The vocabulary is the category names in singular and plural, and the
--      words of the titles, brands, models and attribute values of listings
--      that are for sale right now; descriptions are left out. Nearest wins;
--      ties go to a category name, then to a word of the same length, then
--      to the word more listings use.
--    * Two typed words that find nothing together but do as one word are
--      joined ("bait caster" -> "baitcaster"); a word with no near match
--      that splits into two words some listing has side by side is split
--      ("tacklebox" -> "tackle box"). Side by side, not merely both present:
--      "catfish" must not become the "Fish Cat" float tube.
--    * Every correction is checked against the search index before it is
--      returned, so a correction is always a term that finds something.
--
--    SECURITY INVOKER: it reads `listings` as the caller, so row level
--    security applies as it does to a table read, and it filters to active,
--    non-deleted listings itself (the same visibility the search applies).
--    It returns words only, never a listing.
-- ============================================================

CREATE OR REPLACE FUNCTION public.search_edit_distance(a text, b text, max_distance integer)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
STRICT
PARALLEL SAFE
SET search_path = ''
AS $$
DECLARE
  chars_a text[] := string_to_array(a, NULL);
  chars_b text[] := string_to_array(b, NULL);
  len_a integer := char_length(a);
  len_b integer := char_length(b);
  two_back integer[];
  previous integer[];
  current integer[];
  i integer;
  j integer;
  cell integer;
  row_best integer;
BEGIN
  IF abs(len_a - len_b) > max_distance THEN
    RETURN max_distance + 1;
  END IF;
  IF len_a = 0 OR len_b = 0 THEN
    RETURN least(greatest(len_a, len_b), max_distance + 1);
  END IF;

  -- previous[j + 1] is the distance between the first i - 1 letters of a and the first j of b.
  previous := array_fill(0, ARRAY[len_b + 1]);
  FOR j IN 1..len_b LOOP
    previous[j + 1] := j;
  END LOOP;
  current := previous;

  FOR i IN 1..len_a LOOP
    current[1] := i;
    row_best := i;

    FOR j IN 1..len_b LOOP
      cell := least(
        previous[j + 1] + 1,
        current[j] + 1,
        previous[j] + CASE WHEN chars_a[i] = chars_b[j] THEN 0 ELSE 1 END
      );
      -- Two neighboring letters swapped count once.
      IF i > 1 AND j > 1 AND chars_a[i] = chars_b[j - 1] AND chars_a[i - 1] = chars_b[j] THEN
        cell := least(cell, two_back[j - 1] + 1);
      END IF;
      current[j + 1] := cell;
      row_best := least(row_best, cell);
    END LOOP;

    -- A row's best never drops by more than the row before it allows, so once a whole row is
    -- over the allowance nothing later can come back under it.
    IF row_best > max_distance THEN
      RETURN max_distance + 1;
    END IF;

    two_back := previous;
    previous := current;
  END LOOP;

  RETURN least(previous[len_b + 1], max_distance + 1);
END;
$$;

COMMENT ON FUNCTION public.search_edit_distance(text, text, integer) IS
  'Single-letter mistakes between two words (added, dropped, replaced, or two neighbors swapped), capped at max_distance + 1.';

-- Immutable because every part is: text concatenation, and the attribute values read with the
-- fixed `simple` text search configuration (no stemming, no dictionary that could change).
-- `array_to_string` is only marked stable for arrays of types whose output can vary; this is an
-- array of text. Redefining this function means reindexing listings_search_text_trgm_idx.
CREATE OR REPLACE FUNCTION public.listing_search_text(
  title text,
  brand text,
  model text,
  attributes jsonb
)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT coalesce(title, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(model, '') || ' ' ||
         coalesce(
           array_to_string(
             tsvector_to_array(
               jsonb_to_tsvector('simple'::regconfig, attributes, '["string"]'::jsonb)
             ),
             ' '
           ),
           ''
         )
$$;

COMMENT ON FUNCTION public.listing_search_text(text, text, text, jsonb) IS
  'The text search corrections are drawn from, as one string. Backs listings_search_text_trgm_idx.';

-- `gist_trgm_ops` belongs to pg_trgm, so it is found in `public` or `extensions` (above). The
-- connection `supabase db push` uses does not look in `extensions` by itself.
DO $$
BEGIN
  PERFORM set_config('search_path', 'public, extensions', true);

  CREATE INDEX IF NOT EXISTS listings_search_text_trgm_idx
    ON public.listings
    USING gist (
      public.listing_search_text(title, brand, model, attributes) gist_trgm_ops (siglen = 64)
    )
    WHERE status = 'active' AND deleted_at IS NULL;
END $$;

CREATE OR REPLACE FUNCTION public.suggest_search_terms(q text)
RETURNS TABLE (ordinal integer, word text, suggestion text, distance integer, category text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
#variable_conflict use_column
DECLARE
  words text[];
  word_count integer;
  i integer := 1;
  slot integer := 0;
  typed text;
  following text;
  joined text;
  allowance integer;
  candidate record;
  chosen text;
  chosen_distance integer;
  chosen_category text;
  split_at integer;
  left_part text;
  right_part text;
BEGIN
  -- Nothing to correct in an empty query, and nobody types 200 characters or nine words by
  -- mistake: leave those to the search as typed.
  IF q IS NULL OR char_length(q) > 200 THEN
    RETURN;
  END IF;

  SELECT coalesce(array_agg(m.token[1] ORDER BY m.ord), '{}')
    INTO words
    FROM regexp_matches(lower(q), '[[:alnum:]]+', 'g') WITH ORDINALITY AS m(token, ord);

  word_count := coalesce(array_length(words, 1), 0);
  IF word_count = 0 OR word_count > 8 THEN
    RETURN;
  END IF;

  WHILE i <= word_count LOOP
    typed := words[i];
    slot := slot + 1;

    -- Two words that find nothing together but do as one: "bait caster" -> "baitcaster".
    IF i < word_count THEN
      following := words[i + 1];
      joined := typed || following;
      IF joined ~ '^[[:alpha:]]+$'
        AND char_length(joined) BETWEEN 5 AND 30
        AND length(to_tsvector('english', typed)) > 0
        AND length(to_tsvector('english', following)) > 0
        AND NOT EXISTS (
          SELECT 1 FROM public.listings AS l
          WHERE l.status = 'active' AND l.deleted_at IS NULL
            AND l.search_vector @@ to_tsquery('english', typed || ':* & ' || following || ':*')
        )
        AND EXISTS (
          SELECT 1 FROM public.listings AS l
          WHERE l.status = 'active' AND l.deleted_at IS NULL
            AND l.search_vector @@ to_tsquery('english', joined || ':*ABC')
        )
      THEN
        ordinal := slot;
        word := typed || ' ' || following;
        suggestion := joined;
        distance := 1;
        category := NULL;
        RETURN NEXT;
        i := i + 2;
        CONTINUE;
      END IF;
    END IF;

    allowance := CASE
      WHEN typed !~ '^[[:alpha:]]+$' THEN 0
      WHEN char_length(typed) < 4 OR char_length(typed) > 30 THEN 0
      WHEN char_length(typed) < 7 THEN 1
      ELSE 2
    END;

    chosen := typed;
    chosen_distance := 0;
    chosen_category := NULL;

    -- A word some listing's title, brand, model, attributes or category already matches (as a
    -- prefix, the way the search matches) is not a mistake; neither is a stop word, which the
    -- search ignores. Weights A-C leave the description out: a word that only turns up in
    -- somebody's description ("spines uncracked") must not stop "spining" becoming "spinning".
    IF allowance > 0
      AND length(to_tsvector('english', typed)) > 0
      AND NOT EXISTS (
        SELECT 1 FROM public.listings AS l
        WHERE l.status = 'active' AND l.deleted_at IS NULL
          AND l.search_vector @@ to_tsquery('english', typed || ':*ABC')
      )
    THEN
      FOR candidate IN
        WITH nearest AS (
          -- The listings whose text holds something most like the typed word: the trigram index
          -- walks them nearest first, so this reads 1,000 listings however large the catalog.
          SELECT public.listing_search_text(l.title, l.brand, l.model, l.attributes) AS doc
          FROM public.listings AS l
          WHERE l.status = 'active' AND l.deleted_at IS NULL
          ORDER BY typed <<-> public.listing_search_text(l.title, l.brand, l.model, l.attributes)
          LIMIT 1000
        ),
        listing_terms AS (
          SELECT t.term, count(*) AS listings
          FROM nearest AS n
          CROSS JOIN LATERAL (
            SELECT DISTINCT regexp_split_to_table(lower(n.doc), '[^[:alnum:]]+') AS term
          ) AS t
          WHERE char_length(t.term) BETWEEN greatest(3, char_length(typed) - allowance)
                                        AND char_length(typed) + allowance
            AND t.term ~ '^[[:alpha:]]+$'
          GROUP BY t.term
        ),
        category_terms AS (
          -- The same singular and plural forms `search_vector` indexes for each category.
          SELECT c.term, c.category
          FROM (
            VALUES
              ('rod', 'rods'), ('rods', 'rods'),
              ('reel', 'reels'), ('reels', 'reels'),
              ('lure', 'lures'), ('lures', 'lures'),
              ('fly', 'flies'), ('flies', 'flies'),
              ('tackle', 'tackle'),
              ('line', 'line'),
              ('apparel', 'apparel'),
              ('electronic', 'electronics'), ('electronics', 'electronics'),
              ('watercraft', 'watercraft')
          ) AS c(term, category)
          WHERE char_length(c.term) BETWEEN char_length(typed) - allowance
                                        AND char_length(typed) + allowance
        ),
        vocabulary AS (
          SELECT v.term, max(v.category) AS category, max(v.listings) AS listings
          FROM (
            SELECT lt.term, NULL::text AS category, lt.listings FROM listing_terms AS lt
            UNION ALL
            SELECT ct.term, ct.category, 0 FROM category_terms AS ct
          ) AS v
          GROUP BY v.term
        ),
        scored AS (
          -- Two mistakes are only accepted when the first letter is right ("marlin" is not a
          -- misspelled "garmin"). With a different first letter the only single mistakes are
          -- the four spelled out here, which also keeps the letter-by-letter comparison to the
          -- few words that share the typed word's first letter.
          SELECT v.term, v.category, v.listings,
                 CASE
                   WHEN left(v.term, 1) = left(typed, 1)
                     THEN public.search_edit_distance(typed, v.term, allowance)
                   WHEN substr(v.term, 2) = substr(typed, 2)
                     OR v.term = substr(typed, 2)
                     OR substr(v.term, 2) = typed
                     OR v.term = substr(typed, 2, 1) || left(typed, 1) || substr(typed, 3)
                     THEN 1
                   ELSE allowance + 1
                 END AS distance
          FROM vocabulary AS v
        )
        SELECT s.term, s.category, s.distance
        FROM scored AS s
        WHERE s.distance BETWEEN 1 AND allowance
        ORDER BY s.distance,
                 (s.category IS NOT NULL) DESC,
                 (char_length(s.term) = char_length(typed)) DESC,
                 s.listings DESC,
                 similarity(s.term, typed) DESC,
                 s.term
        LIMIT 5
      LOOP
        -- Only a term the search finds (the category's own listings, for a category name).
        IF length(to_tsvector('english', candidate.term)) > 0 AND EXISTS (
          SELECT 1 FROM public.listings AS l
          WHERE l.status = 'active' AND l.deleted_at IS NULL
            AND l.search_vector @@ to_tsquery('english', candidate.term || ':ABC')
        ) THEN
          chosen := candidate.term;
          chosen_distance := candidate.distance;
          chosen_category := candidate.category;
          EXIT;
        END IF;
      END LOOP;

      -- No near word: one word that should have been two ("tacklebox" -> "tackle box").
      IF chosen_distance = 0 AND char_length(typed) >= 6 THEN
        FOR split_at IN 3..char_length(typed) - 3 LOOP
          left_part := left(typed, split_at);
          right_part := substr(typed, split_at + 1);
          IF length(to_tsvector('english', left_part)) > 0
            AND length(to_tsvector('english', right_part)) > 0
            AND EXISTS (
              SELECT 1 FROM public.listings AS l
              WHERE l.status = 'active' AND l.deleted_at IS NULL
                AND l.search_vector @@
                    to_tsquery('english', left_part || ':ABC <-> ' || right_part || ':ABC')
            )
          THEN
            chosen := left_part || ' ' || right_part;
            chosen_distance := 1;
            EXIT;
          END IF;
        END LOOP;
      END IF;
    END IF;

    ordinal := slot;
    word := typed;
    suggestion := chosen;
    distance := chosen_distance;
    category := chosen_category;
    RETURN NEXT;
    i := i + 1;
  END LOOP;
END;
$$;

COMMENT ON FUNCTION public.suggest_search_terms(text) IS
  'A search query corrected word by word to the nearest term active listings contain. One row per word; suggestion equals word when nothing changed.';

GRANT EXECUTE ON FUNCTION public.search_edit_distance(text, text, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.listing_search_text(text, text, text, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.suggest_search_terms(text) TO anon, authenticated, service_role;
