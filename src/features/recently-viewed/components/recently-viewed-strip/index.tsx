'use client';

import ListingScrollStrip from '@/components/layout/listing-scroll-strip';
import { useRecentlyViewedListings } from '@/features/recently-viewed/hooks/use-recently-viewed-listings';

/**
 * `contained`: inside a page that already has its column and gutters (the account hub), so the
 * strip takes no gutter of its own; it sat 40px in from the hub's content edge.
 */
export default function RecentlyViewedStrip({ contained = false }: { contained?: boolean }) {
  const { listings, isLoading } = useRecentlyViewedListings();

  if (!isLoading && listings.length === 0) {
    return null;
  }

  return (
    <ListingScrollStrip
      title="Recently viewed"
      listings={listings}
      ariaLabel="Recently viewed listings"
      isLoading={isLoading}
      contained={contained}
    />
  );
}
