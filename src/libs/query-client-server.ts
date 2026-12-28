import 'server-only';
import { QueryClient } from '@tanstack/react-query';

/**
 * A query client for one server render, to prefetch a page's primary query into.
 *
 * The page dehydrates it into a `HydrationBoundary` and the browser's client (`query-client.ts`)
 * adopts the data under the same key, so the first paint has the data and the hook does not
 * fetch on mount. Never shared between requests: a new client per render is what keeps one
 * member's prefetched data out of another member's page. Nothing here goes into a shared cache
 * (`'use cache'`, `unstable_cache`, `fetch` caching): personalized reads use the user-scoped
 * Supabase client with the request's cookies, so RLS applies exactly as it does to the API route.
 *
 * `staleTime` matches the browser's default (60 s) so hydrated data counts as fresh on mount.
 * `retry: false`: a failed prefetch is left out of the dehydrated state (TanStack's default) and
 * the browser fetches as it did before — a retry would only hold up the HTML.
 */
export function makeServerQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: false,
      },
    },
  });
}
