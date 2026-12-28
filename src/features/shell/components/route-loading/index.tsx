import React from 'react';

import { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';

import { TitleBone } from './parts';
import styles from './route-loading.module.scss';

/**
 * What a route shows while its page renders, when the route has no shape of its own to show: a
 * title and a few lines of text on the page column (the info pages, the linear flows). Every route
 * with a layout has its own `loading.tsx` in that layout's boxes, built from `./parts` and this
 * folder's stylesheet; the account area's is `./dashboard-loading`.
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
      <TitleBone width="40%" />
      <span className={styles.lines}>
        <SkeletonText />
        <SkeletonText width="92%" />
        <SkeletonText width="96%" />
        <SkeletonText width="60%" />
      </span>
      <span className={styles.lines}>
        <SkeletonText width="88%" />
        <SkeletonText />
        <SkeletonText width="45%" />
      </span>
    </SkeletonGroup>
  );
}
