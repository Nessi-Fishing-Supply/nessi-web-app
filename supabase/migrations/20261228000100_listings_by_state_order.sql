-- ============================================================
-- Browse: "Near me" sort (nearest state first)
-- ============================================================
--
-- A listing says where it is as a state and a city name; it has no
-- coordinates. "Near me" therefore orders listings by how far the viewer is
-- from the middle of each listing's state: their own state first, then the
-- next nearest, and so on, newest first inside a state.
--
-- That order is "state A, then state B, then state C ...", which the REST
-- query builder cannot express (it orders by columns, not by a list). This
-- migration adds the one function that can. The application works out the
-- list of states, nearest first, from the same table of state centers the
-- Home page uses (`src/features/personalization/config/state-geo.ts`) and
-- passes it in, so there is one copy of that table and none in SQL.
--
-- Additive only: one function. No table, column, index, policy, trigger or
-- row is changed.
--
-- `listings_by_state_order(state_order, search_query)`
--
--   * Returns listings a shopper can see: active, visible and not deleted.
--   * `state_order` is two-letter state codes, nearest first. A listing in a
--     state that is not in the list, or with no state, comes last.
--   * `search_query` is optional: a `to_tsquery` string (the search route
--     builds it from letters and digits only), to keep only listings that
--     match a keyword, exactly as `search_listings` matches it.
--   * It returns whole `listings` rows, so the route chains its ordinary
--     filters (category, condition, price, attributes ...), its count and
--     its paging onto it, the way it already does with `search_listings`.
--   * SECURITY INVOKER: it reads `listings` as the caller, so row level
--     security applies as it does to a table read.
--   * Ties (same state, same publish time) fall back to the id, so the order
--     is total and paging never repeats or skips a listing.

CREATE OR REPLACE FUNCTION public.listings_by_state_order(
  state_order text[],
  search_query text DEFAULT NULL
)
RETURNS SETOF public.listings
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT l.*
  FROM public.listings AS l
  WHERE l.status = 'active'
    AND l.deleted_at IS NULL
    AND l.is_visible
    AND (
      search_query IS NULL
      OR l.search_vector @@ pg_catalog.to_tsquery('english', search_query)
    )
  ORDER BY
    pg_catalog.array_position(state_order, pg_catalog.upper(l.location_state)) NULLS LAST,
    l.published_at DESC NULLS LAST,
    l.id
$$;

COMMENT ON FUNCTION public.listings_by_state_order(text[], text) IS
  'Active, visible listings ordered by the position of their state in state_order (nearest first), then newest. Backs the Browse "Near me" sort.';

GRANT EXECUTE ON FUNCTION public.listings_by_state_order(text[], text) TO anon, authenticated, service_role;
