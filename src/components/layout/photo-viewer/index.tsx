'use client';

import { useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import Image from 'next/image';
import { HiOutlineX, HiChevronLeft, HiChevronRight } from 'react-icons/hi';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Keyboard, Navigation, Zoom } from 'swiper/modules';
import { useOverlay } from '@/features/shared/hooks/use-overlay';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/zoom';
import styles from './photo-viewer.module.scss';

/**
 * A single image in the viewer.
 *
 * Deliberately neutral: `PhotoViewer` lives under `src/components/`, so it must not import
 * `ListingPhoto` or `ImageAttachment`. Each consumer maps its own row shape onto this.
 */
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
  onClose: () => void;
  /** Which photo to open on. Re-read every time the viewer opens. */
  initialIndex?: number;
  /** Accessible name for the dialog, e.g. `Photo viewer: Shimano Stradic 4000`. */
  label?: string;
  /** Element to focus on close; defaults to whatever was focused when the viewer opened. */
  returnFocusTo?: HTMLElement | null;
}

/**
 * Present-but-null `prevEl`/`nextEl` stop Swiper generating its own arrow divs (it only does that
 * when both are `undefined`), so the viewer's real 44px buttons are the only controls on screen.
 * The values never change between renders, so Swiper's React binding never sees the navigation
 * param as dirty and never tears the module down mid-session.
 */
const NAVIGATION_PARAMS = { prevEl: null, nextEl: null };

export default function PhotoViewer({
  items,
  isOpen,
  onClose,
  initialIndex = 0,
  label = 'Photo viewer',
  returnFocusTo,
}: PhotoViewerProps) {
  const { containerRef, portalTarget } = useOverlay<HTMLDivElement>({
    isOpen,
    onClose,
    returnFocusTo,
  });

  // Swiper's Navigation module needs the real DOM nodes, and the buttons mount in the same commit
  // as the Swiper, so the nodes are handed over in `onBeforeInit` rather than through state — a
  // state update mid-init makes Swiper re-render and snap back to the first slide, losing
  // `initialIndex`.
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [wasOpen, setWasOpen] = useState(isOpen);

  // Reset the index every time the viewer opens. `if (!isOpen) return null` below does NOT unmount
  // this component, so `useState(initialIndex)` alone would keep the index from the previous open
  // forever — the bug message-thread used to paper over with a `key` on the element.
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setCurrentIndex(initialIndex);
  }

  if (!isOpen || !portalTarget || items.length === 0) return null;

  const hasMultiple = items.length > 1;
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
            onClick={onClose}
            aria-label="Close photo viewer"
            type="button"
          >
            <HiOutlineX aria-hidden="true" />
          </button>
        </div>

        <div className={styles.stage}>
          {/* Before the Swiper on purpose: React attaches refs in tree order, so buttons declared
              after it would still be null when Swiper's mount effect reads them in onBeforeInit,
              and the arrows would be inert. */}
          {hasMultiple && (
            <>
              <button
                type="button"
                ref={prevRef}
                className={`${styles.nav} ${styles.navPrev}`}
                aria-label="Previous image"
              >
                <HiChevronLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                ref={nextRef}
                className={`${styles.nav} ${styles.navNext}`}
                aria-label="Next image"
              >
                <HiChevronRight aria-hidden="true" />
              </button>
            </>
          )}

          <Swiper
            key={initialIndex}
            modules={[Navigation, Keyboard, Zoom]}
            navigation={NAVIGATION_PARAMS}
            keyboard={{ enabled: hasMultiple, onlyInViewport: false }}
            zoom={{ maxRatio: 3 }}
            initialSlide={initialIndex}
            loop={hasMultiple}
            onBeforeInit={(swiper) => {
              const nav = swiper.params.navigation;
              if (nav && typeof nav !== 'boolean') {
                nav.prevEl = prevRef.current;
                nav.nextEl = nextRef.current;
              }
            }}
            onSlideChange={(swiper) => setCurrentIndex(swiper.realIndex)}
            className="swiper__photo-viewer"
          >
            {items.map((item, index) => (
              <SwiperSlide key={item.id ?? item.src}>
                <div className={`swiper-zoom-container ${styles.slide}`}>
                  <Image
                    src={item.src}
                    alt={item.alt ?? `Photo ${index + 1} of ${items.length}`}
                    fill
                    sizes="100vw"
                    style={{ objectFit: 'contain' }}
                    // A foreground image the person just asked for: fetch it ahead of the rest.
                    preload={index === initialIndex}
                    fetchPriority={index === initialIndex ? 'high' : undefined}
                  />
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>

        {caption && <p className={styles.caption}>{caption}</p>}
      </div>
    </div>,
    portalTarget,
  );
}
