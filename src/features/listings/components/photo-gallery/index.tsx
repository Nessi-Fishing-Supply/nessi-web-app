'use client';

import { useEffect, useState } from 'react';
import type React from 'react';
import Photo from '@/components/media/photo';
import { SnapSlide, SnapTrack, useSnapCarousel } from '@/components/media/snap-carousel';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { HiChevronLeft, HiChevronRight, HiOutlinePhotograph } from 'react-icons/hi';
import styles from './photo-gallery.module.scss';
import type { ListingPhoto } from '@/features/listings/types/listing-photo';

interface PhotoGalleryProps {
  photos: ListingPhoto[];
  title: string;
  onPhotoTap: (index: number) => void;
  /** Draws a "Sold" mark on the photo. */
  isSold?: boolean;
}

const IMAGE_SIZES = '(max-width: 480px) 100vw, (max-width: 768px) 80vw, 600px';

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
  const soldMark = isSold ? <span className={styles.soldMark}>Sold</span> : null;

  // Empty state — no photos
  if (photos.length === 0) {
    return (
      <div className={styles.gallery} aria-label="No photos available">
        <div className={styles.emptyState}>
          <HiOutlinePhotograph className={styles.emptyIcon} aria-hidden="true" />
          <span className={styles.emptyText}>No photos</span>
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

  // Multiple photos — a native scroll-snap carousel, with a thumbnail rail at lg
  return (
    <div className={styles.root}>
      <div className={styles.rail} role="group" aria-label="Photo thumbnails">
        {photos.map((photo, index) => (
          <button
            key={photo.id || index}
            type="button"
            className={`${styles.thumb}${index === currentIndex ? ` ${styles.thumbActive}` : ''}`}
            onClick={() => scrollTo(index)}
            aria-label={`Show photo ${index + 1} of ${photos.length}`}
            aria-current={index === currentIndex ? 'true' : undefined}
          >
            <Photo
              {...listingThumbnail(photo.image_url, photo.thumbnail_url)!}
              alt=""
              fill
              sizes="64px"
              style={{ objectFit: 'cover' }}
            />
          </button>
        ))}
      </div>
      <div className={styles.gallery} aria-roledescription="carousel" aria-label="Listing photos">
        <SnapTrack ref={setTrack} className={styles.track} onKeyDown={onTrackKeyDown}>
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
            aria-label="Previous photo"
          >
            <HiChevronLeft aria-hidden="true" />
          </button>
        )}
        {!isLast && (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowNext}`}
            onClick={next}
            aria-label="Next photo"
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
    </div>
  );
}
