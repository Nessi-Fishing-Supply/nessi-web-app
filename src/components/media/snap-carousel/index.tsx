import type { HTMLAttributes, Ref } from 'react';
import styles from './snap-carousel.module.scss';

export { useSnapCarousel } from './use-snap-carousel';

type DivProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

const join = (base: string, extra?: string) => (extra ? `${base} ${extra}` : base);

/**
 * A native carousel: a horizontally scrolling flex row that snaps one full-width slide at a time.
 * The browser does the swiping (touch, trackpad, Shift-wheel), so it ships no gesture code and
 * nothing moves until someone scrolls it. Pair it with `useSnapCarousel` for the index, arrows and
 * keys. Size the track from the outside (it fills its parent's height); every slide reserves its
 * full frame, so a photo arriving late never shifts anything.
 *
 * A scroll container must be keyboard reachable (axe `scrollable-region-focusable`): either a
 * slide holds a focusable control, or the caller gives the track `tabIndex={0}` and a name.
 */
export function SnapTrack({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={join(styles.track, className)} {...rest} />;
}

/** One full-width snap stop. `position: relative`, so a `fill` image sizes to it. */
export function SnapSlide({ className, ref, ...rest }: DivProps) {
  return <div ref={ref} className={join(styles.slide, className)} {...rest} />;
}
