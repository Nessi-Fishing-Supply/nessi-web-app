import Link from 'next/link';
import { FaStar } from 'react-icons/fa';
import Photo from '@/components/media/photo';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { countLabel, formatCount, formatPrice } from '@/features/shared/utils/format';
import styles from './shop-highlight.module.scss';

/**
 * The featured shop: one seller's storefront, introduced in plain words.
 *
 * It answers four questions in reading order, and a visitor who stops at any point still knows
 * what they are looking at: what this is ("Featured Shop" and the shop's name), who runs it and
 * where it ships from, why to trust it (reviews, stock, sales, how long it has been here) and what
 * it sells (its listings as product tiles), with one way in.
 *
 * It fills a forest `Panel inset="flush"`, and it is deliberately short: about 420px from `lg`
 * and about 570px on a phone (it was 750 and 1,150 before the owner asked for half). Three bands:
 * who (avatar, label, name, and from `md` the button at the end of that row), what and why (one
 * sentence, one line of facts, the shop's own line where there is room) and the goods (one row of
 * small tiles). From `lg` the photograph is the left third at the panel's full height; below it,
 * a short banner on top, and on a phone the avatar sits across its lower edge.
 *
 * Nothing here is invented. Every fact is optional and a missing one is left out: no rating until
 * there is a review, no "0 sales", no placeholder location. A shop with no banner leads with its
 * first listing instead, captioned and linked, and the tiles carry on from the second.
 */

/**
 * The photograph's frame is the panel's width until `lg` (100vw less the 16px gutters, 24px from
 * `md`), a 5:2 then 4:1 banner. From `lg` it is a third of the panel, 315–557px wide, and about
 * 420px TALL, and a banner is a landscape photograph: `object-fit: cover` scales it by height, so
 * a 16:9 photo covering that frame is about 750px wide whatever the frame's width. That is the
 * width the browser has to be told.
 */
const LEAD_SIZES =
  '(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) calc(100vw - 48px), 750px';

/** The most tiles a row holds (from `xl`; a phone scrolls them). */
const MAX_TILES = 5;

/**
 * One tile's width. The column is 100vw less the page gutters (32 / 48 / 80px, 128px from `xxl`
 * and capped at 1800); the content side is all of it until `lg` and two thirds from there, less
 * the panel's own padding (40 / 64 / 64 / 80 / 96px) and the 12px gaps between tiles:
 *
 *   phone   2.3 across, a scrolling row  (100vw - 32 - 40 - 12) / 2.3     = 43.5vw - 37
 *   md      4 across  (100vw - 48 - 64 - 36) / 4                          = 25vw - 37
 *   lg      4 across  ((100vw - 80) × 2/3 - 64 - 36) / 4                  = 16.7vw - 38
 *   xl      5 across  ((100vw - 80) × 2/3 - 80 - 48) / 5                  = 13.3vw - 36
 *   xxl     5 across  ((100vw - 128) × 2/3 - 96 - 48) / 5                 = 13.3vw - 46  (194px at 1800)
 *
 * A shop with fewer than five tiles keeps four columns from `xl`, so the row never ends on a
 * hole: (… - 80 - 36) / 4 = 16.7vw - 42, then (… - 96 - 36) / 4 = 16.7vw - 54 (246px at 1800).
 * Never past 246px, so at DPR 2 every tile is still inside the 512px thumbnail.
 */
const TILE_SIZES = {
  five: '(max-width: 767px) calc(43.5vw - 37px), (max-width: 1023px) calc(25vw - 37px), (max-width: 1279px) calc(16.7vw - 38px), (max-width: 1535px) calc(13.3vw - 36px), (max-width: 1799px) calc(13.3vw - 46px), 194px',
  four: '(max-width: 767px) calc(43.5vw - 37px), (max-width: 1023px) calc(25vw - 37px), (max-width: 1279px) calc(16.7vw - 38px), (max-width: 1535px) calc(16.7vw - 42px), (max-width: 1799px) calc(16.7vw - 54px), 246px',
};

export interface ShopHighlightItem {
  /** The listing's page. */
  href: string;
  title: string;
  /** Cents. */
  price: number;
  image: string;
  /** The photo's focal point; absent when it is the center. */
  focus?: { x: number; y: number };
}

interface ShopHighlightProps {
  shopName: string;
  shopUrl: string;
  /** The id of the `<h2>`, for the section's `aria-labelledby`. */
  headingId?: string;
  avatarUrl?: string;
  /** The shop's banner. Without one the first of `items` takes its place. */
  bannerImage?: string;
  /** Where its gear ships from. */
  location?: string;
  /** Who runs it. */
  ownerName?: string;
  /** The shop in its owner's words. Shown from `md`, where there is a line to spare. */
  quote?: string;
  /** Its listings, best first. */
  items?: ShopHighlightItem[];
  /** The mean review score. Shown only alongside a `reviewCount` of one or more. */
  rating?: number | null;
  reviewCount?: number;
  /** Everything the shop has for sale, not just the tiles shown. */
  listingCount?: number;
  salesCount?: number;
  /** The year it opened on Nessi. */
  sinceYear?: number | null;
  className?: string;
}

