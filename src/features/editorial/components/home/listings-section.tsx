import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import Reveal from '@/components/layout/reveal';
import EmptyState from '@/components/layout/empty-state';
import { getActiveListingsServer } from '@/features/listings/services/listing-server';

/** How many cards the front door shows before browse takes over. */
const HOME_LISTING_LIMIT = 12;

/**
 * The inventory, which is what most people came for.
 *
 * Uses `ListingGrid` rather than the `Grid columns={4}` this page had before: that older grid put
 * ONE card per row below md, so the front door was a single column on a phone while browse showed
 * three (CF-47).
 */
export default async function ListingsSection() {
  let listings;
  try {
    listings = (await getActiveListingsServer()).slice(0, HOME_LISTING_LIMIT);
  } catch {
    // One failed query must not take the front door down with it.
    return null;
  }

  if (listings.length === 0) {
    return (
      <EmptyState
        message="No gear listed yet"
        description="The first listings will show up here. If you have tackle to move, you can be first."
        ctaLabel="Sell your gear"
        ctaHref="/sell"
      />
    );
  }

  return (
    <ListingGrid>
      {listings.map((listing, index) => (
        <Reveal key={listing.id} index={index}>
          <ListingCard listing={listing} priority={index === 0} density="compact" />
        </Reveal>
      ))}
    </ListingGrid>
  );
}
