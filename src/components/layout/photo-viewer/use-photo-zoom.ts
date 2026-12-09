'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  IDENTITY,
  MIN_SCALE,
  TAP_SCALE,
  clampPan,
  containedSize,
  pinch,
  stepZoom,
  zoomAround,
  type Point,
  type Size,
  type Zoom,
} from './zoom-math';

/** Two taps this close in time and space are a double tap; a press that moves further is not a tap. */
const DOUBLE_TAP_MS = 300;
const TAP_SLOP_PX = 24;
/** A pinch released below this is taken as "back to 1x", so the photo never rests a hair zoomed. */
const SETTLE_SCALE = 1.05;

interface Frame {
  slide: HTMLElement;
  box: HTMLElement;
  rect: DOMRect;
  content: Size;
}

type Gesture =
  | { kind: 'pinch'; start: Zoom; from: [Point, Point]; ids: [number, number] }
  | { kind: 'pan'; start: Zoom; from: Point; id: number }
  | null;

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function frameOf(slide: HTMLElement): Frame | null {
  const box = slide.querySelector<HTMLElement>('[data-zoom-box]');
  if (!box) return null;
  const rect = slide.getBoundingClientRect();
  const img = box.querySelector('img');
  const frameSize = { width: rect.width, height: rect.height };
  const content = containedSize(frameSize, {
    width: img?.naturalWidth ?? 0,
    height: img?.naturalHeight ?? 0,
  });
  return { slide, box, rect, content };
}

/** A client point relative to the frame's center: the coordinate space of `zoom-math`. */
function local(frame: Frame, x: number, y: number): Point {
  return {
    x: x - frame.rect.left - frame.rect.width / 2,
    y: y - frame.rect.top - frame.rect.height / 2,
  };
}

/**
 * Pinch, pan and double-tap zoom on the viewer's current photo, with Pointer Events and no library.
 *
 * - Two pointers scale around their midpoint (1x–4x); one pointer pans a zoomed photo, clamped so
 *   its edge never leaves the frame's edge; a double tap or double click toggles 1x / 3x at the
 *   point tapped. At 1x a one-finger swipe is the snap track's own scroll (`touch-action: pan-x`
 *   on the slide), and a zoomed slide is `touch-action: none` and `data-snap-nodrag`, so neither
 *   the browser nor the track's mouse drag takes the gesture.
 * - Cheap per move (INP): the transform is written straight to the box in one animation frame;
 *   React state changes only when the photo crosses between 1x and zoomed.
 * - The double tap, `+` / `-` / `0` and the settle back to 1x animate (`--transition-media`),
 *   instantly under reduced motion. Changing photo or reopening the viewer starts at 1x.
 */
