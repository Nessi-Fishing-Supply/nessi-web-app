'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import Image from 'next/image';
import { HiOutlineX, HiChevronLeft, HiChevronRight } from 'react-icons/hi';
import { SnapSlide, SnapTrack, useSnapCarousel } from '@/components/media/snap-carousel';
import { useOverlay } from '@/features/shared/hooks/use-overlay';
import { usePhotoZoom } from './use-photo-zoom';
import styles from './photo-viewer.module.scss';

/**
 * A single image in the viewer.
 *
 * Deliberately neutral: `PhotoViewer` lives under `src/components/`, so it must not import
 * `ListingPhoto` or `ImageAttachment`. Each consumer maps its own row shape onto this.
 */
const ZOOMED_SIZES = '1920px';

export interface PhotoViewerItem {
  /** Absolute or Supabase Storage URL. */
  src: string;
  /** Describes this specific photo. Falls back to a positional label when omitted. */
  alt?: string;
  /** Optional line rendered under the photo. */
  caption?: string;
  /** Stable React key. Falls back to `src` when the source has no id. */
  id?: string;
}

export interface PhotoViewerProps {
  items: PhotoViewerItem[];
  isOpen: boolean;
  /** Called with the index of the photo on show when the viewer closes. */
  onClose: (index: number) => void;
  /** Which photo to open on. Re-read every time the viewer opens. */
  initialIndex?: number;
  /** Accessible name for the dialog, e.g. `Photo Viewer: Shimano Stradic 4000`. */
  label?: string;
  /** Element to focus on close; defaults to whatever was focused when the viewer opened. */
  returnFocusTo?: HTMLElement | null;
}

/** Keys typed into a field are the field's, never the viewer's. */
function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

export default function PhotoViewer({
  items,
  isOpen,
  onClose,
  initialIndex = 0,
  label = 'Photo Viewer',
  returnFocusTo,
}: PhotoViewerProps) {
  // The photo on show, read when the viewer closes (Escape, scrim or the close button).
  const shownIndexRef = useRef(initialIndex);
  const close = useCallback(() => onClose(shownIndexRef.current), [onClose]);
  const { containerRef, portalTarget } = useOverlay<HTMLDivElement>({
    isOpen,
    onClose: close,
    returnFocusTo,
  });

  const hasMultiple = items.length > 1;
  const {
    setTrack,
    track,
    index: currentIndex,
    next,
    prev,
    onKeyDown: pageByKey,
  } = useSnapCarousel({ count: items.length, initialIndex, loop: hasMultiple });

  const { zoomedIndex, handlers, zoomByKey } = usePhotoZoom({ activeIndex: currentIndex, track });
  // A photo zoomed past 1x asks for the largest candidate (1920w, the top of `deviceSizes`; stored
  // photos are at most 2000px), once and for good: only `sizes` changes, so the image is neither
  // remounted nor its transform reset, and nobody who never zooms downloads it.
  const [sharpened, setSharpened] = useState<ReadonlySet<number>>(() => new Set());
  if (zoomedIndex !== null && !sharpened.has(zoomedIndex)) {
    setSharpened(new Set([...sharpened, zoomedIndex]));
  }

  // From anywhere in the open dialog: ArrowLeft/ArrowRight page (wrapping at the ends), `+` / `=`
  // and `-` step the zoom, `0` resets it.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isEditable(event.target)) return;
      if (hasMultiple && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        pageByKey(event);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomByKey(1);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomByKey(-1);
      } else if (event.key === '0') {
        event.preventDefault();
        zoomByKey(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, hasMultiple, pageByKey, zoomByKey]);

  // iOS Safari zooms the page on a pinch whatever `touch-action` says, through its own gesture
  // events. While the viewer is open a pinch is the photo's, never the page's.
  useEffect(() => {
    if (!isOpen) return;
    const stop = (event: Event) => event.preventDefault();
    document.addEventListener('gesturestart', stop, { passive: false });
    document.addEventListener('gesturechange', stop, { passive: false });
    return () => {
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('gesturechange', stop);
    };
  }, [isOpen]);

  useEffect(() => {
    shownIndexRef.current = currentIndex;
  }, [currentIndex]);

  if (!isOpen || !portalTarget || items.length === 0) return null;

  const safeIndex = Math.min(Math.max(currentIndex, 0), items.length - 1);
  const caption = items[safeIndex]?.caption;

  return ReactDOM.createPortal(
    <div className={styles.scrim}>
      <div
        className={styles.viewer}
        ref={containerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className={styles.header}>
          {hasMultiple && (
            <span className={styles.counter} aria-live="polite" aria-atomic="true">
              {safeIndex + 1} / {items.length}
            </span>
          )}
          <button
            className={styles.close}
            onClick={close}
            aria-label="Close Photo Viewer"
            type="button"
          >
            <HiOutlineX aria-hidden="true" />
          </button>
        </div>

        <div className={styles.stage}>
          {/* Swipe, trackpad and Shift-wheel are the browser's own scrolling, a mouse drags it,
              and it stops at the first and last photo (no loop by swipe; the buttons and arrow
              keys wrap). Pinch, pan and double tap zoom the photo (`usePhotoZoom`). Several
              photos scroll, so the strip is a named keyboard stop (axe
              scrollable-region-focusable); the keys work from anywhere in the dialog. */}
          <SnapTrack
            ref={setTrack}
            className={styles.track}
            {...(hasMultiple
              ? { role: 'group', 'aria-label': `Photos, ${items.length} total`, tabIndex: 0 }
              : {})}
          >
            {items.map((item, index) => (
              <SnapSlide
                key={item.id ?? item.src}
                className={styles.slide}
                data-zoom-slide={index}
                data-zoomed={zoomedIndex === index}
                data-snap-nodrag={zoomedIndex === index ? '' : undefined}
                {...handlers(index)}
              >
                <div className={styles.zoomBox} data-zoom-box>
                  <Image
                    src={item.src}
                    alt={item.alt ?? `Photo ${index + 1} of ${items.length}`}
                    fill
                    sizes={sharpened.has(index) ? ZOOMED_SIZES : '100vw'}
                    style={{ objectFit: 'contain' }}
                    draggable={false}
                    // A foreground image the person just asked for: fetch it ahead of the rest.
                    preload={index === initialIndex}
                    fetchPriority={index === initialIndex ? 'high' : undefined}
                  />
                </div>
              </SnapSlide>
            ))}
          </SnapTrack>

          {hasMultiple && (
            <>
              <button
                type="button"
                className={`${styles.nav} ${styles.navPrev}`}
                onClick={prev}
                aria-label="Previous Image"
              >
                <HiChevronLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${styles.nav} ${styles.navNext}`}
                onClick={next}
                aria-label="Next Image"
              >
                <HiChevronRight aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {caption && <p className={styles.caption}>{caption}</p>}
      </div>
    </div>,
    portalTarget,
  );
}
