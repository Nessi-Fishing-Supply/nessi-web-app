'use client';

import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

export type IntentLinkProps = Omit<ComponentProps<typeof Link>, 'prefetch'>;

/**
 * A `next/link` that prefetches on intent, not on sight: nothing when it scrolls into view, the
 * route's default prefetch the moment the pointer enters it, it takes focus, or a finger lands on
 * it (Next.js 16 "Hover-triggered prefetch", `prefetch={false}` until intent, then `null`).
 *
 * For links that come in numbers: listing, shop and member cards in grids and strips, and rows in
 * long lists. A grid of 24 cards otherwise asks the server for 24+ dynamic renders while the page
 * is still painting its LCP on a phone (audit P-10). Primary navigation (the top bar, tab bar,
 * a page's one main action) keeps the plain `Link` and its viewport prefetch.
 *
 * Renders exactly what `Link` renders (one `<a>`), so markup, accessible names and the click
 * behavior are unchanged; the caller's own handlers still run.
 */
export default function IntentLink({
  onMouseEnter,
  onFocus,
  onTouchStart,
  ...props
}: IntentLinkProps) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      {...props}
      prefetch={intent ? null : false}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
    />
  );
}
