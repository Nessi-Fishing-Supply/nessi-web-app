'use client';

import { memo, useState } from 'react';
import type React from 'react';
import IntentLink from '@/components/navigation/intent-link';
import Photo from '@/components/media/photo';
import styles from './listing-card.module.scss';
import ConditionBadge from '@/features/listings/components/condition-badge';
import PriceDisplay from '@/features/listings/components/price-display';
import WatchButton from '@/features/watchlist/components/watch-button';
import SellerLine from '@/components/indicators/seller-line';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';

/**
 * The card photo's `sizes` per layout: the rendered photo width (column less the card's own
 * padding, 8px a side below md, 12px from md) at each breakpoint. Measured from the CSS:
 *
 * - `grid`: `ListingGrid` in a page `Container`. 2-up below md (16px gutters, 8px gap:
 *   50vw - 20px a column, less 16px), 3-up at md, 4-up at lg in the 1200px column (~250px).
 * - `results`: the same grid beside the 260px filter rail from lg (~180–200px).
 * - `row`: Home's merchandised rows. 2.4 cards across a phone, then the grid's 3-up and 4-up.
 * - `strip`: `ListingScrollStrip`, 160px items (144px photo), 220px items at lg (~200px).
 */
export const CARD_PHOTO_SIZES = {
  grid: '(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(33vw - 40px), 250px',
  results: '(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(33vw - 40px), 200px',
  row: '(max-width: 767px) calc(42vw - 33px), (max-width: 1023px) calc(33vw - 40px), 250px',
  strip: '(max-width: 1023px) 144px, 210px',
} as const;

export type CardPhotoLayout = keyof typeof CARD_PHOTO_SIZES;

interface ListingCardProps {
  listing: ListingWithPhotos;
  /**
   * The route's LCP image: preloads the first photo at high priority. One card per route, and
   * only where a card is the LCP element (see `Photo`). Never in a strip or below the fold.
   */
  preload?: boolean;
  /** Which layout the card sits in; sets the photo's `sizes`. */
  layout?: CardPhotoLayout;
  /**
   * Retained so existing call sites keep compiling; it no longer changes the card. The card is
   * one component whose phone and desktop looks come from breakpoints in its own stylesheet, so
   * a grid cannot put the wrong density in the wrong column count.
   */
  density?: 'comfortable' | 'compact';
  /** The price before a drop, in cents. Renders the struck-through old price beside the new one. */
  previousPriceCents?: number;
}

/**
 * The marketplace product card, on the busiest surface in the app.
 *
 * Four structural rules are load-bearing:
 *
 * 1. The root is an `<article>`, not an `<a>`. The title carries the only card-wide link and
 *    stretches it over the card with `::after`, which is what lets the seller name be a real link
 *    without nesting anchors — invalid HTML the browser silently unnests.
 * 2. Nothing hijacks that link. An `onClick` calling `preventDefault()` cost Cmd-click, ctrl-click
 *    and middle-click their meaning, on the one surface where opening several listings in tabs is
 *    the whole behavior.
 * 3. Photos share one frame (a single aspect ratio, a neutral fill behind the photo while it loads, a
 *    hairline inner border), so a grid reads as a catalog and not as a pile of snapshots.
 * 4. Photos are a CSS scroll-snap strip, not a carousel library. It swipes natively on touch, ships
 *    no JavaScript, and cannot reproduce the min-content blowout the old Swiper caused.
 * 5. Only the first photo loads until someone reaches for the strip. Every slide's frame is
 *    rendered (so the strip scrolls, and its name still counts every photo), but slides 2+ get
 *    their image on the first hover, touch, focus, scroll or arrow key. A horizontal scroller
 *    within the browser's lazy-load distance loads every slide, so before this most of a results
 *    page's image bytes were photos nobody could see (audit 2026-12-03, P-6).
 */
/** Left and right arrows move the strip one photo (its own width) at a time. */
function scrollStripByKey(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
  event.preventDefault();
  const strip = event.currentTarget;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  strip.scrollBy({
    left: event.key === 'ArrowRight' ? strip.clientWidth : -strip.clientWidth,
    behavior: reduceMotion ? 'auto' : 'smooth',
  });
}

