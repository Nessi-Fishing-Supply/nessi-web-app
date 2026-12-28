import SectionHeader from '@/components/layout/section-header';
import ListingCard from '@/features/listings/components/listing-card';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import styles from './storefront-popular.module.scss';

interface StorefrontPopularProps {
  /** `getPopularListings`: the three most-watched listings, or none. */
  listings: ListingWithPhotos[];
}

/**
 * "Popular in This Shop": one row of its most-watched listings as the largest cards on the page
 * (three across the column, where the grid below is four or five), so the shop leads with what people
 * are already looking at. A scrolling row on a phone and a tablet.
 */
export default function StorefrontPopular({ listings }: StorefrontPopularProps) {
  if (listings.length === 0) return null;

  return (
    <section aria-labelledby="shop-popular-heading">
      <SectionHeader
        id="shop-popular-heading"
        eyebrow="Most Watched"
        title="Popular in This Shop"
        size="md"
      />
      <ul className={styles.track}>
        {listings.map((listing) => (
          <li key={listing.id} className={styles.item}>
            <ListingCard listing={listing} layout="shopRow" hideSeller />
          </li>
        ))}
      </ul>
    </section>
  );
}
