/**
 * The index math behind `useSnapCarousel`, kept pure so it is testable without a layout engine.
 * Every slide is one track width wide (`flex: 0 0 100%`), so a slide's offset is `index * width`.
 */

/**
 * The slide nearest the track's start edge for a scroll offset: it changes once the next slide is
 * more than half way in. `null` when there is nothing to measure (no layout yet, or no slides).
 * A right-to-left track reports a negative `scrollLeft`; `rtl` reads it by magnitude.
 */
export function indexFromScroll(
  scrollLeft: number,
  slideWidth: number,
  count: number,
  rtl = false,
): number | null {
  if (slideWidth <= 0 || count <= 0) return null;
  const offset = rtl ? Math.abs(scrollLeft) : scrollLeft;
  return clampIndex(Math.round(offset / slideWidth), count);
}

export function clampIndex(index: number, count: number): number {
  return Math.min(Math.max(index, 0), Math.max(count - 1, 0));
}

/** One slide forward (`delta` 1) or back (-1). Stops at the ends, or wraps with `loop`. */
export function stepIndex(index: number, delta: number, count: number, loop: boolean): number {
  if (count <= 0) return 0;
  const target = index + delta;
  if (loop) return ((target % count) + count) % count;
  return clampIndex(target, count);
}

/** The slide a key moves to: the arrows page, Home and End jump. `null` for any other key. */
export function indexForKey(
  key: string,
  index: number,
  count: number,
  loop: boolean,
): number | null {
  switch (key) {
    case 'ArrowRight':
      return stepIndex(index, 1, count, loop);
    case 'ArrowLeft':
      return stepIndex(index, -1, count, loop);
    case 'Home':
      return 0;
    case 'End':
      return Math.max(count - 1, 0);
    default:
      return null;
  }
}