function ListingCard({
  listing,
  preload = false,
  layout = 'grid',
  density = 'comfortable',
  previousPriceCents,
}: ListingCardProps) {
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const revealPhotos = () => setShowAllPhotos(true);
  const photos = listing.listing_photos ?? [];
  const photoCount = photos.filter((photo) => photo.thumbnail_url || photo.image_url).length;
  const firstPhotoIndex = photos.findIndex((photo) => photo.thumbnail_url || photo.image_url);
  const seller = listing.seller;
  const isDrop = previousPriceCents !== undefined && previousPriceCents > listing.price_cents;
  const sellerHref = seller
    ? `/${seller.kind === 'shop' ? 'shop' : 'member'}/${seller.slug}`
    : null;

  return (
    <article className={styles.card} data-density={density}>
      <div className={styles.carousel}>
        <span className={styles.conditionBadge}>
          <ConditionBadge condition={listing.condition} size="sm" />
        </span>
        <WatchButton
          listingId={listing.id}
          listingTitle={listing.title}
          className={styles.watchButton}
        />
        {/* A multi-photo strip scrolls, and a scroll container must be reachable by keyboard
            (axe scrollable-region-focusable): it is one named tab stop, and the arrow keys move
            a photo at a time. A single photo does not scroll, so it is not a stop at all. */}
        <div
          className={styles.photos}
          data-photos
          {...(photoCount > 1
            ? {
                role: 'group',
                'aria-label': `${listing.title}: ${photoCount} photos`,
                tabIndex: 0,
                onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
                  revealPhotos();
                  scrollStripByKey(event);
                },
                onPointerEnter: revealPhotos,
                onTouchStart: revealPhotos,
                onFocus: revealPhotos,
                onScroll: revealPhotos,
              }
            : { tabIndex: -1 })}
        >
          {photos.map((photo, index) => {
            const source = listingThumbnail(photo.image_url, photo.thumbnail_url);
            if (!source) return null;
            return (
              /* Decorative by composition: the title link already names the destination, so these
                 are hidden and unfocusable. A tap still opens the listing (a client navigation,
                 prefetched on touch); a drag scrolls, because browsers do not fire `click` after a
                 scroll gesture. */
              <IntentLink
                key={photo.id || index}
                href={`/listing/${listing.id}`}
                className={styles.slide}
                data-slide
                aria-hidden="true"
                tabIndex={-1}
              >
                {index === firstPhotoIndex || showAllPhotos ? (
                  <Photo
                    {...source}
                    alt=""
                    fill
                    sizes={CARD_PHOTO_SIZES[layout]}
                    className={styles.photo}
                    preload={preload && index === firstPhotoIndex}
                    data-lcp={preload && index === firstPhotoIndex ? 'card-photo' : undefined}
                  />
                ) : null}
              </IntentLink>
            );
          })}
        </div>
      </div>
      <div className={styles.contentWrapper}>
        {/* Price above title: the design system's card order (live-ds-structural-diff, product
            card), and the composition the program spec assigns to SP2. */}
        {/* No className: PriceDisplay owns its own type and color for the `card` context, and
            the `styles.price` this used to pass resolved to undefined — the stylesheet never had
            the rule, so it was decorating nothing. */}
        <PriceDisplay
          price={listing.price_cents}
          context="card"
          variant={isDrop ? 'price-drop' : 'standard'}
          originalPrice={isDrop ? previousPriceCents : undefined}
        />
        <h3 className={styles.title}>
          <IntentLink href={`/listing/${listing.id}`} className={styles.titleLink}>
            {listing.title}
          </IntentLink>
        </h3>
        {seller && sellerHref ? (
          <IntentLink href={sellerHref} className={styles.sellerLink}>
            <SellerLine seller={seller} className={styles.seller} />
          </IntentLink>
        ) : null}
        {listing.shipping_paid_by === 'seller' ? (
          <p className={styles.shipping}>Free shipping</p>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Memoized: a card re-renders only when its own props change. Its props are a listing object from
 * the query cache (the same reference until that listing's data changes) and primitives, so the
 * shallow comparison holds. Without it, every state change in a grid's parent re-rendered every
 * card in the grid: opening the filter sheet (`setSheetOpen` in `FilteredResults`), focusing or
 * typing in Browse's search field (`draft` / `fieldFocused` in `BrowseSearch`, once per
 * keystroke) and each infinite-scroll page re-rendered all 24 to 60 cards on the main thread,
 * which is where the 160 ms "open filter panel" interaction spent its time (audit 3.3).
 */
export default memo(ListingCard);
