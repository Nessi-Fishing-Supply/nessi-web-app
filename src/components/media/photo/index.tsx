'use client';

import { useLayoutEffect, useRef, useState, type SyntheticEvent } from 'react';
import Image, { type ImageProps } from 'next/image';
import { photoLoader } from './photo-loader';
import styles from './photo.module.scss';

/**
 * Every listing and editorial photo in the app: `next/image` plus the app's one load-in motion and
 * its one priority rule. Use it instead of `next/image` for anything but avatars and the form
 * previews of a file being uploaded.
 *
 * ## The fade (the only load-in motion a card has)
 *
 * Cards never animate in: no entrance, no stagger, no scroll trigger (`Reveal` was removed on
 * 2026-12-03 for running on one section of Home only, re-running on Back, and hiding
 * server-rendered cards after hydration). The one motion is the photo fading from its frame's
 * fill to the image when its bytes arrive: opacity only, `--motion-media` (300ms), one easing.
 * The frame (the parent's `aspect-ratio` or fixed size and its `--surface-sunken` fill) is the
 * placeholder and reserves the space, so nothing shifts. It does NOT fade:
 *
 * - the preloaded image (`preload`), which must paint the moment it decodes: it is the LCP;
 * - an image already complete when it mounts (HTTP cache, back navigation, a re-render, a
 *   server-rendered image that loaded before hydration), so returning to a page never flashes;
 * - anything under `prefers-reduced-motion: reduce`: the photo simply appears when it arrives.
 *
 * Before hydration (and without JS) the image renders plain and visible: the fade fails open.
 *
 * ## Priority: one image per route, and it is the LCP element
 *
 * `preload` adds `<link rel=preload>` and `fetchpriority="high"` (and makes the image eager).
 * Give it to exactly one image per route, at the widths where that image is the LCP element:
 *
 * | Route                 | The priority image                                               |
 * | --------------------- | ---------------------------------------------------------------- |
 * | Home `/`              | the hero photo (`HomeHero`)                                      |
 * | `/category/[slug]`    | the category hero                                                |
 * | `/listing/[id]`       | gallery photo 1                                                  |
 * | `/shop/[slug]`        | the hero banner; the first card when the shop has no banner      |
 * | `/member/[slug]`      | the first card's photo (not the avatar)                          |
 * | `/search` results     | the first card's photo                                           |
 * | Saved                 | the first card's photo                                           |
 * | `/sell`               | the hero                                                         |
 * | Text-led and signed-in pages (cart, orders, inbox, hub, info pages) | none                |
 *
 * The LCP element is the same image at phone and desktop widths on every route above, so no
 * route needs a media-conditional preload. Never `preload` a scroll strip, the shop highlight,
 * an avatar, a message image or anything below the fold. Everything else is `loading="lazy"`.
 *
 * ## `sizes`
 *
 * Describe the real rendered width at each breakpoint (the column less the card's own padding);
 * `sizes` picks the candidate from `images.deviceSizes` + `images.imageSizes` in
 * `next.config.mjs`. The listing card's values live in `CARD_PHOTO_SIZES`
 * (`features/listings/components/listing-card`); the full table is in the root AGENTS.md
 * "Image Handling Standards".
 *
 * ## Thumbnails
 *
 * For anything rendered at or under a card's width, spread `listingThumbnail()`
 * (`features/listings/utils/listing-thumbnail`) into Photo. It gives the 512px `thumbs/` variant as
 * `src`, the full image as `largeSrc` (every srcset candidate wider than `srcMaxWidth`, 512, is
 * built from it, so a tablet or desktop card at 2–3x never shows an upscaled thumbnail), and the
 * full image again as `fallbackSrc`: if the thumbnail is missing, Photo loads the full image once
 * instead. Both sources still go through the Next image optimizer (`photo-loader.ts`).
 *
 * ## Framing (`focus`)
 *
 * A photo cropped to fill a frame (`object-fit: cover`) is cut around its center unless told
 * otherwise. `focus` is the point of the photograph that must stay in view, in percent from the
 * left and from the top; Photo renders it as `object-position: x% y%`. A listing photo's comes
 * from `listing_photos.focal_x` / `focal_y` (`photoFocus(photo)`), a listing's cover from
 * `listings.cover_focal_x` / `cover_focal_y` (`coverFocus(listing)`), both in
 * `features/listings/utils/photo-focus`. Absent, null or 50 / 50 renders nothing: the center, as
 * before. Pass it wherever the frame crops; never where the photo is shown whole (`contain`: the
 * viewer), where it would push the letterboxed image off center. The 512px thumbnail is cut with
 * the same arithmetic (`focalCropRegion`), so one `focus` is right for both srcset sources.
 */
