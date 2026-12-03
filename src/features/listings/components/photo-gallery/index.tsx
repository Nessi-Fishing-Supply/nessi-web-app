'use client';

import { useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperInstance } from 'swiper';
import 'swiper/css';
import Image from 'next/image';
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

export default function PhotoGallery({
  photos,
  title,
  onPhotoTap,
  isSold = false,
}: PhotoGalleryProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const hasMultiple = photos.length > 1;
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
          <Image
            src={photo.image_url}
            alt={`${title} photo`}
            fill
            sizes={IMAGE_SIZES}
            style={{ objectFit: 'cover' }}
            priority
          />
        </div>
        {soldMark}
      </div>
    );
  }

  const isFirst = currentIndex === 0;
  const isLast = currentIndex === photos.length - 1;
  const progress = ((currentIndex + 1) / photos.length) * 100;

  // Multiple photos — Swiper carousel, with a thumbnail rail at lg
  return (
    <div className={styles.root}>
      <div className={styles.rail} role="group" aria-label="Photo thumbnails">
        {photos.map((photo, index) => (
          <button
            key={photo.id || index}
            type="button"
            className={`${styles.thumb}${index === currentIndex ? ` ${styles.thumbActive}` : ''}`}
            onClick={() => swiper?.slideTo(index)}
            aria-label={`Show photo ${index + 1} of ${photos.length}`}
            aria-current={index === currentIndex ? 'true' : undefined}
          >
            <Image
              src={photo.thumbnail_url ?? photo.image_url}
              alt=""
              fill
              sizes="64px"
              style={{ objectFit: 'cover' }}
            />
          </button>
        ))}
      </div>
      <div className={styles.gallery} aria-roledescription="carousel" aria-label="Listing photos">
        <Swiper
          className="swiper__listing-detail"
          onSwiper={setSwiper}
          onSlideChange={(instance) => setCurrentIndex(instance.activeIndex)}
        >
          {photos.map((photo, index) =>
            photo.image_url ? (
              <SwiperSlide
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
                  onClick={() => onPhotoTap(index)}
                  tabIndex={index === currentIndex ? undefined : -1}
                  aria-label={`View photo ${index + 1} of ${photos.length} full screen`}
                >
                  <Image
                    src={photo.image_url}
                    alt={`${title} photo ${index + 1}`}
                    fill
                    sizes={IMAGE_SIZES}
                    style={{ objectFit: 'cover' }}
                    priority={index === 0}
                  />
                </button>
              </SwiperSlide>
            ) : null,
          )}
        </Swiper>
        {!isFirst && (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowPrev}`}
            onClick={() => swiper?.slidePrev()}
            aria-label="Previous photo"
          >
            <HiChevronLeft aria-hidden="true" />
          </button>
        )}
        {!isLast && (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowNext}`}
            onClick={() => swiper?.slideNext()}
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
