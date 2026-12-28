'use client';

import { useQuery } from '@tanstack/react-query';
import { getRecommendations } from '@/features/listings/services/recommendation';
import { useRecentlyViewed } from './use-recently-viewed';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

export function useRecentlyViewedListings(): { listings: ListingWithPhotos[]; isLoading: boolean } {
  const { items } = useRecentlyViewed();

  const ids = items.map((item) => item.listingId);
  const sortedIds = [...ids].sort();

  // Through the strips endpoint: the server leaves out the reader's own listings and gear they
  // already bought, as every other strip does.
  const { data, isLoading } = useQuery({
    queryKey: ['recently-viewed-listings', sortedIds],
    queryFn: async () =>
      (await getRecommendations({ context: 'recently_viewed', listingIds: ids })).listings,
    enabled: ids.length > 0,
  });

  if (!data || ids.length === 0) {
    return { listings: [], isLoading: ids.length > 0 && isLoading };
  }

  const indexMap = new Map(ids.map((id, index) => [id, index]));
  const listings = [...data].sort((a, b) => {
    const aIndex = indexMap.get(a.id) ?? Infinity;
    const bIndex = indexMap.get(b.id) ?? Infinity;
    return aIndex - bIndex;
  });

  return { listings, isLoading };
}