export default function ShopHighlight({
  shopName,
  shopUrl,
  headingId,
  avatarUrl,
  bannerImage,
  location,
  ownerName,
  quote,
  items = [],
  rating,
  reviewCount = 0,
  listingCount = 0,
  salesCount = 0,
  sinceYear,
  className,
}: ShopHighlightProps) {
  // No banner: the shop's first listing is the photograph, and the tiles start at its second.
  const lead = bannerImage ? null : (items[0] ?? null);
  const tiles = (lead ? items.slice(1) : items).slice(0, MAX_TILES);
  const fill = tiles.length >= MAX_TILES ? 'five' : 'four';
  const hasRating = reviewCount > 0 && typeof rating === 'number' && Number.isFinite(rating);

  const intro = [
    ownerName
      ? `An independent shop on Nessi, run by ${ownerName}.`
      : 'An independent shop on Nessi.',
    ...(location ? [`Ships from ${location}.`] : []),
  ].join(' ');

  return (
    <div
      className={[styles.feature, className].filter(Boolean).join(' ')}
      data-photo={bannerImage || lead ? 'true' : 'false'}
    >
      {bannerImage && (
        <div className={styles.photo}>
          {/* Lazy, never preloaded: this block sits thousands of pixels down Home. */}
          <Photo
            src={bannerImage}
            alt={`${shopName}: the shop’s banner photograph`}
            fill
            sizes={LEAD_SIZES}
            style={{ objectFit: 'cover' }}
          />
        </div>
      )}
      {lead && (
        <Link
          href={lead.href}
          className={styles.photo}
          aria-label={`${lead.title}, ${formatPrice(lead.price)}`}
        >
          {/* The full photo, not the 512px thumbnail: this frame is up to 720px wide. */}
          <Photo
            src={lead.image}
            focus={lead.focus}
            alt=""
            fill
            sizes={LEAD_SIZES}
            className={styles.photoImage}
            style={{ objectFit: 'cover' }}
          />
          <span className={styles.caption} aria-hidden="true">
            <span className={styles.captionTitle}>{lead.title}</span>
            <span className={styles.captionPrice}>{formatPrice(lead.price)}</span>
          </span>
        </Link>
      )}

      <div className={styles.body}>
        <div className={styles.identity}>
          {/* The photo is named for the shop; the initials stand in for a name printed beside
              them, so they stay out of the accessibility tree. */}
          <span className={styles.avatar}>
            <Avatar size="lg" name={shopName} imageUrl={avatarUrl} isShop decorative={!avatarUrl} />
          </span>
          <h2 id={headingId} className={styles.heading}>
            <span className={styles.eyebrow}>Featured Shop</span>
            <span className="sr-only">: </span>
            <span className={styles.name}>{shopName}</span>
          </h2>
        </div>

        <div className={styles.about}>
          <p className={styles.intro}>{intro}</p>

          {(hasRating || listingCount > 0 || salesCount > 0 || !!sinceYear) && (
            // Label first in the markup ("12 reviews: 4.7 out of 5"); on screen the figure leads,
            // except the year, which reads "Joined 2025" once the facts run in a line.
            <dl className={styles.stats}>
              {hasRating && (
                <div className={styles.stat}>
                  <dt className={styles.statLabel}>{countLabel(reviewCount, 'Review')}</dt>
                  <dd className={styles.statValue}>
                    <FaStar className={styles.star} aria-hidden="true" />
                    {(rating as number).toFixed(1)}
                    <span className="sr-only"> out of 5</span>
                  </dd>
                </div>
              )}
              {listingCount > 0 && (
                <div className={styles.stat}>
                  <dt className={styles.statLabel}>For Sale</dt>
                  <dd className={styles.statValue}>{formatCount(listingCount)}</dd>
                </div>
              )}
              {salesCount > 0 && (
                <div className={styles.stat}>
                  <dt className={styles.statLabel}>{salesCount === 1 ? 'Sale' : 'Sales'}</dt>
                  <dd className={styles.statValue}>{formatCount(salesCount)}</dd>
                </div>
              )}
              {!!sinceYear && (
                <div className={styles.stat} data-lead="label">
                  <dt className={styles.statLabel}>Joined</dt>
                  <dd className={styles.statValue}>{sinceYear}</dd>
                </div>
              )}
            </dl>
          )}

          {quote && <blockquote className={styles.quote}>&ldquo;{quote}&rdquo;</blockquote>}
        </div>

        {tiles.length > 0 && (
          <div className={styles.shelf}>
            <h3 className={styles.shelfTitle}>For Sale in This Shop</h3>
            <ul className={styles.tiles} data-fill={fill}>
              {tiles.map((item, index) => (
                <li key={`${index}:${item.href}`} className={styles.tile}>
                  <Link href={item.href} className={styles.tileLink}>
                    <span className={styles.tilePhoto}>
                      {/* Named by the title under it, so the photo has nothing to say twice. */}
                      <Photo
                        {...listingThumbnail(item.image)!}
                        focus={item.focus}
                        alt=""
                        fill
                        sizes={TILE_SIZES[fill]}
                        className={styles.tileImage}
                        style={{ objectFit: 'cover' }}
                      />
                      <span className={styles.tilePrice}>{formatPrice(item.price)}</span>
                    </span>
                    <span className={styles.tileTitle}>{item.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Button href={shopUrl} variant="secondary" className={styles.cta}>
          Visit the Shop
        </Button>
      </div>
    </div>
  );
}
