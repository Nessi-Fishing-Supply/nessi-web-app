'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import { clampIndex, indexForKey, indexFromScroll, stepIndex } from './snap-index';

interface Options {
  count: number;
  /** The slide shown on mount, and again every time the track remounts (a reopened viewer). */
  initialIndex?: number;
  /** Prev/next and the arrow keys wrap around the ends. A swipe still stops at the ends. */
  loop?: boolean;
}

/**
 * The longest a smooth programmatic scroll is trusted to take. Past it (or on `scrollend`, or the
 * moment the person touches, clicks or wheels the track) the scroll position is read again.
 */
const SETTLE_MS = 900;
/** A mouse must travel this far before a press becomes a drag; less is still a click. */
const DRAG_THRESHOLD_PX = 6;
/** A drag past this share of a slide moves to the neighbor even if it is released short of half. */
const THROW_RATIO = 0.15;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * State and controls for a `SnapTrack`: which slide is showing, and `scrollTo` / `next` / `prev`
 * / `onKeyDown` to move it. The browser does the swiping (CSS scroll-snap); this only reads where
 * it landed.
 *
 * Cheap by construction, for INP: one passive scroll listener, read at most once per animation
 * frame, and React state is set only when the index actually changes, never per scroll frame.
 * Reading `scrollLeft` and `clientWidth` in that frame writes nothing, so it cannot thrash layout.
 *
 * A smooth `scrollTo` passes over every slide between here and there; the index jumps straight to
 * the target and the slides it flies past are ignored, so a counter does not tick through them
 * and lazily mounted photos in between are not fetched.
 *
 * A mouse can drag the track too (touch, pen and trackpads already scroll it natively). The drag
 * turns snapping off and moves `scrollLeft` with the pointer, then settles on the nearest slide,
 * or the neighbor once it was pulled past `THROW_RATIO` of a slide. The click that ends a drag is
 * swallowed, so dragging a slide never also opens it. A press inside `[data-snap-nodrag]` (a
 * zoomed photo that pans instead) is left alone.
 */
