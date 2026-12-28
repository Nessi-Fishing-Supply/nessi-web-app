import type { ReactNode } from 'react';
import { FaStar } from 'react-icons/fa';
import { HiBadgeCheck, HiLocationMarker } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import ShopHeroBanner from '@/features/shops/components/shop-hero-banner';
import { MOSAIC_SIZE, type StorefrontFact } from '../derive';
import styles from './storefront-brand.module.scss';

/**
 * The mosaic's cells. The hero is the window's width below lg and the page column from there
 * (100vw - 80px, capped at 1360px); the lead cell takes two thirds of it and the two small cells
 * a third, less the 4px gap: (1360 - 4) × 2/3 = 904px and (1360 - 4) / 3 = 452px.
 */
const MOSAIC_LEAD_SIZES = '(max-width: 1023px) 67vw, (max-width: 1439px) calc(67vw - 54px), 904px';
const MOSAIC_CELL_SIZES = '(max-width: 1023px) 33vw, (max-width: 1439px) calc(33vw - 27px), 452px';

interface StorefrontBrandProps {
  shopName: string;
  tagline: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  /**
   * Listing photographs for a shop with no banner (`getMosaicPhotos`): three make a mosaic, fewer
   * leave the shop's initials on a forest panel.
   */
  mosaic: { image: string; thumbnail: string | null; focus?: { x: number; y: number } }[];
  isVerified: boolean;
  /** Where its gear ships from, when its listings say. */
  shipsFrom: string | null;
  facts: StorefrontFact[];
  /** The live follower figure, shown in place of the server's count. */
  followers?: ReactNode;
  /** Where the rating links to: the page's Reviews section, when it has one. */
  reviewsHref?: string;
  /** Follow, Message and Share; Edit shop and Share for the owner. */
  actions: ReactNode;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * The storefront's brand header: the banner as a hero, the shop's photo as a logo overlapping it,
 * the name (the page's `<h1>`), the tagline as its pitch, one line saying it is verified and where
 * it ships from, the actions, and one ruled row of facts.
 *
 * The hero is this route's one preloaded image: the banner, or the mosaic's lead photograph when
 * there is no banner. With neither, nothing here preloads and the first listing card takes it
 * (the caller decides, from the same `bannerUrl` and `mosaic`). Nothing is printed over the
 * photograph, so no text depends on what the owner uploaded.
 */
export default function StorefrontBrand({
  shopName,
  tagline,
  avatarUrl,
  bannerUrl,
  mosaic,
  isVerified,
  shipsFrom,
  facts,
  followers,
  reviewsHref,
  actions,
}: StorefrontBrandProps) {
  const [lead, ...cells] = mosaic.length >= MOSAIC_SIZE ? mosaic.slice(0, MOSAIC_SIZE) : [];

  return (
    <header className={styles.brand}>
      {bannerUrl ? (
        <ShopHeroBanner src={bannerUrl} shopName={shopName} className={styles.hero} />
      ) : lead ? (
        // The shop's own gear stands in for a banner. Decorative: every one of these listings is
        // named and linked in the grid below.
        <div className={`${styles.hero} ${styles.mosaic}`} data-hero="mosaic">
          <span className={`${styles.cell} ${styles.lead}`}>
            <Photo
              src={lead.image}
              focus={lead.focus}
              alt=""
              fill
              preload
              data-lcp="shop-hero"
              sizes={MOSAIC_LEAD_SIZES}
              style={{ objectFit: 'cover' }}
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
                style={{ objectFit: 'cover' }}
              />
            </span>
          ))}
        </div>
      ) : (
        <div
          className={`${styles.hero} ${styles.wordmark}`}
          data-hero="initials"
          aria-hidden="true"
        >
          {initialsOf(shopName)}
        </div>
      )}

      <div className={styles.identity}>
        <span className={styles.logo}>
          <Avatar
            size={{ base: '2xl', md: '3xl' }}
            name={shopName}
            alt={`${shopName} logo`}
            imageUrl={avatarUrl ?? undefined}
            isShop
          />
        </span>

        <div className={styles.text}>
          <h1 className={styles.name}>{shopName}</h1>
          {tagline && <p className={styles.tagline}>{tagline}</p>}
          {(isVerified || shipsFrom) && (
            // One quiet line under the pitch: what Nessi vouches for, and where the gear leaves from.
            <div className={styles.meta}>
              {isVerified && (
                <p className={styles.verified}>
                  <HiBadgeCheck className={styles.metaIcon} aria-hidden="true" />
                  Verified Shop
                </p>
              )}
              {shipsFrom && (
                <p className={styles.place}>
                  <HiLocationMarker className={styles.metaIcon} aria-hidden="true" />
                  Ships from {shipsFrom}
                </p>
              )}
            </div>
          )}
        </div>

        <div className={styles.actions}>{actions}</div>
      </div>

      {facts.length > 0 && (
        // Label first in the markup ("9 reviews: 4.7 out of 5"), figure first on screen.
        <dl className={styles.facts} data-count={facts.length}>
          {facts.map((fact) => (
            <div key={fact.id} className={styles.fact} data-fact={fact.id}>
              <dt className={styles.factLabel}>{fact.label}</dt>
              <dd className={styles.factValue}>
                {fact.id === 'rating' ? (
                  <Rating value={fact.value} href={reviewsHref} />
                ) : fact.id === 'followers' && followers ? (
                  followers
                ) : (
                  fact.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

function Rating({ value, href }: { value: string; href?: string }) {
  const figure = (
    <>
      <FaStar className={styles.star} aria-hidden="true" />
      {value}
      <span className="sr-only"> out of 5</span>
    </>
  );
  return href ? (
    <a href={href} className={styles.ratingLink}>
      {figure}
    </a>
  ) : (
    figure
  );
}
