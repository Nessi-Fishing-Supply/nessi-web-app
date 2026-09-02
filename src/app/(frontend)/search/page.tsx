import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import BrowseLanding from '@/features/listings/components/browse-landing';
import SearchResults from './search-results';

type SearchParams = Record<string, string | string[] | undefined>;

interface SearchPageProps {
  searchParams: Promise<SearchParams>;
}

/** Filter params that turn the Browse landing into a results page even without `q`. */
const FILTER_KEYS = [
  'category',
  'condition',
  'price_min',
  'price_max',
  'location_state',
  'free_shipping',
  'species',
  'listing_type',
] as const;

function readQuery(params: SearchParams): string {
  return typeof params.q === 'string' ? params.q.trim() : '';
}

function hasFilterParams(params: SearchParams): boolean {
  return FILTER_KEYS.some((key) => params[key] !== undefined);
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const q = readQuery(params);
  const hasFilters = hasFilterParams(params);

  const title = q
    ? `Search results for "${q}"`
    : hasFilters
      ? 'Search Fishing Gear'
      : 'Browse Fishing Gear';

  return {
    title,
    description: q ? `Find ${q} fishing gear on Nessi` : 'Search for fishing gear on Nessi',
    ...(hasFilters && { robots: { index: false, follow: true } }),
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const q = readQuery(params);

  // A single character can never match (autocomplete and full-text search need >= 2):
  // drop it and show the landing instead of bouncing to the home page.
  if (q.length === 1) {
    redirect('/search');
  }

  // No query and no filters → the Browse landing (the Browse tab's destination).
  if (!q && !hasFilterParams(params)) {
    return <BrowseLanding />;
  }

  return (
    <Suspense>
      <SearchResults />
    </Suspense>
  );
}
