'use client';

import type React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import styles from './listing-card.module.scss';
import ConditionBadge from '@/features/listings/components/condition-badge';
import PriceDisplay from '@/features/listings/components/price-display';
import WatchButton from '@/features/watchlist/components/watch-button';
import SellerLine from '@/components/indicators/seller-line';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

interface ListingCardProps {
  listing: ListingWithPhotos;
  /** LCP candidate only. Sets `priority` on the first photo. */
  priority?: boolean;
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

export default function ListingCard({
  listing,
  priority = false,
  density = 'comfortable',
  previousPriceCents,
}: ListingCardProps) {
  const photos = listing.listing_photos ?? [];
  const photoCount = photos.filter((photo) => photo.thumbnail_url || photo.image_url).length;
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
                onKeyDown: scrollStripByKey,
              }
            : { tabIndex: -1 })}
        >
          {photos.map((photo, index) =>
            photo.thumbnail_url || photo.image_url ? (
              /* Decorative by composition: the title link already names the destination, so these
                 are hidden and unfocusable. A tap still opens the listing; a drag scrolls, because
                 browsers do not fire `click` after a scroll gesture. */
              <a
                key={photo.id || index}
                href={`/listing/${listing.id}`}
                className={styles.slide}
                data-slide
                aria-hidden="true"
                tabIndex={-1}
              >
                <Image
                  src={photo.thumbnail_url || photo.image_url}
                  alt=""
                  fill
                  sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 300px"
                  className={styles.photo}
                  priority={priority && index === 0}
                />
              </a>
            ) : null,
          )}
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
          <Link href={`/listing/${listing.id}`} className={styles.titleLink}>
            {listing.title}
          </Link>
        </h3>
        {seller && sellerHref ? (
          <Link href={sellerHref} className={styles.sellerLink}>
            <SellerLine seller={seller} className={styles.seller} />
          </Link>
        ) : null}
        {listing.shipping_paid_by === 'seller' ? (
          <p className={styles.shipping}>Free shipping</p>
        ) : null}
      </div>
    </article>
  );
}