export function usePhotoZoom({
  activeIndex,
  track,
}: {
  activeIndex: number;
  track: HTMLElement | null;
}) {
  const [zoomedIndex, setZoomedIndex] = useState<number | null>(null);
  const zoomRef = useRef<Zoom>(IDENTITY);
  const frameRef = useRef<Frame | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<Gesture>(null);
  const tapRef = useRef<{ downX: number; downY: number; moved: boolean; multi: boolean } | null>(
    null,
  );
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const rafRef = useRef(0);

  // Render-phase resets (no effect round trip): another photo, or a reopened viewer, is at 1x.
  const [seenTrack, setSeenTrack] = useState(track);
  if (seenTrack !== track) {
    setSeenTrack(track);
    if (zoomedIndex !== null) setZoomedIndex(null);
  }
  if (zoomedIndex !== null && zoomedIndex !== activeIndex) setZoomedIndex(null);

  // ...and the DOM side of those resets: clear whatever transform a photo was left with.
  useEffect(() => {
    zoomRef.current = IDENTITY;
    gestureRef.current = null;
    pointersRef.current.clear();
    if (!track) return;
    track.querySelectorAll<HTMLElement>('[data-zoom-box]').forEach((box) => {
      box.style.transform = '';
      delete box.dataset.animate;
    });
  }, [track, activeIndex]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const apply = useCallback((frame: Frame, next: Zoom, index: number, animate = false) => {
    const settled = next.scale <= MIN_SCALE ? IDENTITY : next;
    zoomRef.current = settled;
    const { box } = frame;
    if (animate && !prefersReducedMotion()) box.dataset.animate = 'true';
    else delete box.dataset.animate;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      box.style.transform =
        settled === IDENTITY
          ? ''
          : `translate3d(${settled.x}px, ${settled.y}px, 0px) scale(${settled.scale})`;
    });
    const nextZoomed = settled === IDENTITY ? null : index;
    setZoomedIndex((current) => (current === nextZoomed ? current : nextZoomed));
  }, []);

  /** `+` (1), `-` (-1) or `0` (null) from the keyboard, around the frame's center. */
  const zoomByKey = useCallback(
    (direction: 1 | -1 | null) => {
      const slide = track?.querySelector<HTMLElement>(`[data-zoom-slide="${activeIndex}"]`);
      const frame = slide ? frameOf(slide) : null;
      if (!frame) return;
      const current = zoomRef.current;
      const next =
        direction === null
          ? IDENTITY
          : zoomAround(current, { x: 0, y: 0 }, stepZoom(current.scale, direction));
      apply(frame, clampPan(next, frame.rect, frame.content), activeIndex, true);
    },
    [track, activeIndex, apply],
  );

  const handlers = (index: number) => {
    const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
      if (index !== activeIndex) return;
      const pointers = pointersRef.current;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        frameRef.current = frameOf(event.currentTarget);
        tapRef.current = { downX: event.clientX, downY: event.clientY, moved: false, multi: false };
      } else if (tapRef.current) {
        tapRef.current.multi = true;
      }
      const frame = frameRef.current;
      if (!frame) return;
      delete frame.box.dataset.animate;

      if (pointers.size === 2) {
        const [[idA, a], [idB, b]] = [...pointers.entries()];
        gestureRef.current = {
          kind: 'pinch',
          start: zoomRef.current,
          from: [local(frame, a.x, a.y), local(frame, b.x, b.y)],
          ids: [idA, idB],
        };
      } else if (pointers.size === 1 && zoomRef.current.scale > MIN_SCALE) {
        gestureRef.current = {
          kind: 'pan',
          start: zoomRef.current,
          from: { x: event.clientX, y: event.clientY },
          id: event.pointerId,
        };
      } else {
        return;
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // A pointer the browser no longer tracks; the gesture still works without capture.
      }
    };

    const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
      const pointers = pointersRef.current;
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const tap = tapRef.current;
      if (
        tap &&
        (Math.abs(event.clientX - tap.downX) > TAP_SLOP_PX ||
          Math.abs(event.clientY - tap.downY) > TAP_SLOP_PX)
      ) {
        tap.moved = true;
      }
      const frame = frameRef.current;
      const gesture = gestureRef.current;
      if (!frame || !gesture) return;
      if (gesture.kind === 'pinch') {
        const a = pointers.get(gesture.ids[0]);
        const b = pointers.get(gesture.ids[1]);
        if (!a || !b) return;
        const next = pinch(gesture.start, gesture.from, [
          local(frame, a.x, a.y),
          local(frame, b.x, b.y),
        ]);
        apply(frame, clampPan(next, frame.rect, frame.content), index);
      } else if (event.pointerId === gesture.id) {
        const next = {
          scale: gesture.start.scale,
          x: gesture.start.x + event.clientX - gesture.from.x,
          y: gesture.start.y + event.clientY - gesture.from.y,
        };
        apply(frame, clampPan(next, frame.rect, frame.content), index);
      }
    };

    const onPointerEnd = (event: React.PointerEvent<HTMLElement>) => {
      const pointers = pointersRef.current;
      if (!pointers.delete(event.pointerId)) return;
      const frame = frameRef.current;
      if (!frame) return;
      const gesture = gestureRef.current;

      // One finger lifted out of a pinch: the other carries on as a pan.
      if (pointers.size === 1 && gesture?.kind === 'pinch') {
        const [[id, rest]] = [...pointers.entries()];
        gestureRef.current =
          zoomRef.current.scale > MIN_SCALE
            ? { kind: 'pan', start: zoomRef.current, from: rest, id }
            : null;
        return;
      }
      if (pointers.size > 0) return;
      gestureRef.current = null;

      // A pinch (or the pan its last finger turned into) that ends barely zoomed settles to 1x.
      if (gesture && zoomRef.current.scale > MIN_SCALE && zoomRef.current.scale < SETTLE_SCALE) {
        apply(frame, IDENTITY, index, true);
      }

      const tap = tapRef.current;
      tapRef.current = null;
      if (event.type !== 'pointerup' || !tap || tap.moved || tap.multi) return;
      const now = performance.now();
      const last = lastTapRef.current;
      const isDouble =
        last !== null &&
        now - last.time < DOUBLE_TAP_MS &&
        Math.abs(event.clientX - last.x) < TAP_SLOP_PX &&
        Math.abs(event.clientY - last.y) < TAP_SLOP_PX;
      if (!isDouble) {
        lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
        return;
      }
      lastTapRef.current = null;
      const next =
        zoomRef.current.scale > MIN_SCALE
          ? IDENTITY
          : zoomAround(IDENTITY, local(frame, event.clientX, event.clientY), TAP_SCALE);
      apply(frame, clampPan(next, frame.rect, frame.content), index, true);
    };

    return {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    };
  };

  return { zoomedIndex, handlers, zoomByKey };
}
