'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';

import Button from '@/components/controls/button';
import ProgressBar from '@/components/layout/progress-bar';

import styles from './pagination.module.scss';
import { formatCount } from '@/features/shared/utils/format';

/**
 * Pagination — the design system's "Pagination & Load More" molecule.
 *
 * The DS names four parts and the old `InfiniteScroll` shipped exactly one of them. All four are
 * here:
 *
 * 1. a results counter — "Showing 24 of 284",
 * 2. a thin progress bar showing how much of the result set is on screen,
 * 3. a manual **Load more** button,
 * 4. a loading slot the caller fills with whatever placeholder suits its own content.
 *
 * The button is an accessibility requirement, not a decoration. An observer sentinel only fires
 * when it is scrolled into view, and a keyboard user tabbing through a grid never scrolls it into
 * view — so on `/search` and `/category` the results simply ended. The button is the manual
 * fallback the DS asks for and the only way to reach page two without a pointer.
 *
 * The loading state is a SLOT rather than a hardcoded grid of listing skeletons. That hardcoding
 * is why notifications and messages each wrote their own version of this component.
 */

interface PaginationProps {
  /** The results themselves. Rendered before the controls when loading down, after when up. */
  children?: ReactNode;
  onLoadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
  /** Size of the whole result set. Counter and progress bar appear only when both are given. */
  total?: number;
  /** How many results are on screen right now. */
  loaded?: number;
  /**
   * `down` is a browse grid growing towards the bottom of the page. `up` is a message thread
   * loading older content above what you are reading.
   */
  direction?: 'down' | 'up';
  /** The scrolling element, when it is not the viewport — a chat pane, a scrolling panel. */
  scrollRoot?: RefObject<HTMLElement | null>;
  /** Placeholder shown while the next page is in flight. */
  renderLoading?: () => ReactNode;
  loadMoreLabel?: string;
  /** Shown once there is nothing left to load. Omit to say nothing. */
  endMessage?: string;
  /** Turn the observer off and rely on the button alone. */
  autoLoad?: boolean;
}

export default function Pagination({
  children,
  onLoadMore,
  hasMore,
  isLoading,
  total,
  loaded,
  direction = 'down',
  scrollRoot,
  renderLoading,
  loadMoreLabel = 'Load More',
  endMessage,
  autoLoad = true,
}: PaginationProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  const hasMoreRef = useRef(hasMore);
  const isLoadingRef = useRef(isLoading);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  useEffect(() => {
    if (!autoLoad) return;
    const sentinel = sentinelRef.current;
    // No observer, no auto-load — the Load more button is a complete fallback on its own, which is
    // the same reason it exists for keyboard users.
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    // The DS asks for auto-load "at 80% scroll depth". A percentage rootMargin says that in the
    // observer's own terms: the sentinel sits at the end of the content, and growing the root by a
    // quarter of its own height means the fetch starts while the last screenful is still being
    // read. Expressed as a ratio it holds on a phone and on a 1440px desktop alike, where the
    // fixed 200px margin this replaces meant something different on each.
    const rootMargin = direction === 'up' ? '25% 0px 0px 0px' : '0px 0px 25% 0px';

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && hasMoreRef.current && !isLoadingRef.current) {
          onLoadMoreRef.current();
        }
      },
      { root: scrollRoot?.current ?? null, rootMargin },
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [autoLoad, direction, scrollRoot]);

  // Narrowed once so the counter's two numbers are typed rather than asserted at each use.
  const counter =
    typeof total === 'number' && typeof loaded === 'number' && total > 0 ? { loaded, total } : null;

  const sentinel = <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />;

  // Nothing to show is nothing to render: an empty control block still carries its padding, which
  // on the message thread would open a dead gap above the first message.
  const showLoading = isLoading && !!renderLoading;
  const showEnd = !hasMore && !isLoading && !!endMessage;
  const hasControls = showLoading || !!counter || hasMore || showEnd;

  const controls = !hasControls ? null : (
    <div className={direction === 'up' ? styles.controlsUp : styles.controls}>
      {showLoading && <div className={styles.loading}>{renderLoading()}</div>}

      {counter && (
        <div className={styles.progress}>
          {/* Polite rather than role="status": the count is a running total, not an alert, and a
              live region here would interrupt a reader mid-listing on every fetch. */}
          <p className={styles.counter} aria-live="polite">
            Showing {formatCount(counter.loaded)} of {formatCount(counter.total)}
          </p>
          {/* The bar repeats the counter's meaning, so it is decorative and hidden rather than
              announced twice. Composed from the shared ProgressBar, thinned to the DS's 3px. */}
          <div aria-hidden="true" className={styles.progressBarWrap}>
            <ProgressBar
              value={counter.loaded}
              max={counter.total}
              className={styles.progressBar}
            />
          </div>
        </div>
      )}

      {/* The click is wrapped rather than passed straight through: Button hands its event to the
          handler, and a caller passing `fetchNextPage` would receive a MouseEvent as its options
          argument. */}
      {hasMore && (
        <Button variant="ghost" onClick={() => onLoadMore()} loading={isLoading}>
          {loadMoreLabel}
        </Button>
      )}

      {showEnd && (
        <p className={styles.endMessage} role="status">
          {endMessage}
        </p>
      )}
    </div>
  );

  // A fragment, not a wrapper. These controls drop into grids, flex columns and scroll panes that
  // already own their layout; an extra block element between a flex container and its children
  // silently rewrites it.
  if (direction === 'up') {
    return (
      <>
        {sentinel}
        {controls}
        {children}
      </>
    );
  }

  return (
    <>
      {children}
      {sentinel}
      {controls}
    </>
  );
}
