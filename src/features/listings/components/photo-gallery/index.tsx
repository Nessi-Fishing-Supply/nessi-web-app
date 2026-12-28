'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import { PhotosDoodle } from '@/components/media/doodle/photos';
import Photo from '@/components/media/photo';
import { SnapSlide, SnapTrack, useSnapCarousel } from '@/components/media/snap-carousel';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { photoFocus } from '@/features/listings/utils/photo-focus';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi';
import styles from './photo-gallery.module.scss';
import type { ListingPhoto } from '@/features/listings/types/listing-photo';

interface PhotoGalleryProps {
  photos: ListingPhoto[];
  title: string;
  onPhotoTap: (index: number) => void;
  /** Draws a "Sold" mark on the photo. */
  isSold?: boolean;
  /**
   * Jump (no animation) to this photo and focus its button: the photo the viewer closed on. A new
   * object each time, so closing twice on the same photo still jumps.
   */
  showPhoto?: { index: number } | null;
}

// The stage's width. At lg it is 58% of the page column less the thumbnail rail (at most 573px);
// from xl it is the column less the 440px buy column and the 40px gap, 100vw - 560px, which
// stops at 880px when the page column does (1440). The rail, when there is one, takes 76px more.
const IMAGE_SIZES =
  '(max-width: 480px) 100vw, (max-width: 768px) 80vw, (max-width: 1279px) 600px, ' +
  '(max-width: 1439px) calc(100vw - 560px), 880px';

/**
 * Loading order: photo 1 is the listing page's LCP element at every width, so it is the page's
 * one preloaded, high-priority image. Photo 2 is mounted once the browser is idle after that, so a
 * first swipe lands on a photo already there. Every later photo is mounted when the one before it
 * is shown (on demand), never all at once: a seven-photo listing used to fetch seven full images
 * up front on a throttled phone. A photo once mounted stays mounted, so going back never refetches
 * or replays its fade. A jump (a thumbnail, End) mounts the photo it lands on and the next, never
 * the ones it scrolls past. The thumbnail rail uses the 512px `thumbs/` variant.
 */
function useLoadedThrough(currentIndex: number, enabled: boolean) {
  const [idleThrough, setIdleThrough] = useState(0);
  const [reached, setReached] = useState<ReadonlySet<number>>(() => new Set([0]));

  useEffect(() => {
    if (!enabled) return;
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback.bind(window)
        : (callback: () => void) => window.setTimeout(callback, 1);
    const cancel =
      typeof window.cancelIdleCallback === 'function'
        ? window.cancelIdleCallback.bind(window)
        : window.clearTimeout.bind(window);
    const handle = idle(() => setIdleThrough(1));
    return () => cancel(handle);
  }, [enabled]);

  // Once someone has moved past photo 1, keep one photo ahead of the one shown.
  if (currentIndex > 0 && (!reached.has(currentIndex) || !reached.has(currentIndex + 1))) {
    setReached(new Set([...reached, currentIndex, currentIndex + 1]));
  }

  return (index: number) => index <= idleThrough || reached.has(index);
}

