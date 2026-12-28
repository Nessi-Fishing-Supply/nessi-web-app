'use client';

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import Image from 'next/image';
import { clampFocalValue, type PhotoFocus } from '@/features/listings/utils/photo-focus';
import styles from './photo-editor.module.scss';

/** How far one arrow key press moves the focal point, in percent (Shift: the larger step). */
const KEY_STEP = 2;
const KEY_STEP_LARGE = 10;

interface FocalFrameProps {
  src: string;
  focus: PhotoFocus;
  onChange: (focus: PhotoFocus) => void;
  /** The frame's shape, width / height: 1 for the listing card. */
  aspect: number;
  /** What the frame stands for, shown under it and used to name the control. */
  label: string;
  /** `lead`: the frame the editor is about (the card). `aside`: a second, smaller shape. */
  emphasis?: 'lead' | 'aside';
  /** A line under the label, such as how much of the photo this shape shows. */
  note?: string;
  /** Told the photo's shape (width / height) once it has loaded. */
  onAspect?: (aspect: number) => void;
}

/**
 * How many pixels of the photo hang outside a frame on each axis when it fills that frame. A
 * photo overflows on one axis at most: the other fits exactly.
 */
export function frameOverflow(
  frame: { width: number; height: number },
  photoAspect: number,
): { x: number; y: number } {
  if (!frame.width || !frame.height || !photoAspect) return { x: 0, y: 0 };
  if (photoAspect > frame.width / frame.height) {
    return { x: frame.height * photoAspect - frame.width, y: 0 };
  }
  return { x: 0, y: frame.width / photoAspect - frame.height };
}

/**
 * The focal point after the photo is dragged by `dx`, `dy` pixels inside a frame. Dragging the
 * photo right brings its left side into view, so the focal point moves left: the same direction
 * `object-position` works in.
 */
export function dragFocus(
  start: PhotoFocus,
  delta: { dx: number; dy: number },
  overflow: { x: number; y: number },
): PhotoFocus {
  return {
    x: overflow.x > 0 ? clampFocalValue(start.x - (delta.dx / overflow.x) * 100) : start.x,
    y: overflow.y > 0 ? clampFocalValue(start.y - (delta.dy / overflow.y) * 100) : start.y,
  };
}

/**
 * One frame the photo will be shown in, at its real shape, with the photo cropped exactly as the
 * site crops it (`object-fit: cover` + `object-position`). Drag the photo, or focus the frame and
 * use the arrow keys, to choose what stays in view. Every frame edits the same focal point.
 */
export default function FocalFrame({
  src,
  focus,
  onChange,
  aspect,
  label,
  emphasis = 'lead',
  note,
  onAspect,
}: FocalFrameProps) {
  const hintId = useId();
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    focus: PhotoFocus;
    overflow: { x: number; y: number };
  } | null>(null);
  const [photoAspect, setPhotoAspect] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  // Whether this frame shows the whole photo (same shape), so there is nothing to choose here.
  const fits = photoAspect !== null && Math.abs(photoAspect - aspect) < 0.01;

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !photoAspect) return;
    const rect = event.currentTarget.getBoundingClientRect();
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      focus,
      overflow: frameOverflow(rect, photoAspect),
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const next = dragFocus(
      start.focus,
      { dx: event.clientX - start.x, dy: event.clientY - start.y },
      start.overflow,
    );
    if (next.x !== focus.x || next.y !== focus.y) onChange(next);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, PhotoFocus> = {
      ArrowLeft: { x: focus.x - step, y: focus.y },
      ArrowRight: { x: focus.x + step, y: focus.y },
      ArrowUp: { x: focus.x, y: focus.y - step },
      ArrowDown: { x: focus.x, y: focus.y + step },
      Home: { x: 50, y: 50 },
    };
    const next = moves[event.key];
    if (!next) return;
    // The dialog scrolls; the arrow keys belong to the photo while the frame has focus.
    event.preventDefault();
    onChange({ x: clampFocalValue(next.x), y: clampFocalValue(next.y) });
  }

  return (
    <figure className={styles.frameFigure} data-emphasis={emphasis}>
      <div
        ref={frameRef}
        className={styles.frame}
        style={{ aspectRatio: aspect }}
        role="slider"
        tabIndex={0}
        aria-label={`${label} Framing`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={focus.x}
        aria-valuetext={`${focus.x}% from the left, ${focus.y}% from the top`}
        aria-describedby={hintId}
        data-dragging={dragging || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
      >
        {/* A form preview of a file being edited (often a local `blob:`), so plain next/image. */}
        <Image
          src={src}
          alt=""
          fill
          sizes="(max-width: 767px) 60vw, 260px"
          draggable={false}
          className={styles.framePhoto}
          style={{ objectPosition: `${focus.x}% ${focus.y}%` }}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (!naturalWidth || !naturalHeight) return;
            setPhotoAspect(naturalWidth / naturalHeight);
            onAspect?.(naturalWidth / naturalHeight);
          }}
        />
        {/* Says the photo moves. Only on the frame the editor leads with, and only when there is
            somewhere for it to go. */}
        {emphasis === 'lead' && !fits && (
          <span className={styles.frameHint} aria-hidden="true">
            Drag to Move
          </span>
        )}
      </div>
      <figcaption className={styles.frameCaption}>
        {label}
        {fits ? (
          <span className={styles.frameNote}>The whole photo fits</span>
        ) : (
          note && <span className={styles.frameNote}>{note}</span>
        )}
      </figcaption>
      <span id={hintId} className="sr-only">
        Drag the photo, or use the arrow keys, to choose what stays in view. Hold Shift for larger
        steps. Home centers it.
      </span>
    </figure>
  );
}
