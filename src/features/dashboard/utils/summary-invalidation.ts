import type { QueryClient } from '@tanstack/react-query';

/** Every summary, whatever the context: `['dashboard', 'summary', contextKey]`. */
export const DASHBOARD_SUMMARY_ROOT = ['dashboard', 'summary'] as const;

/**
 * Query-key families whose data the hub's summary is computed from. When any of them is
 * invalidated, by a mutation's `onSettled` or by a Realtime event in `SessionEffects`, the summary
 * is too: listings (counts, drafts), orders (to ship, held, released, buyer next steps), offers
 * and messages (section order, unread messages), watchlist (saved), follows (following),
 * notifications (unread, activity), members (is_seller, payouts), shops (pending invites) and
 * stripe (payouts ready).
 */
export const HUB_SOURCE_KEYS = new Set([
  'listings',
  'orders',
  'offers',
  'messages',
  'watchlist',
  'follows',
  'notifications',
  'members',
  'shops',
  'stripe',
]);

/**
 * Keeps the hub's summary honest without every mutation having to know it exists:
 * - any invalidation of a source family above invalidates the summary;
 * - any successful mutation invalidates it, which covers the optimistic ones that only write a
 *   single cache entry (the save heart, follow, mark-read) and invalidate nothing of their own.
 * Invalidation refetches only a mounted summary (the hub); elsewhere it just marks it stale, so
 * the next visit to the hub reads fresh numbers. Bursts are coalesced into one invalidation.
 * Returns the unsubscribe function.
 */
export function wireDashboardSummaryInvalidation(queryClient: QueryClient): () => void {
  let queued = false;
  const invalidate = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      void queryClient.invalidateQueries({ queryKey: [...DASHBOARD_SUMMARY_ROOT] });
    });
  };

  const offQueries = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'invalidate') return;
    const root = event.query.queryKey[0];
    if (typeof root === 'string' && HUB_SOURCE_KEYS.has(root)) invalidate();
  });
  const offMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success') invalidate();
  });
  return () => {
    offQueries();
    offMutations();
  };
}
