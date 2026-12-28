import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getPriceHistogram, priceHistogramScope } from '../services/price-histogram';
import type { SearchFilters } from '../types/search';

/**
 * How many listings sit in each of the price slider's bands, for the results `filters` describes
 * with price left out. Asked for only while the filter panel is open (its caller mounts with the
 * panel). The last picture stays up while the next one loads, so the bars re-shape instead of
 * collapsing each time another filter changes.
 */
export function usePriceHistogram(filters: SearchFilters) {
  const scope = priceHistogramScope(filters);

  return useQuery({
    queryKey: ['listings', 'price-histogram', scope] as const,
    queryFn: () => getPriceHistogram(scope),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}
