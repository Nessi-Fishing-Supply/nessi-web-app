'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import styles from './reveal.module.scss';

interface RevealProps {
  children: ReactNode;
  /**
   * Position within a batch entering together. Capped at MAX_STAGGER so a long grid does not
   * crawl — six steps of delay is a rhythm, sixteen is a wait.
   */
  index?: number;
  className?: string;
}

/** Beyond this, extra items share the last delay rather than adding to it. */
const MAX_STAGGER = 6;

/**
 * Fades content in as it scrolls into view, staggered within a batch.
 *
 * **The contract is that it fails open**, and that is the only thing in here worth being careful
 * about. The hidden state lives under `[data-reveal='ready']`, an attribute this component sets
 * after mounting. No JavaScript means no attribute, which means no hidden state, which means the
 * content is simply visible. A reveal written the obvious way — start at `opacity: 0` in CSS and
 * clear it from script — is one failed observer away from a permanently invisible page, which is
 * exactly the class of defect this codebase keeps finding: valid, compiling, wrong only at runtime.
 *
 * Anything already on screen when the component mounts is never hidden at all. It is measured
 * before the first paint, so content above the fold cannot flash out and back in.
 *
 * Only `opacity` and `transform` animate. Both composite, so a page of these causes no layout work
 * and no cumulative layout shift. Reduced motion needs no special handling here: the global reset
 * in `globals.scss` drops every transition to 0.01ms, which lands on the visible end state.
 */
export default function Reveal({ children, index = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'unset' | 'ready' | 'shown'>('unset');

  /**
   * Measured in a ref callback rather than an effect, which is both React's recommendation for
   * reading the DOM on mount and the only way to decide before the browser paints. Anything already
   * on screen is set straight to `shown`, so above-fold content can never flash out and back in.
   */
  const measure = useCallback((node: HTMLDivElement | null) => {
    ref.current = node;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      setState('shown');
      return;
    }

    setState(node.getBoundingClientRect().top < window.innerHeight ? 'shown' : 'ready');
  }, []);

  useEffect(() => {
    if (state !== 'ready') return;
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setState('shown');
          observer.disconnect();
        }
      },
      /**
       * Asymmetric on purpose, and the top margin is load-bearing.
       *
       * An observer fires on threshold CROSSINGS. Jump to the end of a long page — the End key, a
       * scrollbar drag, an anchor link — and an element goes from below the viewport to above it
       * without ever intersecting, so the callback never runs and the content stays hidden for
       * good. Measured: scrolling straight to the bottom of Home left two blocks invisible.
       *
       * Extending the root far upward turns the question into "is this element still below the
       * fold?", which is the question actually being asked. Anything at or above the viewport
       * counts as intersecting and reveals. The negative bottom keeps the original intent: start
       * the fade just before the top edge arrives, so it finishes rather than animating under the
       * reader's eye.
       */
      { rootMargin: '9999px 0px -8% 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [state]);

  return (
    <div
      ref={measure}
      className={[styles.reveal, className].filter(Boolean).join(' ')}
      data-reveal={state === 'unset' ? undefined : state}
      style={{ '--reveal-index': Math.min(index, MAX_STAGGER) } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
