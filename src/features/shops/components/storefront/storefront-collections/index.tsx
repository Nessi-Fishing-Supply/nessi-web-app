import Link from 'next/link';
import Photo from '@/components/media/photo';
import SectionHeader from '@/components/layout/section-header';
import { getCategoryIcon } from '@/features/listings/constants/category';
import type { ListingCategory } from '@/features/listings/types/listing';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import {
  serializeShopListingQuery,
  type ShopListingQuery,
} from '@/features/shops/utils/shop-listing-query';
import { countLabel } from '@/features/shared/utils/format';
import type { Collection } from '../derive';
import styles from './storefront-collections.module.scss';

/**
 * One tile's photograph width, from the stylesheet. Below lg the row bleeds to the screen and
 * is padded back by the gutter (16px, 24px from md), with a 12px gap:
 *
 *   phone    2.3 across (two fill the row)   (100vw - 32 - 12) / 2.3 = 43.5vw - 19
 *   md       3.3 across                      (100vw - 48 - 24) / 3.3 = 30.3vw - 22
 *            (two share the row at (100vw - 48 - 12) / 2, three at (100vw - 48 - 24) / 3)
 *   lg       n across the page column (1360px at most), 16px gaps: (1360 - 16 × (n - 1)) / n
 *
 * Two tiles are 672px wide at lg, past the 512px thumbnail at any density, which is why the
 * source is spread from `listingThumbnail` (Photo takes the wider candidates from the full photo).
 */
function tileSizes(count: number): string {
  const phone = count === 2 ? 'calc(50vw - 22px)' : 'calc(43.5vw - 19px)';
  const tablet =
    count === 2 ? 'calc(50vw - 30px)' : count === 3 ? 'calc(33.3vw - 24px)' : 'calc(30.3vw - 22px)';
  const desktop = Math.ceil((1360 - 16 * (count - 1)) / count);
  return `(max-width: 767px) ${phone}, (max-width: 1023px) ${tablet}, ${desktop}px`;
}

interface StorefrontCollectionsProps {
  /** `getCollections`: at least two, at most six, largest first. */
  collections: Collection[];
  slug: string;
  /** The shop's current sort and filter, so a tile keeps the sort and marks itself when chosen. */
  query: ShopListingQuery;
  /** The id of the listings section the tiles filter and jump to. */
  listingsId: string;
}

/**
 * "Shop the Collections": the shop's categories as photo tiles, each with a solid label bar
 * ("Reels", "12 items") under one of the shop's own listing photographs. A tile filters the
 * inventory below it through the page's own `?category=` (the same state the chips drive), so the
 * view is shareable and there is no second filter to disagree with the first.
 */
export default function StorefrontCollections({
  collections,
  slug,
  query,
  listingsId,
}: StorefrontCollectionsProps) {
  if (collections.length < 2) return null;
  const sizes = tileSizes(collections.length);

  return (
    <section aria-labelledby="shop-collections-heading">
      <SectionHeader id="shop-collections-heading" title="Shop the Collections" size="md" />
      <ul className={styles.tiles} data-count={collections.length}>
        {collections.map((collection) => {
          const source = collection.photo
            ? listingThumbnail(collection.photo.image, collection.photo.thumbnail)
            : null;
          const Icon = getCategoryIcon(collection.category as ListingCategory);
          const chosen =
            query.categories.length === 1 && query.categories[0] === collection.category;
          const search = serializeShopListingQuery({ ...query, categories: [collection.category] });

          return (
            <li key={collection.category} className={styles.item}>
              <Link
                href={`/shop/${slug}${search}#${listingsId}`}
                className={styles.tile}
                aria-current={chosen ? 'true' : undefined}
              >
                <span className={styles.frame}>
                  {source ? (
                    // Named by the bar under it.
                    <Photo
                      {...source}
                      focus={collection.photo?.focus}
                      alt=""
                      fill
                      sizes={sizes}
                      className={styles.photo}
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <Icon className={styles.icon} aria-hidden="true" />
                  )}
                </span>
                <span className={styles.bar}>
                  <span className={styles.label}>{collection.label}</span>
                  <span className={styles.count}>{countLabel(collection.count, 'item')}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
