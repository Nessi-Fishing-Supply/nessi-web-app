/**
 * The viewer's pinch / pan / tap-zoom math, pure so it is testable without a layout engine.
 *
 * A zoom is `translate(x, y) scale(scale)` on the photo's box with a centered transform origin, so
 * a content point `c` (relative to the box center) lands on screen at `t + scale · c`. Every point
 * passed in is relative to the frame's center.
 */

export interface Zoom {
  scale: number;
  x: number;
  y: number;
}
export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 4;
/** Where a double tap or double click lands. */
export const TAP_SCALE = 3;
export const IDENTITY: Zoom = { scale: 1, x: 0, y: 0 };

/** No `-0` in the results: it renders the same, and it keeps equality checks honest. */
const tidy = (n: number) => (n === 0 ? 0 : n);

export function clampScale(scale: number): number {
  return Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE);
}

/** The photo's drawn size inside the frame under `object-fit: contain`. */
export function containedSize(frame: Size, natural: Size): Size {
  if (natural.width <= 0 || natural.height <= 0) return frame;
  const ratio = Math.min(frame.width / natural.width, frame.height / natural.height);
  return { width: natural.width * ratio, height: natural.height * ratio };
}

/** Change the scale while the content under `point` stays under it. 1x is always centered. */
export function zoomAround(zoom: Zoom, point: Point, nextScale: number): Zoom {
  const scale = clampScale(nextScale);
  if (scale <= MIN_SCALE) return IDENTITY;
  const cx = (point.x - zoom.x) / zoom.scale;
  const cy = (point.y - zoom.y) / zoom.scale;
  return { scale, x: tidy(point.x - scale * cx), y: tidy(point.y - scale * cy) };
}

const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Two fingers moved from `from` to `to`: scale by the change in their distance, and keep the
 * content that was under their first midpoint under their current one (so a pinch also pans).
 */
export function pinch(start: Zoom, from: [Point, Point], to: [Point, Point]): Zoom {
  const before = distance(from[0], from[1]);
  if (before === 0) return start;
  const scale = clampScale(start.scale * (distance(to[0], to[1]) / before));
  const m0 = midpoint(from[0], from[1]);
  const m1 = midpoint(to[0], to[1]);
  const cx = (m0.x - start.x) / start.scale;
  const cy = (m0.y - start.y) / start.scale;
  return { scale, x: tidy(m1.x - scale * cx), y: tidy(m1.y - scale * cy) };
}

/**
 * Keep the zoomed photo covering the frame: it can move until its edge meets the frame's edge,
 * no further. An axis the scaled photo does not fill stays centered.
 */
export function clampPan(zoom: Zoom, frame: Size, content: Size): Zoom {
  const limit = (drawn: number, frameSize: number) =>
    Math.max(0, (drawn * zoom.scale - frameSize) / 2);
  const lx = limit(content.width, frame.width);
  const ly = limit(content.height, frame.height);
  return {
    scale: zoom.scale,
    x: tidy(Math.min(Math.max(zoom.x, -lx), lx)),
    y: tidy(Math.min(Math.max(zoom.y, -ly), ly)),
  };
}

/** `+` / `-` from the keyboard: one whole zoom level, within range. */
export function stepZoom(scale: number, direction: 1 | -1): number {
  return clampScale(direction > 0 ? Math.floor(scale) + 1 : Math.ceil(scale) - 1);
}
