import React from 'react';

import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';

import styles from './route-loading.module.scss';

/**
 * What a route shows while its page renders: the `loading.tsx` of every top-level segment
 * re-exports it. A skeleton in the shape of a page — a title, then blocks — rather than a bare
 * "Loading..." line, which was the one loading state left in the app that was not a skeleton.
 *
 * There is deliberately no `(frontend)/loading.tsx`. A loading boundary at the group's root wraps
 * every page in `<Suspense>`, and once its fallback streams the response is committed to HTTP 200,
 * so a `notFound()` from a bad listing, shop, member, category or shop-invite URL still answered
 * 200. Those five routes resolve existence in their segment `layout.tsx`, above their own
 * `loading.tsx` (and with no `loading.tsx` in the folder above), so a missing one fails before
 * anything streams and gets a real 404. Home therefore has no route
 * fallback by design; its sections render their own skeletons.
 */
export default function RouteLoading() {
  return (
    <SkeletonGroup label="Loading" className={styles.page}>
      <SkeletonText width="40%" size="lg" />
      <Skeleton height="spacing-1200" radius="lg" />
      <Skeleton height="dimension-sm" radius="lg" />
      <Skeleton height="thumb-2xl" radius="lg" />
    </SkeletonGroup>
  );
}
