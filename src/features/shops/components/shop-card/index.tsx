'use client';

import { useState } from 'react';
import { FaStar } from 'react-icons/fa';
import { HiBadgeCheck, HiLocationMarker } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import MetaLine from '@/components/indicators/meta-line';
import Photo from '@/components/media/photo';
import IntentLink from '@/components/navigation/intent-link';
import { FollowButton } from '@/features/follows';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import type { ShopCardData, ShopCardFact } from './shop-card-data';
import styles from './shop-card.module.scss';

/**
 * The card's photograph widths, from the directory grid (`shop-directory.module.scss`): one
 * column inside 16px gutters on a phone; two from md (24px gutters, a 24px gap); three from lg
 * (40px gutters, two 24px gaps), 437px a card from 1440, where the page column stops at 1360px;
 * four from 1536, (1360 - 72) / 4 = 322px a card.
 *
 * - The cover is the card's width.
 * - The mosaic's lead cell is two thirds of it and each small cell one third, less the 4px gap.
 * - A thumbnail is a third of the card inside its 16px padding and 1px edges, less two 8px gaps:
 *   (card - 50px) / 3.
 */
const COVER_SIZES =
  '(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) calc(50vw - 36px), ' +
  '(max-width: 1439px) calc(33.33vw - 43px), (max-width: 1535px) 437px, 322px';
const MOSAIC_LEAD_SIZES =
  '(max-width: 767px) calc(66.67vw - 24px), (max-width: 1023px) calc(33.33vw - 27px), ' +
  '(max-width: 1439px) calc(22.22vw - 31px), (max-width: 1535px) 289px, 212px';
const MOSAIC_CELL_SIZES =
  '(max-width: 767px) calc(33.33vw - 12px), (max-width: 1023px) calc(16.67vw - 14px), ' +
  '(max-width: 1439px) calc(11.11vw - 16px), (max-width: 1535px) 145px, 106px';
const THUMBNAIL_SIZES =
  '(max-width: 767px) calc(33.33vw - 28px), (max-width: 1023px) calc(16.67vw - 29px), ' +
  '(max-width: 1439px) calc(11.11vw - 31px), (max-width: 1535px) 129px, 91px';

