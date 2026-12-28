'use client';

import { useEffect, useState } from 'react';

/**
 * `pending` until the first measurement (the bar is mounted, invisible and inert), then `shown`
 * while the in-flow action is out of reach and `hidden` while it is on screen.
 */
export type BarPhase = 'pending' | 'shown' | 'hidden';

/** The in-flow action is on screen once this share of it is visible... */
const IN_VIEW_RATIO = 0.98;
/** ...and gone once less than this share is. Between the two the last answer stands. */
const OUT_OF_VIEW_RATIO = 0.75;

/**
 * After the bar flips, the next flip waits this long and then takes the latest answer: one
 * entrance or exit at a time, however the page is nudged around the threshold.
 */
export const FLIP_HOLD_MS = 240;

/** What the sticky TopBar covers, in px: the document's own scroll padding (globals.scss). */
function topInset(): number {
  return parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
}

/**
 * When the phone's purchase bar stands in for the page's own primary action.
 *
 * The bar shows whenever `anchor` (the in-flow Add to cart or Edit button) is not fully on screen:
 * scrolled off under the TopBar, or still below the fold when the page opens. It leaves the
 * moment the in-flow action is back, so the two are never on screen together and the action is
 * never out of reach. Before, the bar waited for the whole button block (Add to cart, Make an
 * offer and Message seller) to leave by the top, and never showed for a button below the fold.
 *
 * It also leaves at the end of the page: once the `<main>` around `anchor` has ended above the
 * viewport's bottom edge, what is on screen there is the site footer, and the bar would cover its
 * last lines. The page's own bottom padding is the bar's reserve up to that point.
 *
 * Two `IntersectionObserver`s and no scroll listener. The first paint is one of their callbacks,
 * so a button that starts below the fold gets its bar without a scroll.
 */
export function useBarVisibility(anchor: HTMLElement | null): BarPhase {
  const [phase, setPhase] = useState<BarPhase>('pending');

  useEffect(() => {
    if (!anchor || typeof IntersectionObserver === 'undefined') return;

    let actionInView: boolean | null = null;
    let pageEnded = false;
    let committed: boolean | null = null;
    let hold: ReturnType<typeof setTimeout> | null = null;

    function settle() {
      if (actionInView === null || hold) return;
      const show = !actionInView && !pageEnded;
      if (show === committed) return;
      committed = show;
      setPhase(show ? 'shown' : 'hidden');
      hold = setTimeout(() => {
        hold = null;
        settle();
      }, FLIP_HOLD_MS);
    }

    // The root is the viewport's bottom edge alone: while `main` crosses it, there is page left.
    // Created first, so on the first measurement its answer is in before the action's is (a page
    // restored at its footer never flashes the bar).
    const main = anchor.closest('main');
    const endObserver = main
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1];
            const floor = entry.rootBounds?.bottom ?? window.innerHeight;
            pageEnded = !entry.isIntersecting && entry.boundingClientRect.bottom <= floor;
            settle();
          },
          { rootMargin: '-100% 0px 0px 0px' },
        )
      : null;
    if (main) endObserver?.observe(main);

    // The root stops at the TopBar's lower edge: a button under the bar is not on screen.
    const actionObserver = new IntersectionObserver(
      (entries) => {
        const ratio = entries[entries.length - 1].intersectionRatio;
        if (ratio >= IN_VIEW_RATIO) actionInView = true;
        else if (ratio < OUT_OF_VIEW_RATIO || actionInView === null) actionInView = false;
        settle();
      },
      {
        rootMargin: `${-topInset()}px 0px 0px 0px`,
        threshold: [0, OUT_OF_VIEW_RATIO, IN_VIEW_RATIO, 1],
      },
    );
    actionObserver.observe(anchor);

    return () => {
      actionObserver.disconnect();
      endObserver?.disconnect();
      if (hold) clearTimeout(hold);
    };
  }, [anchor]);

  return phase;
}