export function useSnapCarousel({ count, initialIndex = 0, loop = false }: Options) {
  // The element twice: state, so effects re-run when it mounts (a portal opens later than the
  // component that owns the hook); a ref, so handlers can scroll it without mutating state.
  const [track, setTrackState] = useState<HTMLDivElement | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const setTrack = useCallback((node: HTMLDivElement | null) => {
    elementRef.current = node;
    setTrackState(node);
  }, []);
  const [index, setIndex] = useState(() => clampIndex(initialIndex, count));
  const indexRef = useRef(index);
  const pendingRef = useRef<number | null>(null);
  const settleRef = useRef<number | undefined>(undefined);

  const commit = useCallback((next: number) => {
    if (next === indexRef.current) return;
    indexRef.current = next;
    setIndex(next);
  }, []);

  // A freshly mounted track starts on the initial slide, placed before paint (no visible jump).
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const start = clampIndex(initialIndex, count);
    pendingRef.current = null;
    element.scrollLeft = start * element.clientWidth;
    commit(start);
    // Only when the track itself mounts: a new `count` or `initialIndex` while it is on screen
    // must not yank the person back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track]);

  useEffect(() => {
    if (!track) return;
    let frame = 0;
    // Read once, not per frame: a style read inside the scroll frame could force a recalc.
    const rtl = getComputedStyle(track).direction === 'rtl';

    const read = () => {
      frame = 0;
      const next = indexFromScroll(track.scrollLeft, track.clientWidth, count, rtl);
      if (next === null) return;
      if (pendingRef.current !== null) {
        if (next !== pendingRef.current) return;
        pendingRef.current = null;
      }
      commit(next);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    const release = () => {
      pendingRef.current = null;
    };
    const onScrollEnd = () => {
      release();
      read();
    };

    const passive = { passive: true } as const;
    track.addEventListener('scroll', onScroll, passive);
    track.addEventListener('scrollend', onScrollEnd, passive);
    track.addEventListener('touchstart', release, passive);
    track.addEventListener('pointerdown', release, passive);
    track.addEventListener('wheel', release, passive);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('scrollend', onScrollEnd);
      track.removeEventListener('touchstart', release);
      track.removeEventListener('pointerdown', release);
      track.removeEventListener('wheel', release);
    };
  }, [track, count, commit]);

  useEffect(() => () => window.clearTimeout(settleRef.current), []);

  const scrollTo = useCallback(
    (target: number, { smooth = true }: { smooth?: boolean } = {}) => {
      const next = clampIndex(target, count);
      const element = elementRef.current;
      if (!element) {
        commit(next);
        return;
      }
      const behavior: ScrollBehavior = smooth && !prefersReducedMotion() ? 'smooth' : 'auto';
      window.clearTimeout(settleRef.current);
      if (behavior === 'smooth') {
        pendingRef.current = next;
        settleRef.current = window.setTimeout(() => {
          pendingRef.current = null;
        }, SETTLE_MS);
      } else {
        pendingRef.current = null;
      }
      commit(next);
      const rtl = getComputedStyle(element).direction === 'rtl';
      element.scrollTo({ left: (rtl ? -1 : 1) * next * element.clientWidth, behavior });
    },
    [count, commit],
  );

  /** Move one slide. A wrap (with `loop`) jumps rather than flying back over every slide. */
  const step = useCallback(
    (delta: number) => {
      const from = indexRef.current;
      const next = stepIndex(from, delta, count, loop);
      const wrapped = delta > 0 ? next < from : next > from;
      scrollTo(next, { smooth: !wrapped });
    },
    [count, loop, scrollTo],
  );

  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);

  /**
   * Arrow keys page, Home and End jump. Returns the target index (or `null` for a key it does not
   * handle) so a caller can move focus along with the slide.
   */
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent | KeyboardEvent): number | null => {
      const from = indexRef.current;
      const target = indexForKey(event.key, from, count, loop);
      if (target === null) return null;
      event.preventDefault();
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        step(event.key === 'ArrowRight' ? 1 : -1);
      } else {
        scrollTo(target);
      }
      return target;
    },
    [count, loop, scrollTo, step],
  );

  // Mouse drag. Listeners on the element, not React props, so a consumer's own handlers stay theirs.
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    let drag: {
      id: number;
      startX: number;
      startY: number;
      startScroll: number;
      startIndex: number;
      active: boolean;
    } | null = null;
    let swallowClick = false;

    const onPointerDown = (event: PointerEvent) => {
      swallowClick = false;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if ((event.target as Element | null)?.closest?.('[data-snap-nodrag]')) return;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startScroll: element.scrollLeft,
        startIndex: indexRef.current,
        active: false,
      };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      if (!drag.active) {
        const dy = event.clientY - drag.startY;
        if (Math.abs(dx) < DRAG_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy)) return;
        drag.active = true;
        element.dataset.dragging = 'true';
        element.style.scrollSnapType = 'none';
        try {
          element.setPointerCapture(drag.id);
        } catch {
          // A pointer the browser no longer tracks; the drag still works without capture.
        }
      }
      element.scrollLeft = drag.startScroll - dx;
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { active, startX, startIndex } = drag;
      drag = null;
      if (!active) return;
      swallowClick = event.type === 'pointerup';
      delete element.dataset.dragging;
      element.style.scrollSnapType = '';
      const dx = event.clientX - startX;
      const throwDistance = element.clientWidth * THROW_RATIO;
      let target = indexFromScroll(element.scrollLeft, element.clientWidth, count) ?? startIndex;
      if (dx <= -throwDistance) target = Math.max(target, startIndex + 1);
      else if (dx >= throwDistance) target = Math.min(target, startIndex - 1);
      scrollTo(target);
    };
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };
    // A photo's native image drag would steal the gesture.
    const onDragStart = (event: DragEvent) => event.preventDefault();

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerUp);
    element.addEventListener('click', onClick, true);
    element.addEventListener('dragstart', onDragStart);
    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerUp);
      element.removeEventListener('click', onClick, true);
      element.removeEventListener('dragstart', onDragStart);
    };
  }, [track, count, scrollTo]);

  return { setTrack, track, index, scrollTo, next, prev, onKeyDown };
}