export interface PhotoFocus {
  /** Percent from the left edge, 0–100. */
  x: number;
  /** Percent from the top edge, 0–100. */
  y: number;
}

export interface PhotoProps extends Omit<
  ImageProps,
  'priority' | 'preload' | 'loading' | 'fetchPriority'
> {
  /** The route's LCP image: preloaded, high priority, eager, never faded. One per route. */
  preload?: boolean;
  /** Loaded instead if `src` fails (a derived thumbnail that does not exist). */
  fallbackSrc?: string;
  /** A larger copy of `src`: srcset candidates wider than `srcMaxWidth` are built from it. */
  largeSrc?: string;
  /** The widest candidate `src` can serve without upscaling. Required for `largeSrc` to apply. */
  srcMaxWidth?: number;
  /** The point kept in view where the frame crops the photo. Absent or null: the center. */
  focus?: PhotoFocus | null;
}

type Phase = 'shown' | 'pending' | 'loaded';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function Photo({
  preload = false,
  fallbackSrc,
  largeSrc,
  srcMaxWidth,
  focus,
  src,
  alt,
  className,
  style,
  onLoad,
  onError,
  ...rest
}: PhotoProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [useFallback, setUseFallback] = useState(false);
  const [phase, setPhase] = useState<Phase>('shown');
  const currentSrc = useFallback && fallbackSrc ? fallbackSrc : src;
  // Two sizes of one photo: wide candidates come from the large copy. Not once the fallback (the
  // large copy itself) is in use, and never for an image that bypasses the optimizer.
  const loader =
    largeSrc && srcMaxWidth && !useFallback && !rest.unoptimized && typeof src === 'string'
      ? photoLoader(largeSrc, srcMaxWidth)
      : undefined;
  const srcKey = typeof currentSrc === 'string' ? currentSrc : JSON.stringify(currentSrc);
  // The center is the browser's default, so a centered photo carries no inline position at all.
  const framed =
    focus && (focus.x !== 50 || focus.y !== 50)
      ? { ...style, objectPosition: `${focus.x}% ${focus.y}%` }
      : style;

  // Before paint: decide whether this image needs holding back. A layout effect, so an image that
  // is not yet loaded is hidden in the same frame it is inserted and never flashes in half-drawn.
  useLayoutEffect(() => {
    const img = ref.current;
    if (preload || !img || prefersReducedMotion()) {
      setPhase('shown');
      return;
    }
    setPhase(img.complete && img.naturalWidth > 0 ? 'shown' : 'pending');
  }, [preload, srcKey]);

  function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
    setPhase((current) => (current === 'pending' ? 'loaded' : current));
    onLoad?.(event);
  }

  function handleError(event: SyntheticEvent<HTMLImageElement>) {
    if (fallbackSrc && !useFallback) {
      setUseFallback(true);
    } else {
      // Reveal the frame (and the browser's alt text) rather than holding an empty box at 0.
      setPhase((current) => (current === 'pending' ? 'loaded' : current));
    }
    onError?.(event);
  }

  return (
    <Image
      {...rest}
      ref={ref}
      src={currentSrc}
      loader={loader}
      alt={alt}
      className={className ? `${styles.photo} ${className}` : styles.photo}
      style={framed}
      data-photo={phase === 'shown' ? undefined : phase}
      onLoad={handleLoad}
      onError={handleError}
      {...(preload
        ? { preload: true, fetchPriority: 'high' as const }
        : { loading: 'lazy' as const })}
    />
  );
}
