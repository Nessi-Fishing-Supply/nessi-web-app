'use client';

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
   * `comfortable` (default) is the md+ card. `compact` is the 3-up phone card: tighter type and a
   * condition dot instead of a chip, because the chip is wider than the well at that width.
   */
  density?: 'comfortable' | 'compact';
}

/**
 * The marketplace product card, on the busiest surface in the app.
 *
 * Three structural rules are load-bearing:
 *
 * 1. The root is an `<article>`, not an `<a>`. The title carries the only card-wide link and
 *    stretches it over the card with `::after`, which is what lets the seller name be a real link
 *    without nesting anchors — invalid HTML the browser silently unnests.
 * 2. Nothing hijacks that link. An `onClick` calling `preventDefault()` cost Cmd-click, ctrl-click
 *    and middle-click their meaning, on the one surface where opening several listings in tabs is
 *    the whole behavior.
 * 3. Photos are a CSS scroll-snap strip, not a carousel library. It swipes natively on touch, ships
 *    no JavaScript, and cannot reproduce the min-content blowout the old Swiper caused.
 */
export default function ListingCard({
  listing,
  priority = false,
  density = 'comfortable',
}: ListingCardProps) {
  const photos = listing.listing_photos ?? [];
  const seller = listing.seller;
  const sellerHref = seller
    ? `/${seller.kind === 'shop' ? 'shop' : 'member'}/${seller.slug}`
    : null;

  return (
    <article className={styles.card} data-density={density}>
      <div className={styles.carousel}>
        {/* Compact shows the tier's SHORT form ("Parts"), not a colored dot. A dot fits, but it
            means nothing to anyone looking at it — the label only survived in the accessible name,
            which is exactly backwards. The short label fits the well and says what it is. */}
        <span className={styles.conditionBadge}>
          <ConditionBadge
            condition={listing.condition}
            size="sm"
            abbreviated={density === 'compact'}
          />
        </span>
        <WatchButton listingId={listing.id} className={styles.watchButton} />
        <div className={styles.photos} data-photos>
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
                  sizes="(max-width: 375px) 45vw, (max-width: 768px) 30vw, 300px"
                  style={{ objectFit: 'cover' }}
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
        <PriceDisplay price={listing.price_cents} context="card" />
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
      </div>
    </article>
  );
}