interface ShopCardProps {
  shop: ShopCardData;
  /**
   * The route's LCP image: the card's lead photograph (its banner, or the first photograph that
   * stands in for one) preloads at high priority. One card per route, and only the first.
   */
  preload?: boolean;
  /** The name's level in the page outline: 2 under a page's `<h1>`, 3 inside a titled section. */
  headingLevel?: 2 | 3;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * A shop in a list of shops: a door into its storefront (`/shop/[slug]`).
 *
 * Top to bottom it is the storefront's own header in small: the banner, the shop's photo as a
 * logo overlapping it, the name with its verified mark, the tagline, where it ships from, a quiet
 * row of facts, and up to three of its listings. A shop with no banner shows three of its listing
 * photographs in the banner's place, and one with neither shows its initials on the brand green,
 * as its storefront does. Anything the shop does not have is left out, never zeroed.
 *
 * Structure follows `ListingCard`: the root is an `<article>`, the name carries the only
 * card-wide link and stretches it over the card with `::after`, and the Follow button sits above
 * that link as a sibling, so nothing interactive is nested in an anchor. The photographs are
 * decoration by composition (the link already names the shop) and are hidden from assistive tech.
 */
export default function ShopCard({ shop, preload = false, headingLevel = 2 }: ShopCardProps) {
  // A banner that cannot load (an object removed from storage) falls back to the next cover,
  // the way the storefront's `ShopHeroBanner` drops out of its page.
  const [bannerFailed, setBannerFailed] = useState(false);
  const banner = bannerFailed ? null : shop.bannerUrl;
  const [lead, ...cells] = shop.mosaic;
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return (
    <article className={styles.card} data-shop={shop.slug}>
      <div className={styles.cover} aria-hidden="true">
        {banner ? (
          <Photo
            src={banner}
            alt=""
            fill
            preload={preload}
            data-lcp={preload ? 'shop-card' : undefined}
            sizes={COVER_SIZES}
            className={styles.photo}
            onError={() => setBannerFailed(true)}
          />
        ) : lead ? (
          <div className={styles.mosaic} data-cover="mosaic">
            <span className={`${styles.cell} ${styles.lead}`}>
              <Photo
                {...listingThumbnail(lead.image, lead.thumbnail)!}
                focus={lead.focus}
                alt=""
                fill
                preload={preload}
                data-lcp={preload ? 'shop-card' : undefined}
                sizes={MOSAIC_LEAD_SIZES}
                className={styles.photo}
              />
            </span>
            {cells.map((photo) => (
              <span key={photo.image} className={styles.cell}>
                <Photo
                  {...listingThumbnail(photo.image, photo.thumbnail)!}
                  focus={photo.focus}
                  alt=""
                  fill
                  sizes={MOSAIC_CELL_SIZES}
                  className={styles.photo}
                />
              </span>
            ))}
          </div>
        ) : (
          // The initials stand in for a picture only when the logo below is one: a shop with
          // no photo of its own already shows its initials there, and twice is a stutter.
          <div className={styles.wordmark} data-cover="initials">
            {shop.avatarUrl ? initialsOf(shop.shopName) : null}
          </div>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.top}>
          <span className={styles.logo}>
            <Avatar
              size="xl"
              name={shop.shopName}
              imageUrl={shop.avatarUrl ?? undefined}
              isShop
              decorative
            />
          </span>
          {/* The count is one of the directory's sorts, not a fact the card repeats. */}
          <FollowButton
            targetType="shop"
            targetId={shop.id}
            targetName={shop.shopName}
            size="sm"
            showCount={false}
            className={styles.follow}
          />
        </div>

        <div className={styles.identity}>
          <Heading className={styles.name}>
            <IntentLink href={`/shop/${shop.slug}`} className={styles.nameLink}>
              {shop.shopName}
            </IntentLink>
          </Heading>
          {shop.isVerified && (
            <span className={styles.verified}>
              <HiBadgeCheck aria-hidden="true" />
              <span className="sr-only">Verified Shop</span>
            </span>
          )}
        </div>

        {shop.tagline && <p className={styles.tagline}>{shop.tagline}</p>}

        {shop.shipsFrom && (
          <p className={styles.place}>
            <HiLocationMarker aria-hidden="true" />
            <span className={styles.placeText}>Ships from {shop.shipsFrom}</span>
          </p>
        )}

        <MetaLine
          className={styles.facts}
          parts={shop.facts.map((fact) => (
            <Fact key={fact.id} fact={fact} />
          ))}
        />

        {/* The storefront's own words for an empty shop, so the card is never just a name. */}
        {shop.listingCount === 0 && <p className={styles.place}>Nothing listed right now</p>}

        {shop.thumbnails.length > 0 && (
          <div className={styles.thumbnails} aria-hidden="true" data-thumbnails>
            {shop.thumbnails.map((photo) => (
              <span key={photo.image} className={styles.thumbnail}>
                <Photo
                  {...listingThumbnail(photo.image, photo.thumbnail)!}
                  focus={photo.focus}
                  alt=""
                  fill
                  sizes={THUMBNAIL_SIZES}
                  className={styles.photo}
                />
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * One fact, in the storefront's words. The rating is a star, the average and the review count
 * in brackets (the compact form `RatingDisplay` uses), read aloud in full.
 */
function Fact({ fact }: { fact: ShopCardFact }) {
  if (fact.id !== 'rating') {
    return (
      <span data-fact={fact.id}>
        {fact.value} {fact.label.toLowerCase()}
      </span>
    );
  }
  const reviews = fact.label.split(' ')[0];
  return (
    <span className={styles.rating} data-fact="rating">
      <FaStar className={styles.star} aria-hidden="true" />
      <span aria-hidden="true">
        {fact.value} ({reviews})
      </span>
      <span className="sr-only">
        Rated {fact.value} out of 5, {fact.label.toLowerCase()}
      </span>
    </span>
  );
}
