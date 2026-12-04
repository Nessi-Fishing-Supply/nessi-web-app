'use client';

import { HiOutlineSearchCircle } from 'react-icons/hi';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import FilteredResults from '@/features/listings/components/results-grid/filtered-results';
import type { ListingCategory } from '@/features/listings/types/listing';
import styles from './category-browse.module.scss';
import { countLabel } from '@/features/shared/utils/format';

type CategoryBrowseProps = {
  slug: ListingCategory;
  label: string;
};

/** "142 rods" reads wrong at one, and the count is the first thing a browser looks at. */
function describeCount(total: number, label: string): string {
  return `${countLabel(total, 'listing')} in ${label}`;
}

/**
 * The results half of a category page. The plate above it is a server component — this one exists
 * only because the grid is a client query.
 *
 * It renders the same `FilteredResults` as `/search`: the labeled Filters trigger, the panel, the
 * removable chips and the sort, all in the URL, minus the Category group because the page already
 * is one (audit M1). An empty category shows none of them, only the way out (audit P4).
 */
export default function CategoryBrowse({ slug, label }: CategoryBrowseProps) {
  return (
    <Container className={styles.results}>
      <FilteredResults
        category={slug}
        describeCount={(total) => describeCount(total, label)}
        empty={() => (
          <EmptyState
            headingLevel={3}
            icon={<HiOutlineSearchCircle />}
            message={`No ${label.toLowerCase()} listed right now`}
            description="Gear turns over quickly here — worth checking back, or look through everything that is listed."
            ctaLabel="Browse all gear"
            ctaHref="/search"
          />
        )}
      />
    </Container>
  );
}
