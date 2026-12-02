import React from 'react';

/**
 * What a route shows while its page renders: the `loading.tsx` of every top-level segment
 * re-exports it.
 *
 * There is deliberately no `(frontend)/loading.tsx`. A loading boundary at the group's root wraps
 * every page in `<Suspense>`, and once its fallback streams the response is committed to HTTP 200,
 * so a `notFound()` from a bad listing, shop, member or category URL still answered 200. Those
 * four routes resolve existence in their segment `layout.tsx`, above their own `loading.tsx`, so
 * a missing one fails before anything streams and gets a real 404.
 */
export default function RouteLoading() {
  return (
    <div style={{ padding: 'var(--spacing-800)', textAlign: 'center' }}>
      <p>Loading...</p>
    </div>
  );
}
