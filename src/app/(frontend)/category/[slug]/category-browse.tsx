'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { HiOutlineSearchCircle } from 'react-icons/hi';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import ResultsGrid from '@/features/listings/components/results-grid';
import SortSelect from '@/features/listings/components/sort-select';
import { useListingsInfinite } from '@/features/listings/hooks/use-listings-infinite';
import styles from './category-browse.module.scss';

type CategoryBrowseProps = {
  slug: string;
  label: string;
};

/** "142 rods" reads wrong at one, and the count is the first thing a browser looks at. */
function describeCount(total: number | undefined, loaded: number, label: string): string {
  const count = total ?? loaded;
  const noun = count === 1 ? 'listing' : 'listings';
  return `${count.toLocaleString()} ${noun} in ${label}`;
}

/**
 * The results half of a category page. The plate above it is a server component — this one exists
 * only because the grid is a client query.
 *
 * It renders `ResultsGrid` rather than its own copy of grid / skeleton / empty / load-more. It had
 * one, byte for byte the same as the one on `/search`, which is how the two came to be a copy
 * change apart: `/search` said "That's everything for now" while this page still said "You've seen
 * everything", the line the voice guide had already retired.
 */
export default function CategoryBrowse({ slug, label }: CategoryBrowseProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sort = searchParams.get('sort') || 'newest';

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useListingsInfinite({
    category: slug,
    sort,
    limit: 24,
  });

  const listings = data?.pages.flatMap((page) => page.listings) ?? [];
  // Every page carries the size of the whole result set; the first one is enough for the counter.
  const total = data?.pages[0]?.total;

  const handleSortChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('sort', value);
    router.replace(`?${params.toString()}`);
  };

  return (
    <Container className={styles.results}>
      <div className={styles.controls}>
        <p className={styles.count}>
          {isLoading ? '' : describeCount(total, listings.length, label)}
        </p>
        <SortSelect value={sort} onChange={handleSortChange} />
      </div>

      <ResultsGrid
        listings={listings}
        isLoading={isLoading}
        hasMore={!!hasNextPage}
        isLoadingMore={isFetchingNextPage}
        onLoadMore={fetchNextPage}
        total={total}
        empty={
          <EmptyState
            icon={<HiOutlineSearchCircle />}
            message={`No ${label.toLowerCase()} listed right now`}
            description="Gear turns over quickly here — worth checking back, or look through everything that is listed."
            ctaLabel="Browse all gear"
            ctaHref="/search"
          />
        }
      />
    </Container>
  );
}
