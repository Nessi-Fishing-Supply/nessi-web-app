import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import CategoryHero from '@/features/listings/components/category-hero';
import { getCategoryBySlug } from '@/features/listings/config/categories';
import { getBrowseViewer } from '@/features/listings/services/browse-viewer';
import { prefetchSearchResults } from '@/features/listings/services/prefetch-search-results';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import { makeServerQueryClient } from '@/libs/query-client-server';
import CategoryBrowse from './category-browse';
import browseStyles from './category-browse.module.scss';
import Container from '@/components/layout/container';
import ResultsSkeleton from '@/features/listings/components/results-grid/results-skeleton';
import type { ListingCategory } from '@/features/listings/types/listing';
import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    return { title: 'Category Not Found' };
  }

  return {
    title: category.label,
    description: category.description,
  };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return (
    /* The plate is server-rendered and carries the page's one <h1>; only the grid below it needs a
       client query, and `useSearchParams` inside it is what the Suspense boundary is for. */
    <div>
      <CategoryHero category={category} />
      {/* The hero streams first (it is the LCP); the grid streams in behind it with its first
          page already rendered, replacing a skeleton of its own shape. */}
      <Suspense fallback={<CategoryResultsSkeleton />}>
        <CategoryResults slug={category.slug} label={category.label} searchParams={searchParams} />
      </Suspense>
      <RecentlyViewedStrip />
    </div>
  );
}

/**
 * The grid half, rendered on the server with its first page of results (audit P-1) under the key
 * `FilteredResults` computes from the same URL, so the count and cards are in the HTML and nothing
 * is fetched on mount. Filters, sort and Load more carry on in the browser as before.
 */
async function CategoryResults({
  slug,
  label,
  searchParams,
}: {
  slug: ListingCategory;
  label: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const queryClient = makeServerQueryClient();
  // The visitor's own picks (their preference cookie), for the "For you" order and "Near me".
  // Passed as props, never cached: this route already renders per request.
  const [viewer] = await Promise.all([
    getBrowseViewer(),
    prefetchSearchResults(queryClient, await searchParams, slug),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {/* For `useSearchParams` inside CategoryBrowse; the route is dynamic, so it never shows. */}
      <Suspense fallback={null}>
        <CategoryBrowse
          slug={slug}
          label={label}
          profile={viewer.profile}
          viewerLocation={viewer.location}
        />
      </Suspense>
    </HydrationBoundary>
  );
}

function CategoryResultsSkeleton() {
  return (
    <Container className={browseStyles.results}>
      <ResultsSkeleton />
    </Container>
  );
}