export default function PhotoGallery({
  photos,
  title,
  onPhotoTap,
  isSold = false,
  showPhoto = null,
}: PhotoGalleryProps) {
  const hasMultiple = photos.length > 1;
  const {
    setTrack,
    index: currentIndex,
    scrollTo,
    next,
    prev,
    onKeyDown,
  } = useSnapCarousel({ count: photos.length });
  const isMounted = useLoadedThrough(currentIndex, hasMultiple);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const setTrackRef = useCallback(
    (element: HTMLDivElement | null) => {
      trackRef.current = element;
      setTrack(element);
    },
    [setTrack],
  );

  // After the viewer closes, show the photo it ended on. Focus waits a frame so it lands after the
  // viewer's own focus restoration (to the button it was opened from).
  useEffect(() => {
    if (!showPhoto) return;
    scrollTo(showPhoto.index, { smooth: false });
    const frame = window.requestAnimationFrame(() => {
      trackRef.current
        ?.querySelector<HTMLButtonElement>(`[data-slide="${showPhoto.index}"]`)
        ?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per request object
  }, [showPhoto]);
  const soldMark = isSold ? <span className={styles.soldMark}>Sold</span> : null;

  // Empty state — no photos
  if (photos.length === 0) {
    return (
      <div className={styles.gallery} aria-label="No Photos Available">
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <PhotosDoodle />
          </span>
          <span className={styles.emptyText}>No Photos</span>
        </div>
        {soldMark}
      </div>
    );
  }

  // Single photo — no carousel needed
  if (!hasMultiple) {
    const photo = photos[0];
    return (
      <div className={styles.gallery}>
        <div
          className={styles.slide}
          onClick={() => onPhotoTap(0)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onPhotoTap(0);
          }}
          aria-label={`View ${title} photo full screen`}
        >
          <Photo
            src={photo.image_url}
            focus={photoFocus(photo)}
            alt={`${title} photo`}
            fill
            sizes={IMAGE_SIZES}
            style={{ objectFit: 'cover' }}
            preload
            data-lcp="listing-photo"
          />
        </div>
        {soldMark}
      </div>
    );
  }

  const isFirst = currentIndex === 0;
  const isLast = currentIndex === photos.length - 1;
  const progress = ((currentIndex + 1) / photos.length) * 100;

  // Arrow keys move a photo, Home and End jump, and focus follows to the photo now on show: only
  // that slide's button is in the Tab order, and focus left on an off-screen one would be lost.
  // `preventScroll`, or the focus would cut the smooth scroll short with an instant jump.
  const onTrackKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = onKeyDown(event);
    if (target === null) return;
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-slide="${target}"]`)
      ?.focus({ preventScroll: true });
  };

  const onRailKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = {
      ArrowDown: 1,
      ArrowRight: 1,
      ArrowUp: -1,
      ArrowLeft: -1,
    };
    let target: number | null = null;
    if (event.key in steps) {
      target = Math.min(Math.max(currentIndex + steps[event.key], 0), photos.length - 1);
    } else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = photos.length - 1;
    if (target === null) return;
    event.preventDefault();
    scrollTo(target);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-thumb="${target}"]`)
      ?.focus({ preventScroll: true });
  };

  // Multiple photos — a native scroll-snap carousel, with a thumbnail rail at lg
  return (
    <div className={styles.root}>
      <div
        className={styles.gallery}
        role="group"
        aria-roledescription="carousel"
        aria-label="Listing Photos"
      >
        <SnapTrack ref={setTrackRef} className={styles.track} onKeyDown={onTrackKeyDown}>
          {photos.map((photo, index) =>
            photo.image_url ? (
              <SnapSlide
                key={photo.id || index}
                role="group"
                aria-roledescription="slide"
                aria-label={`Photo ${index + 1} of ${photos.length}`}
              >
                {/* A real button, so the viewer opens from the keyboard on a multi-photo listing
                    too (audit A-S2). Only the slide on screen is in the Tab order. */}
                <button
                  type="button"
                  className={`${styles.slide} ${styles.slideButton}`}
                  data-slide={index}
                  onClick={() => onPhotoTap(index)}
                  tabIndex={index === currentIndex ? undefined : -1}
                  aria-label={`View photo ${index + 1} of ${photos.length} full screen`}
                >
                  {isMounted(index) ? (
                    <Photo
                      src={photo.image_url}
                      focus={photoFocus(photo)}
                      alt={`${title} photo ${index + 1}`}
                      fill
                      sizes={IMAGE_SIZES}
                      style={{ objectFit: 'cover' }}
                      preload={index === 0}
                      data-lcp={index === 0 ? 'listing-photo' : undefined}
                    />
                  ) : null}
                </button>
              </SnapSlide>
            ) : null,
          )}
        </SnapTrack>
        {!isFirst && (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowPrev}`}
            onClick={prev}
            aria-label="Previous Photo"
          >
            <HiChevronLeft aria-hidden="true" />
          </button>
        )}
        {!isLast && (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowNext}`}
            onClick={next}
            aria-label="Next Photo"
          >
            <HiChevronRight aria-hidden="true" />
          </button>
        )}
        {soldMark}
        <div className={styles.photoCount} aria-hidden="true">
          {currentIndex + 1} / {photos.length}
        </div>
        <div className={styles.progress} aria-hidden="true">
          <span className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      </div>
      {/* After the stage in the DOM (and the Tab order); drawn on its left at lg. One tab stop:
          the active thumbnail, with the arrow keys moving between them. */}
      <div
        className={styles.rail}
        role="group"
        aria-label="Photo Thumbnails"
        onKeyDown={onRailKeyDown}
      >
        {photos.map((photo, index) => (
          <button
            key={photo.id || index}
            type="button"
            className={`${styles.thumb}${index === currentIndex ? ` ${styles.thumbActive}` : ''}`}
            onClick={() => scrollTo(index)}
            aria-label={`Show photo ${index + 1} of ${photos.length}`}
            aria-current={index === currentIndex ? 'true' : undefined}
            tabIndex={index === currentIndex ? 0 : -1}
            data-thumb={index}
          >
            <Photo
              {...listingThumbnail(photo.image_url, photo.thumbnail_url)!}
              focus={photoFocus(photo)}
              alt=""
              fill
              sizes="64px"
              style={{ objectFit: 'cover' }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
